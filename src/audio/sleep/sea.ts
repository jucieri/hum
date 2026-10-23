// Sleep v10 sea and environment (DESIGN §8.11 「海浪」「风、远浪、空气声」). Sequence registration
// order is part of the design: keep it identical to dev/sleep-reference/sleep-engine.js.
import type { ModuleCtx } from '../module';
import type { SleepRecordings } from '../types';
import { clamp } from './draw';
import { follower, noiseBed, recordedBed, type Bed } from './beds';
import { OCEAN_COMPRESSOR, RECORDED } from './score';

export const lerp = (a: number, b: number, k: number) =>
  a + (b - a) * clamp(k, 0, 1);
/** Sea level by session age, before the recording's own scale (the pad follows it too). */
export const oceanAt = (a: number) =>
  a < 1200 ? lerp(0.17, 0.14, a / 1200) : lerp(0.14, 0.12, (a - 1200) / 1200);
/** Returns the delayed wave signal w that the pad breathes with. */
export function sleepSea(
  M: ModuleCtx,
  recordings: SleepRecordings | undefined,
): DelayNode {
  const ctx = M.ctx,
    t0 = M.t0,
    a0 = M.age(t0);
  const at = (age: number) => t0 + age - a0;
  const T20 = at(1200),
    T40 = at(2400);
  const P = { noise: M.part('noise'), env: M.part('env') };
  const real = recordings !== undefined;

  // The sea: there from the first second; the pad follows its waves.
  const ocean: Bed = real
    ? recordedBed(M, recordings.sea, {
        seg: [20, 40],
        crossfade: 4,
        highpass: 40,
        freq: 1200,
        q: 0.5,
        wet: 0.08,
        compressor: OCEAN_COMPRESSOR,
        pair: true,
      })
    : noiseBed(M, 'brown', { freq: 320, q: 0.5, wet: 0.05 });
  const oceanLv = (a: number) =>
    oceanAt(a) * (real ? RECORDED.ocean / 0.17 : 1);
  const oceanLp = (a: number) =>
    real ? lerp(1200, 900, a / 2400) : lerp(320, 290, a / 2400);
  let wo = 1;
  ocean.g.gain.setValueAtTime(oceanLv(a0) * P.noise + 0.0001, t0);
  ocean.f.frequency.setValueAtTime(oceanLp(a0), t0);
  M.seq(
    (t, i) => {
      const end = t + 60,
        a = M.age(end);
      if (i > 0) wo = clamp(wo + M.r(-0.05, 0.05), 0.92, 1.08);
      ocean.g.gain.linearRampToValueAtTime(
        oceanLv(a) * wo * P.noise + 0.0001,
        end,
      );
      ocean.f.frequency.linearRampToValueAtTime(oceanLp(a), end);
    },
    () => 60,
  );
  const waveLate = M.pool.track(ctx.createDelay(2));
  waveLate.delayTime.value = 1.5;
  if (real && ocean.tap) follower(M, ocean.tap, waveLate);
  const wave = real ? null : M.pool.source(ctx.createConstantSource());
  if (wave) {
    wave.offset.value = 0;
    const toF = M.pool.track(ctx.createGain());
    toF.gain.value = 70;
    wave.connect(toF);
    toF.connect(ocean.f.frequency);
    const toG = M.pool.track(ctx.createGain());
    toG.gain.value = 0.12;
    wave.connect(toG);
    toG.connect(ocean.d.gain);
    wave.connect(waveLate);
    wave.start(t0);
  }
  // Synthetic surges; with recordings the sequence still runs (silently) so the streams match.
  let waveNext = 1;
  M.seq(
    (t) => {
      const rise = M.r(3.5, 6),
        fall = M.r(5.5, 9),
        hi = M.r(0.45, 1),
        lo = -M.r(0.45, 1);
      if (wave) {
        wave.offset.setTargetAtTime(hi, t, rise / 3);
        wave.offset.setTargetAtTime(lo, t + rise, fall / 3);
      }
      M.log({ k: 'wave', t, rise, fall, hi, lo });
      waveNext = rise + fall;
    },
    () => waveNext,
  );

  // Environment layers, each on its own time scale.
  const ENV = {
    wind: { level: real ? RECORDED.wind : 0.11, A: 80, R: 100 },
    hiss: { level: real ? RECORDED.far : 0.029, A: 20, R: 20 },
    white: { level: real ? RECORDED.air : 0.029, A: 40, R: 0 },
  };
  const layer = (
    name: keyof typeof ENV,
    bed: Bed,
    startT: number,
    endT: number | null,
    R: number,
  ) => {
    const E = ENV[name],
      g = bed.g.gain,
      A = startT <= t0 + 0.01 && a0 > 0 ? 4 : E.A,
      s0 = Math.max(startT, t0);
    g.setValueAtTime(0.0001, s0);
    g.linearRampToValueAtTime(E.level * P.env + 0.0001, s0 + A);
    if (endT !== null) {
      g.setValueAtTime(E.level * P.env + 0.0001, endT);
      g.linearRampToValueAtTime(0.0001, endT + R);
    }
    M.log({
      k: 'layer',
      name,
      t: s0,
      A,
      end: endT,
      R: endT !== null ? R : null,
    });
  };
  if (a0 < 1200) {
    const until = T20 + ENV.wind.R + 1;
    const wind = real
      ? recordedBed(M, recordings.wind, {
          seg: [10, 20],
          crossfade: 3,
          highpass: 120,
          freq: 1200,
          q: 0.5,
          wet: 0.2,
          until,
        })
      : noiseBed(M, 'pink', {
          type: 'bandpass',
          freq: 900,
          q: 0.5,
          wet: 0.2,
          until,
        });
    layer('wind', wind, t0, T20, ENV.wind.R);
    // Gusts: their own rhythm; a real recording has gusts of its own, so these are half as deep.
    let gustNext = 20;
    M.seq(
      (t) => {
        const d = M.r(15, 40),
          gv = M.r(0.55, 1.45);
        wind.d.gain.setTargetAtTime(real ? 1 + (gv - 1) * 0.5 : gv, t, d / 3);
        wind.f.frequency.setTargetAtTime(M.r(600, 1600), t, d / 3);
        M.log({ k: 'gust', t, d });
        gustNext = d;
      },
      () => gustNext,
    );
  }
  if (a0 < 2400) {
    const until = T40 + ENV.hiss.R + 1;
    const hiss = real
      ? recordedBed(M, recordings.sea, {
          seg: [20, 40],
          crossfade: 4,
          highpass: 40,
          freq: 450,
          q: 0.5,
          wet: 0.1,
          until,
        })
      : noiseBed(M, 'pink', { freq: 1000, q: 0.6, wet: 0.06, until });
    layer('hiss', hiss, t0, T40, ENV.hiss.R);
  }
  const from = Math.max(T40, t0);
  const white = real
    ? recordedBed(M, recordings.wind, {
        seg: [10, 20],
        crossfade: 3,
        highpass: 150,
        freq: 1000,
        q: 0.5,
        wet: 0.08,
        from,
      })
    : noiseBed(M, 'white', { freq: 1000, q: 0.5, wet: 0.05, from });
  layer('white', white, from, null, 0);
  return waveLate;
}
