import type { Layer } from '../content/types';
import type { Buffers } from './buffers';
import type { NodePool } from './node-pool';
import type { Phase } from './phase';
import type { Random } from './rng';
import type { Quality, Ripple } from './types';
import type { Schedule } from './segment-player';
export interface VoiceContext {
  ctx: BaseAudioContext;
  pool: NodePool;
  buffers: Buffers;
  phase: Phase;
  quality: () => Quality;
  events: Ripple[];
  rand: Random;
  noiseRandom: () => Random;
  schedule: Schedule;
  r: (low: number, high: number) => number;
  out: (node: AudioNode, wet: number, layer: Layer) => void;
}
export function panner(
  v: VoiceContext,
  node: AudioNode,
  pan: number,
): AudioNode {
  if (!pan) return node;
  const p = v.pool.track(v.ctx.createStereoPanner());
  p.pan.value = pan;
  node.connect(p);
  return p;
}
export function lfo(
  v: VoiceContext,
  rate: number,
  depth: number,
  parameter: AudioParam,
  time = 0,
): OscillatorNode {
  const osc = v.pool.source(v.ctx.createOscillator(), true),
    gain = v.pool.track(v.ctx.createGain());
  osc.frequency.value = rate;
  gain.gain.value = depth;
  osc.connect(gain);
  gain.connect(parameter);
  osc.start(time);
  return osc;
}
export function emit(v: VoiceContext, event: Ripple): void {
  v.events.push(event);
  if (v.events.length > 80) v.events.shift();
}
