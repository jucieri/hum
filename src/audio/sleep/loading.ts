import type { SampleLease } from '../samples';
import type { SleepRecordings } from '../types';
import { rng } from '../rng';
import { KEYS } from '../theory';
import { AUDIO_META } from '../../content/audio-copy';
import { ROOTS } from './score';

/** Key and BPM a sleep seed will show, before its module exists (its first draw picks the root). */
export function sleepPreview(seed: number, tempo: number) {
  const root = ROOTS[Math.floor(rng(seed)() * ROOTS.length)]!;
  return {
    key: KEYS[root % 12] + AUDIO_META.sleep,
    bpm: Math.round(40 * tempo),
  };
}
/** Both recordings once decoded, or undefined after `timeout` ms (DESIGN §8.12: up to 1.5 s). */
export function awaitRecordings(
  leases: readonly SampleLease[],
  timeout = 1500,
): Promise<SleepRecordings | undefined> {
  return Promise.race([
    Promise.all(leases.map((lease) => lease.ready)).then(([sea, wind]) =>
      sea && wind ? { sea, wind } : undefined,
    ),
    new Promise<undefined>((resolve) =>
      setTimeout(() => resolve(undefined), timeout),
    ),
  ]);
}
