import type { NodePool } from '../node-pool';
import { highpass } from '../highpass';

/**
 * Sleep v10 output (DESIGN §8.11 「处理和响度」): the dry sum through a 28 Hz high-pass and a
 * −3 dB shelf at 7 kHz into a trim gain, the wet sum into the 6.5 s hall. Returns the trim.
 */
export function sleepOutput(
  ctx: BaseAudioContext,
  pool: NodePool,
  dry: GainNode,
  wet: GainNode,
  master: AudioNode,
  hall: AudioNode,
): GainNode {
  const hp = pool.track(highpass(ctx, 28, 0.6));
  const shelf = pool.track(ctx.createBiquadFilter());
  shelf.type = 'highshelf';
  shelf.frequency.value = 7000;
  shelf.gain.value = -3;
  const trim = pool.track(ctx.createGain());
  dry.connect(hp);
  hp.connect(shelf);
  shelf.connect(trim);
  trim.connect(master);
  wet.connect(hall);
  return trim;
}
