import { describe, expect, it } from 'vitest';
import { rng, sequenceStream } from '../../src/audio/rng';
import { drawFrom } from '../../src/audio/sleep/draw';
import { planLine } from '../../src/audio/sleep/line';
import { planFlavour, planVoice } from '../../src/audio/sleep/voice';
import { advance, conductor, pickType } from '../../src/audio/sleep/conductor';
import { motifShift, overture } from '../../src/audio/sleep/motif';
import {
  FG,
  GAP,
  LINE,
  MOTIF,
  ROOTS,
  SPAN,
  STABLE,
  type Stage,
} from '../../src/audio/sleep/score';
import { justHz } from '../../src/audio/recipes/sleep';

const pc = (semi: number) => ((semi % 12) + 12) % 12;
const PENTA = [0, 2, 4, 7, 9];
const stages: Stage[] = [1, 2, 3];

describe('sleep v10 planners', () => {
  it('places the opening motif exactly: four passes of six notes, slower each time', () => {
    const notes = overture(4);
    expect(notes).toHaveLength(24);
    let start = 4;
    for (let pass = 0; pass < 4; pass++) {
      const unit = SPAN[pass]! / 6;
      let t = start;
      for (let k = 0; k < 6; k++) {
        const note = notes[pass * 6 + k]!;
        expect(Math.abs(note.t - t)).toBeLessThanOrEqual(1e-9);
        expect(note.semi).toBe(MOTIF.semis[k]);
        if (k < 5) t += MOTIF.ioi[k]! * unit;
      }
      start += SPAN[pass]! + (pass < 3 ? GAP[pass]! : 0);
    }
    expect(notes.at(-1)!.t).toBeCloseTo(73.25, 9);
    for (const root of ROOTS) {
      const mean = MOTIF.semis.reduce((x, v) => x + v, 0) / 6;
      expect(Math.abs(root + motifShift(root) + mean - 85)).toBeLessThanOrEqual(
        6,
      );
    }
  });

  it('keeps every high-line phrase stepwise, overlapping and resolved (10000 phrases)', () => {
    const d = drawFrom(rng(1));
    for (let i = 0; i < 10000; i++) {
      const stage = stages[i % 3]!,
        first = i % 7 === 0,
        t = 100;
      const phrase = planLine(d, t, stage, first);
      const [lo, hi] = FG[stage].notes;
      expect(phrase.n).toBeGreaterThanOrEqual(lo);
      expect(phrase.n).toBeLessThanOrEqual(hi);
      expect(phrase.notes).toHaveLength(phrase.n);
      expect(phrase.notes[0]!.t).toBe(t);
      phrase.notes.forEach((note, j) => {
        expect(LINE).toContain(note.semi);
        expect(pc(note.semi)).not.toBe(9);
        if (note.below) expect(PENTA).toContain(pc(note.below.semi));
        expect(note.A).toBeGreaterThanOrEqual(first && j === 0 ? 6 : 4);
        expect(note.A).toBeLessThanOrEqual(6);
        const next = phrase.notes[j + 1];
        if (next) {
          expect(next.t - note.t).toBeGreaterThanOrEqual(9);
          expect(next.t - note.t).toBeLessThanOrEqual(14);
          expect(next.semi).not.toBe(note.semi);
          expect(Math.abs(next.semi - note.semi)).toBeLessThanOrEqual(7);
          expect(note.t + note.A + note.H).toBeCloseTo(next.t + 1.5, 9);
          const after = phrase.notes[j + 2];
          if (after && j + 2 < phrase.n - 1)
            expect(after.semi).not.toBe(note.semi);
        } else {
          expect(STABLE).toContain(note.semi);
          expect([0, 4, 7]).toContain(pc(note.semi));
          expect(note.R).toBeGreaterThanOrEqual(8);
          expect(note.R).toBeLessThanOrEqual(12);
          expect(phrase.rel).toBeCloseTo(note.t + note.A + note.H, 9);
        }
      });
      expect(phrase.end).toBe(Math.max(...phrase.notes.map((n) => n.end)));
    }
  });

  it('chooses vocal-pad voicings away from the pad and keeps them pentatonic (10000 voicings)', () => {
    const d = drawFrom(rng(2));
    const pads = [
      [0, 7, 12, 16],
      [0, 7, 16, 19, 14],
      [-5, 0, 7, 16],
      [0, 7, 19],
      [24, 28, 31],
    ];
    for (let i = 0; i < 10000; i++) {
      const stage = stages[i % 3]!,
        avoid = pads[i % pads.length]!;
      const plan = planVoice(d, 50, stage, avoid);
      const tones = [...plan.held, ...plan.top];
      const clash = tones.some((s) => avoid.includes(s));
      if (clash) {
        // Only when every voicing clashes with this pad.
        for (const v of [
          [19, 24, 28, 26],
          [19, 24, 26, 28],
          [19, 24, 31, 28],
          [24, 28, 31, 36],
        ])
          expect(v.some((s) => avoid.includes(s))).toBe(true);
      }
      for (const s of tones) {
        expect(PENTA).toContain(pc(s));
        expect(pc(s)).not.toBe(9);
      }
      if (stage === 3) expect(plan.top.length).toBeLessThanOrEqual(2);
      expect(plan.notes).toHaveLength(plan.held.length + plan.top.length);
      expect(plan.end).toBeCloseTo(plan.rel + plan.notes[0]!.R, 9);
      for (const note of plan.notes) expect(note.drift).toHaveLength(8);
    }
  });

  it('never plays the same kind three times, spaces flavours and keeps at most two voices (10000 items)', () => {
    const d = drawFrom(rng(3)),
      c = conductor();
    let t = 0,
      kind: 'echo' | 'bloom' = 'echo';
    const items: {
      type: string;
      t: number;
      end: number;
      rel: number;
      stage: Stage;
    }[] = [];
    for (let i = 0; i < 10000; i++) {
      const stage = stages[Math.floor(i / 3400)] ?? 3;
      const type = i === 0 ? 'line' : pickType(d, c, t, stage);
      let rel: number, end: number;
      if (type === 'line') ({ rel, end } = planLine(d, t, stage, i === 0));
      else if (type === 'voice') ({ rel, end } = planVoice(d, t, stage, []));
      else {
        ({ rel, end } = planFlavour(d, t, stage, kind));
        kind = kind === 'echo' ? 'bloom' : 'echo';
      }
      const item = { type, t, rel, end, stage };
      const { next, over } = advance(d, c, item);
      items.push(item);
      const k = items.length - 1;
      if (k >= 2) {
        expect(items[k - 1]!.type === type && items[k - 2]!.type === type).toBe(
          false,
        );
        expect(t).toBeGreaterThanOrEqual(items[k - 2]!.end - 1e-9);
      }
      if (type === 'flavour') {
        const previous = items
          .slice(0, k)
          .reverse()
          .find((x) => x.type === 'flavour');
        if (previous)
          expect(t - previous.t).toBeGreaterThanOrEqual(FG[stage].flavourEvery);
      }
      const before = items[k - 1];
      if (over) expect(next).toBeGreaterThanOrEqual(rel - 1e-9);
      else if (!(before && next === before.end)) {
        expect(next - end).toBeGreaterThanOrEqual(FG[stage].gap[0] - 1e-9);
        expect(next - end).toBeLessThanOrEqual(FG[stage].gap[1] + 1e-9);
      }
      t = next;
    }
  });

  it('derives one stream per sequence and tunes every tone in just intonation', () => {
    const a = sequenceStream(427, 0),
      b = sequenceStream(427, 0),
      c = sequenceStream(427, 1);
    const first = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(first);
    expect(c()).not.toBe(first[0]);
    const f0 = 440 * Math.pow(2, (50 - 69) / 12);
    expect(justHz(50, 0)).toBeCloseTo(f0, 9);
    expect(justHz(50, 7)).toBeCloseTo(f0 * 1.5, 9);
    expect(justHz(50, 16)).toBeCloseTo(f0 * 2.5, 9);
    expect(justHz(50, -5)).toBeCloseTo(f0 * 0.75, 9);
    expect(justHz(50, 9)).toBeCloseTo((f0 * 5) / 3, 9);
    expect(() => justHz(50, 5)).toThrow(RangeError);
  });
});
