import { describe, expect, it } from 'vitest';
import { rng, newSeed, pick } from '../../src/audio/rng';
import { deg, mtof, SCALES, KEYS } from '../../src/audio/theory';
import { phaseById, phaseOf } from '../../src/audio/phase';
import {
  makePhrase,
  makeForm,
  PROGRESSION,
  snap,
} from '../../src/audio/lullaby';

describe('deterministic musical foundations', () => {
  it('matches the prototype rng(427) snapshot', () => {
    const random = rng(427);
    expect(Array.from({ length: 5 }, random)).toMatchInlineSnapshot(`
      [
        0.05350933689624071,
        0.46837838320061564,
        0.9714391164015979,
        0.25279476935975254,
        0.6487580668181181,
      ]
    `);
    expect(rng(-1)()).toBe(rng(4294967295)());
  });
  it('selects seeds without retry loops or avoided values', () => {
    expect(newSeed([], () => 0)).toBe(1);
    expect(newSeed([], () => 0.999999)).toBe(9999);
    expect(newSeed([1, 2, 3], () => 0)).toBe(4);
    expect(newSeed()).toBeGreaterThanOrEqual(1);
    expect(() =>
      newSeed(Array.from({ length: 9999 }, (_, i) => i + 1)),
    ).toThrow(RangeError);
    expect(() => pick(rng(1), [])).toThrow(RangeError);
  });
  it('handles octave boundaries and negative scale degrees', () => {
    expect(mtof(69)).toBe(440);
    expect(mtof(81)).toBe(880);
    expect(deg(SCALES.maj, -1)).toBe(-3);
    expect(deg(SCALES.maj, 5)).toBe(12);
    expect(deg(SCALES.min, 1)).toBe(3);
    expect(KEYS).toHaveLength(12);
    expect(() => deg([], 1)).toThrow(RangeError);
    expect(() => deg(SCALES.maj, 0.5)).toThrow(RangeError);
  });
  it.each([
    [0, 'night'],
    [4, 'night'],
    [5, 'morning'],
    [10, 'morning'],
    [11, 'afternoon'],
    [16, 'afternoon'],
    [17, 'evening'],
    [21, 'evening'],
    [22, 'night'],
    [23, 'night'],
  ] as const)('maps local hour %i to %s', (hour, id) => {
    expect(phaseOf(new Date(2026, 9, 13, hour)).id).toBe(id);
    expect(phaseOf(new Date(2026, 9, 13, hour))).toEqual(phaseById(id));
    expect(phaseOf().tempo).toBeGreaterThan(0);
  });
  it('keeps phase results independent', () => {
    const phase = phaseById('morning');
    phase.tempo = 99;
    expect(phaseById('morning').tempo).toBe(1.06);
  });
  it('validates all five phrase properties over seeds 1 through 200', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const phrase = makePhrase(rng(seed));
      expect(phrase, `seed ${seed}`).toEqual(makePhrase(rng(seed)));
      for (let bar = 0; bar < 8; bar++) {
        const notes = phrase.filter((note) => note.bar === bar);
        expect(notes.reduce((sum, n) => sum + n.dur, 0)).toBe(3);
        const first = notes[0];
        expect(first?.off).toBe(0);
        expect(PROGRESSION[bar]?.map((pitch) => (pitch + 12) % 12)).toContain(
          deg(SCALES.maj, first?.idx ?? -99) % 12,
        );
      }
      expect(phrase.at(-1)?.idx).toBe(5);
      for (let i = 1; i < phrase.length; i++) {
        const note = phrase[i],
          previous = phrase[i - 1];
        if (
          !note ||
          !previous ||
          note.bar === 7 ||
          (note.bar === 6 && note.off + note.dur === 3)
        )
          continue;
        expect(
          Math.abs(note.idx - previous.idx),
          `seed ${seed}, bar ${note.bar}, ${previous.idx} -> ${note.idx}`,
        ).toBeLessThanOrEqual(2);
      }
    }
  });
  it('retains AABA form and rejects an incomplete progression', () => {
    const form = makeForm(rng(427));
    expect(form[0]).toEqual(form[1]);
    expect(form[0]).toEqual(form[3]);
    expect(form[2]).not.toEqual(form[0]);
    expect(snap(2, [])).toBe(2);
    expect(() => makePhrase(rng(1), [])).toThrow(RangeError);
  });
});
