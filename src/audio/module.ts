import type { Layer, ModuleId } from '../content/types';
import type { Bias } from './bias';
import type { Buffers } from './buffers';
import type { Phase } from './phase';
import { NodePool } from './node-pool';
import { StableSum } from './stable-sum';
import { rng, pick } from './rng';
import { clamp } from './theory';
import { ramp } from './automation';
import { noise, drone, pad } from './sustained-voices';
import { pluck, boing } from './transient-voices';
import type { VoiceContext } from './voice-context';
import type {
  NoiseKind,
  NoiseOptions,
  DroneOptions,
  PadOptions,
  VoiceOptions,
  BoingOptions,
  Quality,
  Ripple,
} from './types';
interface Sequence {
  next: number;
  index: number;
  step: (time: number, index: number) => void;
  duration: (index: number) => number;
}
export interface ModuleOptions {
  context: BaseAudioContext;
  master: GainNode;
  reverb: ConvolverNode;
  buffers: Buffers;
  quality: () => Quality;
  events: Ripple[];
  phase: Phase;
  bias: Bias;
  mix?: Partial<Record<Layer, number>>;
}
export class ModuleCtx {
  readonly ctx: BaseAudioContext;
  readonly pool: NodePool;
  readonly dry: GainNode;
  readonly wet: GainNode;
  readonly rand: () => number;
  readonly phase: Phase;
  readonly layers: Record<Layer, { dry: GainNode; wet: GainNode }>;
  private readonly sums: Record<Layer, { dry: StableSum; wet: StableSum }>;
  private readonly outputSums: StableSum[];
  private readonly voices: VoiceContext;
  private readonly sequences: Sequence[] = [];
  private interval: ReturnType<typeof setInterval> | undefined;
  private cleanup: ReturnType<typeof setTimeout> | undefined;
  private nextTick: number;
  private readonly startedAt: number;
  alive = true;
  key = '';
  bpm = 0;
  constructor(
    readonly id: ModuleId,
    readonly seed: number,
    readonly options: ModuleOptions,
  ) {
    this.ctx = options.context;
    this.pool = new NodePool(this.ctx instanceof OfflineAudioContext);
    this.rand = rng(seed);
    this.phase = options.phase;
    this.startedAt = this.ctx.currentTime;
    this.nextTick = this.startedAt + 0.12;
    this.dry = this.pool.track(this.ctx.createGain());
    this.wet = this.pool.track(this.ctx.createGain());
    this.dry.gain.value = 0;
    this.wet.gain.value = 0;
    this.dry.connect(options.master);
    this.wet.connect(options.reverb);
    this.outputSums = [
      new StableSum(this.ctx, this.dry),
      new StableSum(this.ctx, this.wet),
    ];
    const layer = (name: Layer) => {
      const dry = this.pool.track(this.ctx.createGain()),
        wet = this.pool.track(this.ctx.createGain());
      const value =
        options.mix?.[name] ?? clamp(1 + (options.bias.mix[name] ?? 0), 0, 1.5);
      dry.gain.value = value;
      wet.gain.value = value;
      this.outputSums[0]!.add(dry);
      this.outputSums[1]!.add(wet);
      return { dry, wet };
    };
    this.layers = {
      amb: layer('amb'),
      harm: layer('harm'),
      mel: layer('mel'),
      bass: layer('bass'),
    };
    const sums = (name: Layer) => ({
      dry: new StableSum(this.ctx, this.layers[name].dry),
      wet: new StableSum(this.ctx, this.layers[name].wet),
    });
    this.sums = {
      amb: sums('amb'),
      harm: sums('harm'),
      mel: sums('mel'),
      bass: sums('bass'),
    };
    this.voices = {
      ctx: this.ctx,
      pool: this.pool,
      buffers: options.buffers,
      phase: this.phase,
      quality: options.quality,
      events: options.events,
      rand: this.rand,
      r: this.r,
      out: this.out,
    };
  }
  r = (low: number, high: number): number => low + (high - low) * this.rand();
  pick = <T>(values: readonly T[]): T => pick(this.rand, values);
  quality = (): Quality => this.options.quality();
  out = (node: AudioNode, wet: number, layer: Layer): void => {
    this.pool.releaseWith(node, this.sums[layer].dry.add(node));
    if (wet > 0) {
      const send = this.pool.track(this.ctx.createGain());
      send.gain.value = wet;
      node.connect(send);
      this.pool.releaseWith(send, this.sums[layer].wet.add(send));
    }
  };
  noise = (
    kind: NoiseKind,
    o: NoiseOptions,
  ): { f: BiquadFilterNode; g: GainNode } =>
    this.pool.group(() => noise(this.voices, kind, o));
  drone = (frequency: number, o: DroneOptions): OscillatorNode =>
    this.pool.group(() => drone(this.voices, frequency, o));
  pad = (
    midis: readonly number[],
    time: number,
    duration: number,
    o: PadOptions,
  ): void => this.pool.group(() => pad(this.voices, midis, time, duration, o));
  pluck = (midi: number, time: number, o: VoiceOptions): void =>
    this.pool.group(() => pluck(this.voices, midi, time, o));
  boing = (midi: number, time: number, o: BoingOptions): void =>
    this.pool.group(() => boing(this.voices, midi, time, o));
  setMix(layer: Layer, value: number): void {
    for (const node of Object.values(this.layers[layer]))
      ramp(node.gain, clamp(value, 0, 1.5), this.ctx.currentTime, 0.05);
  }
  seq(step: Sequence['step'], duration: Sequence['duration']): void {
    const sequence = {
      next: this.startedAt + 0.15,
      index: 0,
      step,
      duration,
    };
    this.sequences.push(sequence);
    this.schedule(sequence, this.startedAt + 1.2);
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
    this.alive = false;
    clearInterval(this.interval);
    clearTimeout(this.cleanup);
    this.interval = undefined;
    for (const sum of this.outputSums) sum.dispose();
    this.pool.dispose();
  }
  debug(): { oscillators: number; intervals: number } {
    return {
      oscillators: this.pool.oscillators,
      intervals: this.interval === undefined ? 0 : 1,
    };
  }
}
