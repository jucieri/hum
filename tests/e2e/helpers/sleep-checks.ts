// Structural checks for sleep v10, ported from dev/sleep-reference/checks.js (same rules, same
// tolerances). Input: the event trace of one long pump and of 120 ms ticks.
export interface SleepEvent {
  k: string;
  t: number;
  name?: string;
  A?: number;
  H?: number;
  R?: number | null;
  end?: number | null;
  d?: number;
  stage?: number;
  variant?: number;
  why?: string;
  midis?: number[];
  midi?: number;
  color?: number;
  pass?: number;
  idx?: number;
  last?: number | null;
  type?: string;
  rel?: number;
  n?: number;
  held?: number[];
  top?: number[];
  kind?: string;
  below?: number | null;
  [key: string]: unknown;
}
import { checkForeground } from './sleep-checks-foreground';
const SPAN = [6, 10, 12.5, 16.5],
  GAP = [7, 9, 11];
export const FG: Record<
  number,
  { gap: [number, number]; notes: [number, number]; flavourEvery: number }
> = {
  1: { gap: [8, 35], notes: [4, 6], flavourEvery: 180 },
  2: { gap: [20, 60], notes: [3, 5], flavourEvery: 150 },
  3: { gap: [40, 90], notes: [2, 4], flavourEvery: 150 },
};
const PAD_A: Record<number, number> = { 2: 10, 3: 45 };
export const PENTA = [0, 2, 4, 7, 9],
  CHORD = [0, 4, 7];
const ROOT_PC: Record<string, number> = {
  C: 0,
  'C♯': 1,
  D: 2,
  'E♭': 3,
  E: 4,
  F: 5,
  'F♯': 6,
  G: 7,
  'A♭': 8,
  A: 9,
  'B♭': 10,
  B: 11,
};
export const stageOf = (a: number) => (a < 1200 ? 1 : a < 2400 ? 2 : 3);
export const near = (x: number, y: number, tol = 1e-6) =>
  Math.abs(x - y) <= tol;
export const within = (x: number, [a, b]: readonly [number, number]) =>
  x >= a - 1e-6 && x <= b + 1e-6;
const canon = (trace: SleepEvent[]) =>
  JSON.stringify(
    trace.map((e) =>
      Object.fromEntries(
        Object.entries(e).map(([k, v]) => [
          k,
          typeof v === 'number' ? +v.toFixed(6) : v,
        ]),
      ),
    ),
  );

