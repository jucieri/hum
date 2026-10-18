// Ported from dev/sleep-reference/metrics.js without changing its calculations.
import { fft } from './metric-fft';
import { kw } from './metric-weighting';
import { spectrum } from './metric-spectrum';
export function analyse(buf: AudioBuffer, notes: number) {
  const sr = buf.sampleRate,
    L = buf.getChannelData(0),
    R = buf.getChannelData(1),
    n = L.length;
  let peak = 0,
    nan = 0,
    sum = 0;
  for (let i = 0; i < n; i++) {
    const a = L[i]!,
      b = R[i]!;
    if (!Number.isFinite(a) || !Number.isFinite(b)) {
      nan++;
      continue;
    }
    peak = Math.max(peak, Math.abs(a), Math.abs(b));
    sum += a * a + b * b;
  }
  const rms = Math.sqrt(sum / (2 * n));
  /* Loudness: K-weighted mean square per 1 s, integrated over the whole render (skip first 8 s fade-in). */
  const kL = kw(L, sr),
    kR = kw(R, sr),
    sec = Math.floor(n / sr),
    st: number[] = [];
  for (let s = 0; s < sec; s++) {
    let m = 0;
    for (let i = s * sr; i < (s + 1) * sr; i++)
      m += kL[i]! * kL[i]! + kR[i]! * kR[i]!;
    st.push(-0.691 + 10 * Math.log10(m / sr + 1e-12));
  }
  const body = st.slice(8);
  const integ =
    -0.691 +
    10 *
      Math.log10(
        body.reduce((a, v) => a + Math.pow(10, (v + 0.691) / 10), 0) /
          body.length,
      );
  let maxJump = 0,
    jumpAt = 0;
  for (let i = 9; i < st.length; i++) {
    const j = Math.abs(st[i]! - st[i - 1]!);
    if (j > maxJump) {
      maxJump = j;
      jumpAt = i;
    }
  }
  /* 3 s short-term loudness range (p10–p95), as in EBU LRA but without gating. */
  const st3: number[] = [];
  for (let i = 10; i + 3 <= st.length; i++)
    st3.push(
      10 *
        Math.log10(
          (Math.pow(10, st[i]! / 10) +
            Math.pow(10, st[i + 1]! / 10) +
            Math.pow(10, st[i + 2]! / 10)) /
            3,
        ),
    );
  const sorted = [...st3].sort((a, b) => a - b),
    q = (p: number) => sorted[Math.floor(p * (sorted.length - 1))]!;
  /* Fast swells: 100 ms K-weighted envelope minus its 30 s moving average; energy of 2–14 s periods (0.07–0.5 Hz)
       and the most prominent periodicity between 2 and 8 s (the shipped pad beats at ~4.5 s). */
  const hop = sr / 10,
    env: number[] = [];
  for (let i = 8 * sr; i + hop <= n; i += hop) {
    let m = 0;
    for (let j = i; j < i + hop; j++) m += kL[j]! * kL[j]! + kR[j]! * kR[j]!;
    env.push(10 * Math.log10(m / hop + 1e-12));
  }
  const half = 150,
    res: number[] = [];
  for (let i = half; i < env.length - half; i++) {
    let a = 0;
    for (let j = i - half; j < i + half; j++) a += env[j]!;
    res.push(env[i]! - a / (2 * half));
  }
  let swellDb = 0,
    period = 0,
    periodR = 0,
    periodProm = 0;
  if (res.length > 200) {
    const mu = res.reduce((x, v) => x + v, 0) / res.length;
    let P = 1;
    while (P < res.length) P <<= 1;
    const re = new Float64Array(P),
      im = new Float64Array(P);
    res.forEach((v, i) => {
      re[i]! = v - mu;
    });
    fft(re, im);
    let pw = 0;
    for (let k = 1; k < P / 2; k++) {
      const f = (k * 10) / P;
      if (f >= 0.07 && f <= 0.5) pw += 2 * (re[k]! * re[k]! + im[k]! * im[k]!);
    }
    swellDb = Math.sqrt(pw) / res.length;
    /* Periodicity = a real autocorrelation peak between 2 and 8 s, not just slow drift:
           the lag must be a local maximum, and its prominence is measured against the lowest value between lag/2 and lag
           (a periodic dropout every P seconds gives a trough near P/2 and a peak at P). */
    const c0 = res.reduce((x, v) => x + (v - mu) * (v - mu), 0),
      r: number[] = [];
    for (let lag = 0; lag <= 81; lag++) {
      let c = 0;
      for (let i = 0; i + lag < res.length; i++)
        c += (res[i]! - mu) * (res[i + lag]! - mu);
      r.push(c / c0);
    }
    for (let lag = 20; lag <= 80; lag++) {
      if (!(r[lag]! >= r[lag - 1]! && r[lag]! >= r[lag + 1]!)) continue;
      let dip = Infinity;
      for (let l = Math.ceil(lag / 2); l <= lag; l++)
        dip = Math.min(dip, r[l]!);
      const prom = r[lag]! - dip;
      if (prom > periodProm) {
        periodProm = prom;
        periodR = r[lag]!;
        period = lag / 10;
      }
    }
  }
  return {
    seconds: +(n / sr).toFixed(1),
    peak: +peak.toFixed(4),
    rms: +rms.toFixed(4),
    nan,
    lufs: +integ.toFixed(2),
    maxJump1s: +maxJump.toFixed(2),
    jumpAt,
    lra: +(q(0.95) - q(0.1)).toFixed(2),
    ...spectrum(L, R, sr),
    notesPerMin: +((notes / (n / sr)) * 60).toFixed(1),
    swell2to14sDb: +swellDb.toFixed(2),
    periodS: period,
    periodR: +periodR.toFixed(2),
    periodProm: +periodProm.toFixed(2),
  };
}
