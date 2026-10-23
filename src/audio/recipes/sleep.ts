// Sleep v10 (DESIGN §8.11–§8.13): the opening 「星光」, a pad that breathes with the sea, and a
// foreground of voices that take turns all night. Reference: dev/sleep-reference (`candidate`).
import type { ModuleCtx } from '../module';
import type { Phase } from '../phase';
import type { Bias } from '../bias';
import { KEYS } from '../theory';
import { AUDIO_META } from '../../content/audio-copy';
import { JUST, ROOTS, TRIM } from '../sleep/score';
import { sleepBase } from '../sleep/base';
import { sleepForeground } from '../sleep/foreground';

/** Just-intonation pitch of a major-pentatonic tone `semi` semitones above the pad root. */
export function justHz(root: number, semi: number): number {
  const pc = ((semi % 12) + 12) % 12,
    ratio = JUST[pc];
  if (ratio === undefined) throw new RangeError(`not pentatonic: ${semi}`);
  return (
    440 *
    Math.pow(2, (root - 69) / 12) *
    ratio *
    Math.pow(2, Math.floor(semi / 12))
  );
}
export function sleep(M: ModuleCtx, ph: Phase, bias: Bias): void {
  const root = M.pick(ROOTS);
  M.bpm = Math.round(40 * ph.tempo);
  M.key = KEYS[root % 12] + AUDIO_META.sleep;
  const recordings = M.options.recordings;
  if (M.trim) M.trim.gain.value = recordings ? TRIM.recorded : TRIM.synthetic;
  const hz = (semi: number) => justHz(root, semi);
  const base = sleepBase(M, root, hz, recordings);
  sleepForeground(M, root, hz, base, bias.density);
}
