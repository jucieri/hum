// Foreground rules of the sleep v10 structural checks (dev/sleep-reference/checks.js, part 4).
import {
  FG,
  CHORD,
  near,
  stageOf,
  within,
  type SleepEvent,
} from './sleep-checks';

export function checkForeground(
  trace: SleepEvent[],
  c: {
    seconds: number;
    lastStar: number | null;
    age: (t: number) => number;
    pcOf: (m: number) => number;
    penta: (m: number) => boolean;
    fail: (rule: string, detail?: Record<string, unknown>) => void;
  },
) {
  const { seconds, lastStar, age, pcOf, penta, fail } = c;
  // 4. The foreground: voices that take turns all night.
  const fg = trace.filter((e) => e.k === 'fg').sort((a, b) => a.t - b.t);
  const unotes = trace.filter((e) => e.k === 'unote').sort((a, b) => a.t - b.t);
  if (!fg.length) fail('foreground appears');
  if (fg.length) {
    const first = fg[0]!;
    if (first.type !== 'line') fail('the line opens the foreground');
    if (lastStar !== null) {
      if (!within(first.t - lastStar, [12, 16]))
        fail('foreground after the stars');
    } else if (first.t > 12)
      fail('foreground early in a late start', { at: +first.t.toFixed(1) });
  }
  fg.forEach((f, k) => {
    if (f.stage !== stageOf(age(f.t)))
      fail('foreground stage', { at: +f.t.toFixed(1) });
    if (k >= 2 && fg[k - 1]!.type === f.type && fg[k - 2]!.type === f.type)
      fail('never three of a kind running', { at: +f.t.toFixed(1) });
    if (k >= 2 && f.t < (fg[k - 2]!.end as number) - 1e-6)
      fail('at most two foreground voices', { at: +f.t.toFixed(1) });
    const prev = fg[k - 1];
    if (prev) {
      if (f.t < (prev.end as number) - 1e-6) {
        if (f.t < prev.rel! - 1e-6)
          fail('hand-over starts in the fade', { at: +f.t.toFixed(1) });
      } else {
        const gap = f.t - (prev.end as number),
          held = k >= 2 && near(f.t, fg[k - 2]!.end as number);
        if (!held && !within(gap, FG[prev.stage!]!.gap))
          fail('gap between voices', {
            at: +f.t.toFixed(1),
            gap: +gap.toFixed(1),
          });
      }
    }
    if (f.type === 'flavour') {
      const pf = fg
        .slice(0, k)
        .reverse()
        .find((x) => x.type === 'flavour');
      if (pf && f.t - pf.t < FG[f.stage!]!.flavourEvery - 1e-6)
        fail('flavour not too often', { at: +f.t.toFixed(1) });
      const ms = f.kind === 'echo' ? f.midis! : [f.midi!];
      if (!ms.every(penta)) fail('flavour pitches', { at: +f.t.toFixed(1) });
    }
    if (f.type === 'voice') {
      const ms = [...f.held!, ...f.top!];
      if (!ms.every((m) => penta(m) && pcOf(m) !== 9))
        fail('voice pitches', { at: +f.t.toFixed(1) });
    }
    if (f.type === 'line' && (f.end as number) <= seconds - 2) {
      const E = FG[f.stage!]!,
        ns = unotes.filter((n) => n.t >= f.t - 1e-6 && n.t < f.rel! + 1e-6);
      if (ns.length !== f.n || !within(f.n!, E.notes))
        fail('notes per phrase', { at: +f.t.toFixed(1), n: ns.length });
      if (!ns.length || !near(ns[0]!.t, f.t))
        fail('phrase starts with its first note', { at: +f.t.toFixed(1) });
      ns.forEach((n, j) => {
        if (
          !penta(n.midi!) ||
          pcOf(n.midi!) === 9 ||
          (n.below != null && !penta(n.below))
        )
          fail('line pitches', { at: +n.t.toFixed(1) });
        if (!within(n.A!, [4, 6]))
          fail('note swell-in', { at: +n.t.toFixed(1) });
        const next = ns[j + 1];
        if (next) {
          if (!within(next.t - n.t, [9, 14]))
            fail('note length', { at: +n.t.toFixed(1) });
          if (next.midi === n.midi)
            fail('line moves', { at: +next.t.toFixed(1) });
          if (Math.abs(next.midi! - n.midi!) > 7)
            fail('small steps', { at: +next.t.toFixed(1) });
          if (!near(n.t + n.A! + n.H!, next.t + 1.5))
            fail('legato hand-over', { at: +next.t.toFixed(1) });
          const after = ns[j + 2];
          if (after && j + 2 < ns.length - 1 && after.midi === n.midi)
            fail('no A–B–A wobble', { at: +after.t.toFixed(1) });
        } else {
          if (!CHORD.includes(pcOf(n.midi!)))
            fail('phrase ends on a chord tone', { at: +n.t.toFixed(1) });
          if (!within(n.R as number, [8, 12]))
            fail('last note rings out', { at: +n.t.toFixed(1) });
          if (!near(f.rel!, n.t + n.A! + n.H!))
            fail('line item timing', { at: +f.t.toFixed(1) });
        }
      });
    }
  });
  // Base only (no foreground voice) never longer than the stage allows.
  const longest: Record<number, number> = { 1: 0, 2: 0, 3: 0 };
  for (let k = 1; k < fg.length; k++) {
    const lastEnd = Math.max(...fg.slice(0, k).map((x) => x.end as number)),
      gap = fg[k]!.t - lastEnd;
    if (gap > 0) {
      const st = stageOf(age(lastEnd));
      longest[st] = Math.max(longest[st]!, gap);
      if (gap > FG[st]!.gap[1] + 1e-6)
        fail('base-only stretch too long', {
          at: +lastEnd.toFixed(1),
          gap: +gap.toFixed(1),
        });
    }
  }
  const share = (st: number) => {
    let on = 0,
      total = 0;
    for (let t = 0; t < seconds - 60; t++) {
      if (stageOf(age(t)) !== st) continue;
      total++;
      if (fg.some((x) => x.t <= t && (x.end as number) > t)) on++;
    }
    return total ? +(on / total).toFixed(2) : null;
  };
  return {
    firstFg: fg.length ? +fg[0]!.t.toFixed(1) : null,
    share: { 1: share(1), 2: share(2), 3: share(3) },
    longestBaseOnly: Object.fromEntries(
      Object.entries(longest).map(([k, v]) => [k, +v.toFixed(0)]),
    ),
  };
}
