// The high line (DESIGN §8.11 「高音线」): one phrase of long, stepwise, overlapping notes.
// Pure: every random number comes from `d`, in the same order as the reference recipe.
import { clamp, type Draw } from './draw';
import { BELOW, FG, LINE, STABLE, type Stage } from './score';

export interface LineNote {
  semi: number;
  t: number;
  A: number;
  H: number;
  R: number;
  end: number;
  /** Pan moves from p0 to p1 over the note. */
  p0: number;
  p1: number;
  /** Cents added to the two saws (−7, +6). */
  detune: [number, number];
  /** The third or fourth below, or null. */
  below: { semi: number; detune: [number, number] } | null;
}
export interface LinePhrase {
  n: number;
  notes: LineNote[];
  rel: number;
  end: number;
  rippleX: number;
}
export function planLine(
  d: Draw,
  t: number,
  stage: Stage,
  first: boolean,
): LinePhrase {
  const E = FG[stage];
  const n = E.notes[0] + Math.floor(d.r(0, E.notes[1] - E.notes[0] + 1));
  const arch = d.rand() < 0.6;
  const tones: readonly number[] = LINE;
  let idx = tones.indexOf(arch ? d.pick([19, 24]) : d.pick([19, 24, 26])),
    x = t,
    dir = 1;
  const steps: {
    semi: number;
    t: number;
    A: number;
    dur: number;
    R: number;
  }[] = [];
  for (let j = 0; j < n; j++) {
    const last = j === n - 1;
    if (j > 0) {
      if (arch && j === Math.ceil(n / 2)) dir = -1;
      const prev2 =
        steps.length >= 2 ? tones.indexOf(steps[steps.length - 2]!.semi) : -1;
      const moves = [dir, dir * 2, -dir, -dir * 2]
        .map((m) => idx + m)
        .filter((k) => k >= 0 && k < tones.length && k !== prev2);
      const k = moves.length > 1 && d.rand() < 0.25 ? moves[1] : moves[0];
      if (k !== undefined) {
        dir = Math.sign(k - idx) || dir;
        idx = k;
      }
    }
    if (last && !STABLE.includes(tones[idx]!)) {
      const prev = steps.length ? steps[steps.length - 1]!.semi : tones[idx]!;
      const target = STABLE.filter((v) => v !== prev).sort(
        (p, q) => Math.abs(p - prev) - Math.abs(q - prev) || q - p,
      )[0]!;
      idx = tones.indexOf(target);
    }
    const semi = tones[idx]!,
      dur = last ? d.r(12, 16) : d.r(9, 14);
    const A = first && j === 0 ? 6 : d.r(4, 6),
      R = last ? d.r(8, 12) : d.r(6, 8);
    steps.push({ semi, t: x, A, dur, R });
    x += dur;
  }
  let end = t,
    rel = t;
  const notes = steps.map((step, k): LineNote => {
    const next = steps[k + 1],
      relAt = next ? next.t + 1.5 : step.t + step.dur;
    const H = Math.max(0.5, relAt - step.t - step.A),
      noteEnd = step.t + step.A + H + step.R;
    end = Math.max(end, noteEnd);
    if (!next) rel = step.t + step.A + H;
    const p0 = d.r(-0.5, 0.5),
      p1 = clamp(p0 + d.r(-0.4, 0.4), -0.6, 0.6);
    const detune: [number, number] = [d.r(-1.5, 1.5), d.r(-1.5, 1.5)];
    const belowSemi = BELOW[step.semi] ?? null;
    const below =
      belowSemi === null
        ? null
        : {
            semi: belowSemi,
            detune: [d.r(-1.5, 1.5), d.r(-1.5, 1.5)] as [number, number],
          };
    return {
      semi: step.semi,
      t: step.t,
      A: step.A,
      H,
      R: step.R,
      end: noteEnd,
      p0,
      p1,
      detune,
      below,
    };
  });
  return { n, notes, rel, end, rippleX: d.r(0.25, 0.75) };
}
