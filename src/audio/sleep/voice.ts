// The vocal pad (DESIGN §8.11 「人声铺底」) and the flavours (「点缀」).
// Pure: every random number comes from `d`, in the same order as the reference recipe.
import type { Draw } from './draw';
import { FG, LEVEL, MOTIF, VOICES, type Stage } from './score';

export interface VoiceNote {
  semi: number;
  t: number;
  A: number;
  H: number;
  R: number;
  level: number;
  pan: number;
  /** Per partial (1–8): [time, factor of its base amplitude] points of its slow drift. */
  drift: [number, number][][];
  /** Cents added to the two saws (−8, +8). */
  detune: [number, number];
}
export interface VoicePlan {
  voicing: number;
  held: readonly number[];
  top: readonly number[];
  notes: VoiceNote[];
  rel: number;
  end: number;
}
/** Voicings that share no tone with the pad set now sounding (including a colour tone that is on). */
export function voicingChoices(avoid: readonly number[]): number[] {
  const free = VOICES.map((_, i) => i).filter(
    (i) =>
      ![...VOICES[i]!.held, ...VOICES[i]!.top].some((s) => avoid.includes(s)),
  );
  return free.length ? free : VOICES.map((_, i) => i);
}
function voiceNote(
  d: Draw,
  semi: number,
  t: number,
  A: number,
  H: number,
  R: number,
  level: number,
  pan: number,
): VoiceNote {
  const end = t + A + H + R,
    drift: [number, number][][] = [];
  for (let n = 1; n <= 8; n++) {
    const points: [number, number][] = [];
    for (let x = t + d.r(1, 3); x < end; x += d.r(3, 7))
      points.push([x, d.r(0.8, 1.25)]);
    drift.push(points);
  }
  return {
    semi,
    t,
    A,
    H,
    R,
    level,
    pan,
    drift,
    detune: [d.r(-1.5, 1.5), d.r(-1.5, 1.5)],
  };
}
export function planVoice(
  d: Draw,
  t: number,
  stage: Stage,
  avoid: readonly number[],
): VoicePlan {
  const lv = LEVEL.voice * FG[stage].lv;
  const voicing = d.pick(voicingChoices(avoid)),
    chosen = VOICES[voicing]!;
  const held = chosen.held,
    top = stage === 3 ? chosen.top.slice(-2) : chosen.top;
  const A = d.r(8, 12),
    steps = top.map(() => d.r(12, 20)),
    H = steps.reduce((x, v) => x + v, 0) + d.r(2, 6),
    R = d.r(12, 18);
  const spread = d.r(0.25, 0.45);
  const notes = held.map((s, k) =>
    voiceNote(d, s, t, A, H, R, lv * (k ? 0.85 : 0.75), k ? spread : -spread),
  );
  let x = t + d.r(1, 3);
  top.forEach((s, k) => {
    const last = k === top.length - 1,
      start = x,
      a = k ? 5 : A,
      until = last ? t + A + H : x + steps[k]! + 2,
      r = last ? R : 7;
    const pan = d.r(-0.15, 0.15);
    notes.push(
      voiceNote(
        d,
        s,
        start,
        a,
        Math.max(0.5, until - start - a),
        r,
        lv * 0.9,
        pan,
      ),
    );
    x += steps[k]!;
  });
  return { voicing, held, top, notes, rel: t + A + H, end: t + A + H + R };
}

export type FlavourPlan =
  | {
      kind: 'echo';
      notes: { semi: number; t: number; level: number; pan: number }[];
      rel: number;
      end: number;
    }
  | {
      kind: 'bloom';
      t: number;
      A: number;
      H: number;
      R: number;
      level: number;
      rel: number;
      end: number;
    };
/** A distant echo of two or three motif notes, or a warm low swell an octave under the root. */
export function planFlavour(
  d: Draw,
  t: number,
  stage: Stage,
  kind: 'echo' | 'bloom',
): FlavourPlan {
  const E = FG[stage];
  if (kind === 'echo') {
    const len = d.pick([2, 3, 3]),
      from = Math.floor(d.r(0, 6 - len + 1)),
      side = d.rand() < 0.5 ? -0.6 : 0.6,
      ioi = d.r(2.6, 3.6);
    const notes = MOTIF.semis.slice(from, from + len).map((semi, k) => ({
      semi,
      t: t + k * ioi,
      level: LEVEL.echo * E.lv * (1 - 0.12 * k),
      pan: side * (1 - 0.2 * k),
    }));
    const lastT = t + (notes.length - 1) * ioi;
    return { kind, notes, rel: lastT, end: lastT + 8 };
  }
  const A = d.r(8, 12),
    H = d.r(15, 25),
    R = d.r(12, 18);
  return {
    kind,
    t,
    A,
    H,
    R,
    level: LEVEL.bloom * E.lv,
    rel: t + A + H,
    end: t + A + H + R,
  };
}