export function checkSleep(
  trace: SleepEvent[],
  ticks: SleepEvent[],
  {
    key,
    ageOffset,
    seconds,
  }: { key: string; ageOffset: number; seconds: number },
) {
  const failures: Record<string, unknown>[] = [];
  const fail = (rule: string, detail: Record<string, unknown> = {}) => {
    if (failures.length < 40) failures.push({ rule, ...detail });
  };
  if (canon(trace) !== canon(ticks))
    fail('determinism', {
      note: 'one long pump and 120 ms ticks scheduled different events',
    });
  const age = (t: number) => t + ageOffset,
    tAt = (a: number) => a - ageOffset;
  const rootPc = ROOT_PC[key.split(' ')[0]!]!;
  const pcOf = (m: number) => (((m - rootPc) % 12) + 12) % 12;
  const penta = (m: number) => PENTA.includes(pcOf(m));
  const late = ageOffset > 0;

  // 1. Layers at their own speeds, handing over at 20 and 40 minutes.
  const layers = Object.fromEntries(
    trace.filter((e) => e.k === 'layer').map((e) => [e.name!, e]),
  );
  const wantLayer = (
    name: string,
    start: number,
    A: number,
    end: number | null,
    R: number | null,
  ) => {
    const e = layers[name];
    if (!e) return fail('layer present', { name });
    if (
      !near(e.t, start) ||
      !near(e.A!, A) ||
      (end === null ? e.end !== null : !near(e.end!, end)) ||
      (R !== null && !near(e.R!, R))
    )
      fail('layer timing', { name, t: e.t, A: e.A, end: e.end, R: e.R });
  };
  if (ageOffset < 1200) wantLayer('wind', 0, late ? 4 : 80, tAt(1200), 100);
  else if (layers.wind) fail('no wind after 20 min');
  if (ageOffset < 2400) wantLayer('hiss', 0, late ? 4 : 20, tAt(2400), 20);
  else if (layers.hiss) fail('no noise layer after 40 min');
  if (Math.max(0, tAt(2400)) < seconds - 2)
    wantLayer(
      'white',
      Math.max(0, tAt(2400)),
      ageOffset >= 2400 ? 4 : 40,
      null,
      null,
    );
  const gusts = trace.filter((e) => e.k === 'gust');
  if (ageOffset < 1200 && !gusts.every((g) => within(g.d!, [15, 40])))
    fail('gust length');
  const waves = trace.filter((e) => e.k === 'wave'),
    wl = waves.slice(1).map((w, k) => w.t - waves[k]!.t);
  if (wl.some((d) => d < 9 - 1e-6 || d > 15 + 1e-6))
    fail('wave length', { min: Math.min(...wl), max: Math.max(...wl) });
  const wm = wl.reduce((x, v) => x + v, 0) / wl.length,
    wsd = Math.sqrt(wl.reduce((x, v) => x + (v - wm) ** 2, 0) / wl.length);
  if (!(wsd > 0.8)) fail('waves irregular', { sd: +wsd.toFixed(2) });

  // 2. The pad: there at once; new pad at each stage change; re-voiced every 10–14 minutes.
  const sets = trace.filter((e) => e.k === 'padset').sort((a, b) => a.t - b.t);
  if (
    !sets.length ||
    sets[0]!.t > 0.2 ||
    sets[0]!.why !== 'start' ||
    sets[0]!.A !== 4
  )
    fail('pad start');
  const bounds = [1200, 2400].map(tAt).filter((b) => b > 1 && b < seconds - 2);
  for (const b of bounds) {
    const s = sets.find((x) => near(x.t, b));
    if (
      !s ||
      s.why !== 'stage' ||
      s.A !== PAD_A[stageOf(age(b) + 0.5)] ||
      s.R !== 45
    )
      fail('pad handover', { at: b });
  }
  sets.forEach((s, k) => {
    if (s.stage !== stageOf(age(s.t) + 0.5))
      fail('pad stage', { at: +s.t.toFixed(1) });
    if (!(s.midis!.every(penta) && penta(s.color!)))
      fail('pad pitches', { at: +s.t.toFixed(1) });
    const prev = sets[k - 1];
    if (s.why === 'revoice') {
      if (!prev || !within(s.t - prev.t, [600, 850]))
        fail('re-voice interval', { at: +s.t.toFixed(1) });
      if (prev && prev.stage === s.stage && prev.variant === s.variant)
        fail('re-voice changes the voicing', { at: +s.t.toFixed(1) });
      if (bounds.some((b) => b > s.t && b - s.t < 120 - 1e-6))
        fail('no re-voice just before a stage change', { at: +s.t.toFixed(1) });
      if (s.A !== 45 || s.R !== 45)
        fail('re-voice crossfade', { at: +s.t.toFixed(1) });
    }
    const next = sets[k + 1];
    if (next && next.t - s.t > 850 + 120 + 1e-6)
      fail('pad never sits too long', { at: +s.t.toFixed(1) });
  });
  const padTop = Math.max(...sets.flatMap((s) => [...s.midis!, s.color!]));

  // 3. The overture: first star at 4 s, four passes of the same six notes, slower each time.
  const stars = trace.filter((e) => e.k === 'star');
  const ov = trace.find((e) => e.k === 'overture');
  let lastStar: number | null = null;
  if (late) {
    if (stars.length)
      fail('no overture after the start', { stars: stars.length });
  } else {
    if (stars.length !== 24) fail('overture notes', { stars: stars.length });
    const passes = [0, 1, 2, 3].map((p) =>
      stars.filter((s) => s.pass === p).sort((a, b) => a.t - b.t),
    );
    if (stars.length && !near(stars[0]!.t, 4, 1e-3)) fail('first star at 4 s');
    const motif = passes[0]!.map((s) => s.midi).join(',');
    passes.forEach((ps, p) => {
      if (ps.length !== 6)
        return fail('six notes per pass', { pass: p, notes: ps.length });
      if (ps.map((s) => s.midi).join(',') !== motif)
        fail('same six notes every pass', { pass: p });
      const unit = SPAN[p]! / 6;
      if (!near(ps[5]!.t, ps[0]!.t + (SPAN[p]! - unit), 1e-3))
        fail('pass length', { pass: p });
      const following = passes[p + 1];
      if (
        p < 3 &&
        following?.length &&
        !near(following[0]!.t - (ps[0]!.t + SPAN[p]!), GAP[p]!, 1e-3)
      )
        fail('gap between passes', { pass: p });
      if (!ps.every((s) => penta(s.midi!) && s.midi! > padTop))
        fail('star pitches', { pass: p });
    });
    lastStar = stars.length ? Math.max(...stars.map((s) => s.t)) : null;
    if (!ov || (lastStar !== null && !near(ov.last!, lastStar)))
      fail('overture trace');
  }

  const foreground = checkForeground(trace, {
    seconds,
    lastStar,
    age,
    pcOf,
    penta,
    fail,
  });
  return {
    pass: failures.length === 0,
    failures,
    stats: {
      key,
      lastStar: lastStar === null ? null : +lastStar.toFixed(2),
      ...foreground,
      pads: sets.map((s) => [+age(s.t).toFixed(0), s.stage, s.variant, s.why]),
    },
  };
}
