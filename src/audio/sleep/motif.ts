// The opening 「星光」 (DESIGN §8.11 「开场星星」): six notes, four passes, slower each time.
import { GAP, MOTIF, SPAN } from './score';

export interface StarNote {
  t: number;
  semi: number;
  pass: number;
  k: number;
}
/** Octave shift that puts the motif's mean pitch nearest MIDI 85 above a pad root. */
export const motifShift = (root: number): number =>
  12 *
  Math.round((85 - MOTIF.semis.reduce((x, v) => x + v, 0) / 6 - root) / 12);
/** The 24 notes from `first` (the first star) on; the last element is the last star. */
export function overture(first: number): StarNote[] {
  const notes: StarNote[] = [];
  let x = first;
  for (let pass = 0; pass < 4; pass++) {
    const unit = SPAN[pass]! / 6;
    let y = x;
    MOTIF.semis.forEach((semi, k) => {
      notes.push({ t: y, semi, pass, k });
      if (k < 5) y += MOTIF.ioi[k]! * unit;
    });
    x += SPAN[pass]! + (pass < 3 ? GAP[pass]! : 0);
  }
  return notes;
}
