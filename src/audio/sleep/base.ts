// Sleep v10 base (DESIGN §8.11): the sea and the environment layers, then the pad that breathes
// with the sea. Sequence registration order is part of the design: keep it identical to the
// `candidate` recipe of dev/sleep-reference/sleep-engine.js.
import type { ModuleCtx } from '../module';
import type { SleepRecordings } from '../types';
import { highpass } from '../highpass';
import { oceanAt, sleepSea } from './sea';
import { PAD_POWER, PADS, stageOf, type Stage } from './score';
import { DOWN, UP, padTone, planPadTone } from './voices';

export interface PadSet {
  stage: Stage;
  variant: number;
  t: number;
  A: number;
  out: GainNode;
  oscillators: OscillatorNode[];
  tones: { semi: number; lv: number; val: number; g: GainNode }[];
  color: { semi: number; val: number; g: GainNode };
}
export interface SleepBase {
  /** The current pad set (the vocal pad avoids its tones). */
  pad: () => PadSet | null;
}
export function sleepBase(
  M: ModuleCtx,
  root: number,
  hz: (semi: number) => number,
  recordings: SleepRecordings | undefined,
): SleepBase {
  const waveLate = sleepSea(M, recordings);
  const ctx = M.ctx,
    t0 = M.t0,
    a0 = M.age(t0),
    bright = M.phase.bright;
  const at = (age: number) => t0 + age - a0;
  const T20 = at(1200),
    T40 = at(2400);
  const P = { pad: M.part('pad') };

  // The pad: one per stage, re-voiced every 10–14 minutes, breathing with the sea.
  const padLp = (a: number) =>
    (a < 1200 ? 1500 : a < 2400 ? 1300 : 1050) * bright;
  const padW = (a: number) => oceanAt(a) / 0.17;
  const padIn = M.pool.track(highpass(ctx, 80, 0.5));
  const padLpf = M.pool.track(ctx.createBiquadFilter());
  padLpf.type = 'lowpass';
  padLpf.frequency.value = padLp(a0);
  padLpf.Q.value = 0.5;
  const breath = M.pool.track(ctx.createGain());
  breath.gain.value = 1;
  const padOut = M.pool.track(ctx.createGain());
  padOut.gain.value = padW(a0) * P.pad;
  padIn.connect(padLpf);
  padLpf.connect(breath);
  breath.connect(padOut);
  M.out(padOut, 0.8, 'harm');
  const toB = M.pool.track(ctx.createGain());
  toB.gain.value = 0.35;
  waveLate.connect(toB);
  toB.connect(breath.gain);
  const toL = M.pool.track(ctx.createGain());
  toL.gain.value = 260 * bright;
  waveLate.connect(toL);
  toL.connect(padLpf.frequency);
  M.seq(
    (t) => {
      const d = 60,
        a = M.age(t + d);
      padOut.gain.linearRampToValueAtTime(padW(a) * P.pad, t + d);
      padLpf.frequency.linearRampToValueAtTime(padLp(a), t + d);
    },
    () => 60,
  );
  const padSet = (
    stage: Stage,
    variant: number,
    t: number,
    A: number,
  ): PadSet =>
    M.pool.group(() => {
      const D = PADS[stage],
        tonesOf = D.variants[variant]!;
      const out = M.pool.track(ctx.createGain());
      const oscillators: OscillatorNode[] = [];
      const norm = Math.sqrt(
        PAD_POWER / tonesOf.reduce((x, [, lv]) => x + lv * lv, 0),
      );
      out.gain.value = 0;
      out.gain.setValueCurveAtTime(UP, t, A);
      out.connect(padIn);
      const tones = tonesOf.map(([semi, lv]) => {
        const level = D.level * lv * norm;
        const g = padTone(
          M,
          D,
          hz(semi),
          level,
          planPadTone(M, D),
          out,
          oscillators,
        );
        return { semi, lv: lv * norm, val: level, g };
      });
      const colorTone = padTone(
        M,
        D,
        hz(D.color),
        D.level,
        planPadTone(M, D),
        out,
        oscillators,
      );
      colorTone.gain.value = 0.0001;
      for (const o of oscillators) o.start(t);
      return {
        stage,
        variant,
        t,
        A,
        out,
        oscillators,
        tones,
        color: { semi: D.color, val: 0.0001, g: colorTone },
      };
    });
  const release = (set: PadSet, time: number, R: number) => {
    const t = Math.max(time, set.t + set.A + 0.01); // never cut into its own swell-in
    set.out.gain.setValueCurveAtTime(DOWN, t, R);
    for (const o of set.oscillators) o.stop(t + R + 0.2);
  };
  let current: PadSet | null = null,
    padNext = 0;
  const nextBoundary = (t: number) => [T20, T40].find((b) => b > t + 1) ?? null;
  M.seq(
    (t, i) => {
      const stage = stageOf(M.age(t) + 0.5);
      const midis = (s: Stage, v: number) =>
        PADS[s].variants[v]!.map(([x]) => root + x);
      if (i === 0 || !current) {
        const variant = Math.floor(M.r(0, 3));
        current = padSet(stage, variant, t, 4);
        M.log({
          k: 'padset',
          t,
          stage,
          variant,
          A: 4,
          R: null,
          why: 'start',
          midis: midis(stage, variant),
          color: root + PADS[stage].color,
        });
      } else {
        const newStage = stage !== current.stage;
        const variant = newStage
          ? Math.floor(M.r(0, 3))
          : M.pick([0, 1, 2].filter((v) => v !== current!.variant));
        const A = newStage ? PADS[stage].A : 45,
          R = 45;
        release(current, t, R);
        current = padSet(stage, variant, t, A);
        M.log({
          k: 'padset',
          t,
          stage,
          variant,
          A,
          R,
          why: newStage ? 'stage' : 'revoice',
          midis: midis(stage, variant),
          color: root + PADS[stage].color,
        });
      }
      // Next: a re-voicing in 10–14 min, unless a stage change comes first or within 2 min.
      const macro = t + M.r(600, 850),
        boundary = nextBoundary(t);
      padNext =
        (boundary !== null && macro > boundary - 120 ? boundary : macro) - t;
    },
    () => padNext,
  );
  // Slow colour inside a pad: its upper tones thin out and fill in, the colour tone comes and goes.
  M.seq(
    (t, i) => {
      if (i === 0 || !current) return;
      const d = M.r(20, 30),
        D = PADS[current.stage];
      const ramp = (x: { val: number; g: GainNode }, v: number) => {
        x.g.gain.setValueAtTime(x.val, t);
        x.g.gain.linearRampToValueAtTime(v, t + d);
        x.val = v;
      };
      for (const x of current.tones.slice(2))
        ramp(x, D.level * x.lv * M.r(0.45, 1));
      const on = M.rand() < 0.4;
      ramp(current.color, on ? D.level * 0.35 : 0.0001);
      M.log({ k: 'color', t, on });
    },
    () => M.r(40, 90),
  );
  return { pad: () => current };
}
