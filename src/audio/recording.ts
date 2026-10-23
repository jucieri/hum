import type { Layer } from '../content/types';
import type { NodePool } from './node-pool';
import { playSegments, type SegmentOptions } from './segment-player';

export interface RecordingOptions
  extends Omit<SegmentOptions, 'context' | 'pool' | 'destination'> {
  layer: Layer;
  level: number;
  wet?: number;
  highpass?: number;
  frequency?: number;
  type?: BiquadFilterType;
  q?: number;
  compressor?: {
    threshold: number;
    knee: number;
    ratio: number;
    attack: number;
    release: number;
  };
}
export function recording(
  context: BaseAudioContext,
  pool: NodePool,
  out: (node: AudioNode, wet: number, layer: Layer) => void,
  options: RecordingOptions,
): GainNode {
  const hp = pool.track(context.createBiquadFilter());
  hp.type = 'highpass';
  hp.frequency.value = options.highpass ?? 30;
  const filter = pool.track(context.createBiquadFilter());
  filter.type = options.type ?? 'lowpass';
  filter.frequency.value = options.frequency ?? 8000;
  filter.Q.value = options.q ?? 0.5;
  hp.connect(filter);
  let tail: AudioNode = filter;
  if (options.compressor) {
    const comp = pool.track(context.createDynamicsCompressor());
    for (const key of [
      'threshold',
      'knee',
      'ratio',
      'attack',
      'release',
    ] as const)
      comp[key].value = options.compressor[key];
    tail.connect(comp);
    tail = comp;
  }
  const gain = pool.track(context.createGain());
  gain.gain.value = options.level;
  tail.connect(gain);
  out(gain, options.wet ?? 0, options.layer);
  playSegments({ ...options, context, pool, destination: hp });
  return gain;
}
