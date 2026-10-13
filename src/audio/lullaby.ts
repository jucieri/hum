import { pick, type Random } from './rng';
import { clamp, deg, SCALES } from './theory';

export interface Note {
  bar: number;
  off: number;
  dur: number;
  idx: number;
}
export const PROGRESSION: readonly (readonly number[])[] = [
  [0, 4, 7],
  [0, 4, 7],
  [5, 9, 12],
  [0, 4, 7],
  [-3, 0, 4],
  [5, 9, 12],
  [7, 11, 14],
  [0, 4, 7],
];
const rhythms = [[2, 1], [1, 1, 1], [1, 2], [2, 1], [3]] as const;
const pitchClass = (value: number): number => ((value % 12) + 12) % 12;
export function snap(
  index: number,
  chord: readonly number[],
  previous?: number,
): number {
  const classes = chord.map(pitchClass);
  for (const distance of [0, 1, -1, 2, -2]) {
    const candidate = index + distance;
    if (
      candidate >= 2 &&
      candidate <= 10 &&
      (previous === undefined || Math.abs(candidate - previous) <= 2) &&
      classes.includes(pitchClass(deg(SCALES.maj, candidate)))
    )
      return candidate;
  }
  if (previous !== undefined) {
    const candidates = Array.from({ length: 9 }, (_, i) => i + 2)
      .filter(
        (candidate) =>
          Math.abs(candidate - previous) <= 2 &&
          classes.includes(pitchClass(deg(SCALES.maj, candidate))),
      )
      .sort((a, b) => Math.abs(a - index) - Math.abs(b - index));
    if (candidates[0] !== undefined) return candidates[0];
  }
  return index;
}
export function makePhrase(rand: Random, progression = PROGRESSION): Note[] {
  const notes: Note[] = [];
  let index: number = pick(rand, [4, 5, 6]);
  for (let bar = 0; bar < 8; bar++) {
    const chord = progression[bar];
    if (!chord) throw new RangeError('Eight chords are required');
    const rhythm: readonly number[] = bar === 7 ? [3] : pick(rand, rhythms);
    let off = 0;
    rhythm.forEach((dur, k) => {
      if (bar === 7) index = 5;
      else {
        index = clamp(index + pick(rand, [-2, -1, -1, 0, 1, 1, 2]), 2, 10);
        // QUESTION(Q8): Keep chord snapping within two degrees of the prior note.
        if (off === 0) index = snap(index, chord, notes.at(-1)?.idx);
        if (bar === 6 && k === rhythm.length - 1)
          index = snap(pick(rand, [4, 6]), chord);
      }
      notes.push({ bar, off, dur, idx: index });
      off += dur;
    });
  }
  return notes;
}
export function makeForm(rand: Random): Note[][] {
  const a = makePhrase(rand),
    b = makePhrase(rand);
  return [a, a, b, a];
}
