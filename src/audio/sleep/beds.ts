// Sleep v10 environment beds (DESIGN §8.11 「海浪」「风、远浪、空气声」): the recordings, or the
// synthetic noise beds that stand in for them, and the envelope follower that lets the pad
// breathe with the real waves. Each bed registers exactly one sequence, recorded or not.
import type { ModuleCtx } from '../module';
import type { Layer } from '../../content/types';
import type { NoiseKind } from '../types';
import { playSegments } from '../segment-player';
import { highpass } from '../highpass';
import { FOLLOW_K } from './score';

export interface Bed {
  /** Raw sum of the segments (recordings only), before any processing. */
  tap?: GainNode;
  f: BiquadFilterNode;
  /** Level. */
  g: GainNode;
  /** Post gain, free for gusts and surges. */
  d: GainNode;
}
interface BedOptions {
  type?: BiquadFilterType;
  freq: number;
  q?: number;
  wet: number;
  layer?: Layer;
  /** Context times, as in the reference recipe. */
  from?: number;
  until?: number;
}
function chain(M: ModuleCtx, o: BedOptions) {
  const f = M.pool.track(M.ctx.createBiquadFilter());
  f.type = o.type ?? 'lowpass';
  f.frequency.value = o.freq;
  f.Q.value = o.q ?? 0.5;
  const g = M.pool.track(M.ctx.createGain());
  g.gain.value = 0.0001;
  const d = M.pool.track(M.ctx.createGain());
  g.connect(d);
  M.out(d, o.wet, o.layer ?? 'amb');
  return { f, g, d };
}
const span = (M: ModuleCtx, o: BedOptions) => ({
  ...(o.from !== undefined ? { from: o.from - M.t0 } : {}),
  ...(o.until !== undefined ? { until: o.until - M.t0 } : {}),
});
/** Random 6–10 s stretches of a 13 s noise buffer (§8.14). */
export function noiseBed(M: ModuleCtx, kind: NoiseKind, o: BedOptions): Bed {
  const { f, g, d } = chain(M, o);
  f.connect(g);
  playSegments({
    context: M.ctx,
    pool: M.pool,
    buffer: M.options.buffers[kind],
    destination: f,
    random: M.rand,
    schedule: (step, duration) => M.seq(step, duration),
    minimum: 6,
    maximum: 10,
    crossfade: 2,
    points: 32,
    wrapOffsets: true,
    ...span(M, o),
  });
  return { f, g, d };
}
/** Random stretches of a recording (§8.12): high-pass, shaping filter, optional compressor. */
export function recordedBed(
  M: ModuleCtx,
  buffer: AudioBuffer,
  o: BedOptions & {
    seg: [number, number];
    crossfade: number;
    highpass: number;
    compressor?: Record<
      'threshold' | 'knee' | 'ratio' | 'attack' | 'release',
      number
    >;
    pair?: boolean;
  },
): Bed {
  const { f, g, d } = chain(M, o);
  const tap = M.pool.track(M.ctx.createGain());
  const h = M.pool.track(highpass(M.ctx, o.highpass, 0.5));
  tap.connect(h);
  h.connect(f);
  if (o.compressor) {
    const c = M.pool.track(M.ctx.createDynamicsCompressor());
    for (const key of [
      'threshold',
      'knee',
      'ratio',
      'attack',
      'release',
    ] as const)
      c[key].value = o.compressor[key];
    f.connect(c);
    c.connect(g);
  } else f.connect(g);
  playSegments({
    context: M.ctx,
    pool: M.pool,
    buffer,
    destination: tap,
    random: M.rand,
    schedule: (step, duration) => M.seq(step, duration),
    minimum: o.seg[0],
    maximum: o.seg[1],
    crossfade: o.crossfade,
    points: 48,
    ...(o.pair ? { pair: true } : {}),
    ...span(M, o),
  });
  return { tap, f, g, d };
}
/**
 * The real sea's slow envelope as a control signal w (about ±0.6, at most ±1.2): rectify,
 * smooth to 0.5 Hz, remove the mean, scale and soft-limit. Sub-hertz filters are one-pole
 * IIR filters: biquads lose these corners to rounding (DESIGN §8.11).
 */
export function follower(M: ModuleCtx, tap: AudioNode, dest: AudioNode): void {
  const n = 1025,
    abs = new Float32Array(n),
    limit = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const x = (k / (n - 1)) * 2 - 1;
    abs[k] = Math.abs(x);
    limit[k] = 1.2 * Math.tanh((x * 3) / 1.2);
  }
  const rect = M.pool.track(M.ctx.createWaveShaper());
  rect.curve = abs;
  const sr = M.ctx.sampleRate,
    p = Math.exp((-2 * Math.PI * 0.5) / sr),
    R = Math.exp((-2 * Math.PI * 0.04) / sr);
  const l1 = M.pool.track(M.ctx.createIIRFilter([1 - p], [1, -p])),
    l2 = M.pool.track(M.ctx.createIIRFilter([1 - p], [1, -p])),
    dc = M.pool.track(M.ctx.createIIRFilter([1, -1], [1, -R]));
  const k = M.pool.track(M.ctx.createGain());
  k.gain.value = FOLLOW_K / 3;
  const sat = M.pool.track(M.ctx.createWaveShaper());
  sat.curve = limit;
  tap.connect(rect);
  rect.connect(l1);
  l1.connect(l2);
  l2.connect(dc);
  dc.connect(k);
  k.connect(sat);
  sat.connect(dest);
}
