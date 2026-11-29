import type { Layer, ModuleId } from '../content/types';
import type { Bias } from './bias';
import type { Buffers } from './buffers';
import type { Phase } from './phase';
import { NodePool } from './node-pool';
import { rng, pick } from './rng';
import { clamp } from './theory';
import { ramp } from './automation';
import { noise, drone, pad } from './sustained-voices';
import { pluck, boing } from './transient-voices';
import type { VoiceContext } from './voice-context';
import type { SampleLease } from './samples';
import { NatureLayer } from './nature';
import { sequenceStream, type Random } from './rng';
import { sleepOutput } from './sleep/output';
import type { ModuleOptions } from './module-options';
import type {
  NoiseKind,
  NoiseOptions,
  DroneOptions,
  PadOptions,
  VoiceOptions,
  BoingOptions,
  Quality,
  Ripple,
  SleepRecordings,
} from './types';
export type { SleepRecordings };
interface Sequence {
  next: number;
  index: number;
  step: (time: number, index: number) => void;
  duration: (index: number) => number;
  rand?: Random;
}
export type { ModuleOptions };
export class ModuleCtx {
  readonly ctx: BaseAudioContext;
  readonly pool: NodePool;
  readonly dry: GainNode;
  readonly wet: GainNode;
  /** Sleep only: output trim after the tone filters (DESIGN §8.11 「处理和响度」). */
  readonly trim?: GainNode;
  /** Ordered scheduling (DESIGN §8.4): per-sequence random streams, steps run in time order. */
  readonly ordered: boolean;
  readonly ageOffset: number;
  private stream: Random;
  readonly rand = (): number => this.stream();
  readonly phase: Phase;
  readonly layers: Record<Layer, { dry: GainNode; wet: GainNode }>;
  private readonly voices: VoiceContext;
  private readonly sequences: Sequence[] = [];
  private noiseIndex = 0;
  private readonly nature?: NatureLayer;
  private interval: ReturnType<typeof setInterval> | undefined;
  private cleanup: ReturnType<typeof setTimeout> | undefined;
  private nextTick: number;
  /** Context time at which this module was created. */
  readonly t0: number;
  alive = true;
  control?: (name: string, value: unknown) => void;
  private readonly held: SampleLease[] = [];
  key = '';
  bpm = 0;
  constructor(
    readonly id: ModuleId,
    readonly seed: number,
    readonly options: ModuleOptions,
  ) {
    this.ctx = options.context;
    this.pool = new NodePool(this.ctx instanceof OfflineAudioContext);
    this.stream = rng(seed);
    this.ordered = id === 'sleep';
    this.ageOffset = options.ageOffset ?? 0;
    this.phase = options.phase;
    this.t0 = this.ctx.currentTime;
    this.nextTick = this.t0 + 0.12;
    this.dry = this.pool.track(this.ctx.createGain());
    this.wet = this.pool.track(this.ctx.createGain());
    this.dry.gain.value = 0;
    this.wet.gain.value = 0;
    if (id === 'sleep' && options.hall) {
      const { ctx, pool, dry, wet } = this;
      this.trim = sleepOutput(
        ctx,
        pool,
        dry,
        wet,
        options.master,
        options.hall,
      );
    } else {
      this.dry.connect(options.master);
      this.wet.connect(options.reverb);
    }
    // QUESTION(Q15): These four-layer output connections are immutable after construction.
    const pairs = (destination: GainNode) =>
      Array.from({ length: 2 }, () => {
        const sum = this.pool.track(this.ctx.createGain());
        sum.connect(destination);
        return sum;
      });
    const dryPairs = pairs(this.dry),
      wetPairs = pairs(this.wet);
    let layerIndex = 0;
    const layer = (name: Layer) => {
      const dry = this.pool.track(this.ctx.createGain()),
        wet = this.pool.track(this.ctx.createGain());
      const value =
        options.mix?.[name] ?? clamp(1 + (options.bias.mix[name] ?? 0), 0, 1.5);
      dry.gain.value = value;
      wet.gain.value = value;
      const pair = Math.floor(layerIndex++ / 2);
      dry.connect(dryPairs[pair]!);
      wet.connect(wetPairs[pair]!);
      return { dry, wet };
    };
    this.layers = {
      amb: layer('amb'),
      harm: layer('harm'),
      mel: layer('mel'),
      bass: layer('bass'),
    };
    if (options.nature) this.nature = new NatureLayer(this, options.nature);
    this.voices = {
      ctx: this.ctx,
      pool: this.pool,
      buffers: options.buffers,
      phase: this.phase,
      quality: options.quality,
      events: options.events,
      rand: this.rand,
      // Ordered scheduling: a bed draws from its own sequence's stream (DESIGN §8.14).
      noiseRandom: () =>
        this.ordered ? this.rand : rng(this.seed + 90000 + this.noiseIndex++),
      schedule: (step, duration) => this.seq(step, duration),
      r: this.r,
      out: this.out,
    };
  }
  r = (low: number, high: number): number => low + (high - low) * this.rand();
  /** Session age at context time `time` (seconds of playback, DESIGN §8.11). */
  age = (time: number): number => time - this.t0 + this.ageOffset;
  log = (event: Record<string, unknown>) => this.options.trace?.push(event);
  part(name: string): number {
    return !this.options.parts || this.options.parts.includes(name) ? 1 : 0;
  }
  pick = <T>(values: readonly T[]): T => pick(this.rand, values);
  quality = (): Quality => this.options.quality();
  out = (node: AudioNode, wet: number, layer: Layer): void => {
    node.connect(this.layers[layer].dry);
    if (wet > 0) {
      const send = this.pool.track(this.ctx.createGain());
      send.gain.value = wet;
      node.connect(send);
      send.connect(this.layers[layer].wet);
    }
  };
  noise = (
    kind: NoiseKind,
    o: NoiseOptions,
  ): { f: BiquadFilterNode; g: GainNode } =>
    noise(
      this.nature?.replaces(kind)
        ? { ...this.voices, out: this.nature.out }
        : this.voices,
      kind,
      o,
    );
  drone = (frequency: number, o: DroneOptions): OscillatorNode =>
    this.pool.group(() => drone(this.voices, frequency, o));
  pad = (
    midis: readonly number[],
    time: number,
    duration: number,
    o: PadOptions,
  ): void => this.pool.group(() => pad(this.voices, midis, time, duration, o));
  pluck = (midi: number, time: number, o: VoiceOptions): void =>
    this.pool.group(() =>
      pluck(
        this.nature && this.id === 'recovery' && o.layer === 'amb'
          ? { ...this.voices, out: this.nature.out }
          : this.voices,
        midi,
        time,
        o,
      ),
    );
  hold(lease: SampleLease): SampleLease {
    this.held.push(lease);
    return lease;
  }
  releaseHeldSamples(): void {
    this.held.splice(0).forEach((lease) => lease.release());
  }
  loadNature(): void {
    this.nature?.begin();
  }
  boing = (midi: number, time: number, o: BoingOptions): void =>
    this.pool.group(() => boing(this.voices, midi, time, o));
  setMix(layer: Layer, value: number): void {
    for (const node of Object.values(this.layers[layer]))
      ramp(node.gain, clamp(value, 0, 1.5), this.ctx.currentTime, 0.05);
  }
  seq(
    step: Sequence['step'],
    duration: Sequence['duration'],
    start = this.t0 + 0.15,
  ): void {
    const k = this.sequences.length;
    const sequence: Sequence = {
      next: start,
      index: 0,
      step,
      duration,
      ...(this.ordered ? { rand: sequenceStream(this.seed, k) } : {}),
    };
    this.sequences.push(sequence);
    const horizon = Math.max(this.t0 + 1.2, this.ctx.currentTime + 1.2);
    if (this.ordered) this.runOrdered(horizon);
    else this.schedule(sequence, horizon);
  }
  // Every sequence's steps before `horizon`, earliest first; each step draws from its own stream.
  private runOrdered(horizon: number): void {
    const base = this.stream;
    for (;;) {
      let next: Sequence | undefined;
      for (const sequence of this.sequences)
        if (sequence.next < horizon && (!next || sequence.next < next.next))
          next = sequence;
      if (!next) break;
      this.stream = next.rand ?? base;
      next.step(next.next, next.index++);
      next.next += Math.max(0.04, next.duration(next.index));
    }
    this.stream = base;
  }
  private schedule(sequence: Sequence, horizon: number): void {
    while (sequence.next < horizon) {
      sequence.step(sequence.next, sequence.index++);
      sequence.next += Math.max(0.04, sequence.duration(sequence.index));
    }
  }
  pump(until = this.ctx.currentTime): void {
    if (!this.alive) return;
    // QUESTION(Q9): Fixed virtual ticks keep shared RNG ordering reproducible.
    while (this.nextTick <= until) {
      if (this.ordered) this.runOrdered(this.nextTick + 1.2);
      else
        for (const sequence of this.sequences)
          this.schedule(sequence, this.nextTick + 1.2);
      this.nextTick += 0.12;
    }
  }
  run(): void {
    if (!(this.ctx instanceof OfflineAudioContext))
      this.interval = setInterval(() => this.pump(), 120);
  }
  fadeIn(seconds: number): void {
    for (const node of [this.dry, this.wet])
      ramp(node.gain, 1, this.ctx.currentTime, seconds);
  }
  stop(seconds = 2.5): void {
    this.nature?.release();
    this.options.leases?.forEach((lease) => lease.release());
    this.releaseHeldSamples();
    this.alive = false;
    clearInterval(this.interval);
    this.interval = undefined;
    clearTimeout(this.cleanup);
    for (const node of [this.dry, this.wet])
      ramp(node.gain, 0, this.ctx.currentTime, seconds);
    this.pool.stopAt(this.ctx.currentTime + seconds + 0.4);
    if (!(this.ctx instanceof OfflineAudioContext))
      this.cleanup = setTimeout(() => this.dispose(), (seconds + 0.4) * 1000);
  }
  dispose(): void {
    this.nature?.release();
    this.options.leases?.forEach((lease) => lease.release());
    this.releaseHeldSamples();
    this.alive = false;
    clearInterval(this.interval);
    clearTimeout(this.cleanup);
    this.interval = undefined;
    this.pool.dispose();
  }
  debug(): {
    oscillators: number;
    intervals: number;
    recording: boolean;
    gain: number;
  } {
    return {
      gain: this.dry.gain.value,
      recording: this.nature?.loaded ?? false,
      oscillators: this.pool.oscillators,
      intervals: this.interval === undefined ? 0 : 1,
    };
  }
}
