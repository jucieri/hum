import type {
  NoiseKind,
  NoiseOptions,
  DroneOptions,
  PadOptions,
} from './types';
import { lfo, panner, type VoiceContext } from './voice-context';
import { mtof } from './theory';
import { playSegments } from './segment-player';

export function noise(
  v: VoiceContext,
  kind: NoiseKind,
  o: NoiseOptions,
): { f: BiquadFilterNode; g: GainNode } {
  const {
    level = 0.05,
    type = 'lowpass',
    freq = 800,
    q = 0.5,
    lfoRate = 0,
    lfoDepth = 0,
    gainLfoRate = 0,
    gainLfoDepth = 0,
    wet = 0.1,
    layer,
  } = o;
  const filter = v.pool.track(v.ctx.createBiquadFilter());
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  const gain = v.pool.track(v.ctx.createGain());
  gain.gain.value = level;
  filter.connect(gain);
  v.out(gain, wet, layer);
  if (lfoRate) lfo(v, lfoRate, lfoDepth, filter.frequency);
  if (gainLfoRate) lfo(v, gainLfoRate, gainLfoDepth, gain.gain);
  playSegments({
    context: v.ctx,
    pool: v.pool,
    buffer: v.buffers[kind],
    destination: filter,
    random: v.noiseRandom(),
    schedule: v.schedule,
    minimum: 6,
    maximum: 10,
    crossfade: 2,
    wrapOffsets: true,
    from: o.from,
    until: o.until,
  });
  return { f: filter, g: gain };
}
export function drone(
  v: VoiceContext,
  freq: number,
  o: DroneOptions,
): OscillatorNode {
  const {
    type = 'sine',
    level = 0.04,
    p = 0,
    cutoff = 0,
    wet = 0.2,
    layer,
  } = o;
  const osc = v.pool.source(v.ctx.createOscillator(), true);
  osc.type = type;
  osc.frequency.value = freq;
  let node: AudioNode = osc;
  if (cutoff) {
    const filter = v.pool.track(v.ctx.createBiquadFilter());
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    osc.connect(filter);
    node = filter;
  }
  const gain = v.pool.track(v.ctx.createGain());
  gain.gain.value = level;
  node.connect(gain);
  v.out(panner(v, gain, p), wet, layer);
  osc.start();
  return osc;
}
export function pad(
  v: VoiceContext,
  midis: readonly number[],
  time: number,
  dur: number,
  o: PadOptions,
): void {
  const {
    level = 0.04,
    attack = 3,
    release = 4,
    type = 'triangle',
    cutoff = 1000,
    wet = 0.5,
    detune = 7,
    layer,
  } = o;
  const filter = v.pool.track(v.ctx.createBiquadFilter());
  filter.type = 'lowpass';
  filter.frequency.value = cutoff * v.phase.bright;
  filter.Q.value = 0.3;
  const gain = v.pool.track(v.ctx.createGain());
  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(level, time + attack);
  gain.gain.linearRampToValueAtTime(
    level,
    Math.max(time + attack, time + dur - release),
  );
  gain.gain.linearRampToValueAtTime(0, time + dur);
  filter.connect(gain);
  v.out(gain, wet, layer);
  const detunes =
    v.quality() === 'lite' || detune === 0 ? [0] : [-detune, detune];
  const per = 1 / Math.sqrt(midis.length * detunes.length);
  const oscillators: OscillatorNode[] = [];
  let inputs: AudioNode[] = [];
  for (const midi of midis)
    for (const d of detunes) {
      const osc = v.pool.source(v.ctx.createOscillator(), true);
      osc.type = type;
      osc.frequency.value = mtof(midi);
      osc.detune.value = d;
      const voiceGain = v.pool.track(v.ctx.createGain());
      voiceGain.gain.value = per;
      osc.connect(voiceGain);
      inputs.push(voiceGain);
      oscillators.push(osc);
    }
  // QUESTION(Q15): Wire the entire chord before any oscillator starts.
  // Immutable internal sums avoid filter-amplified rounding without live rewiring.
  while (inputs.length > 1) {
    const next: AudioNode[] = [];
    for (let i = 0; i < inputs.length; i += 2) {
      const right = inputs[i + 1];
      if (!right) {
        next.push(inputs[i]!);
        continue;
      }
      const sum = v.pool.track(v.ctx.createGain());
      inputs[i]!.connect(sum);
      right.connect(sum);
      next.push(sum);
    }
    inputs = next;
  }
  inputs[0]?.connect(filter);
  for (const osc of oscillators) {
    osc.start(time);
    osc.stop(time + dur + 0.1);
  }
}
