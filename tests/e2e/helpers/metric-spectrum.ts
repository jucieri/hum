// Ported from dev/sleep-reference/metrics.js without changing its calculations.
import { fft } from './metric-fft';
export function spectrum(L: Float32Array, R: Float32Array, sr: number) {
  const n = L.length;
  /* Spectral shape per 5 s window: chroma (80–1000 Hz) and 24 log bands (40 Hz–10 kHz). */
  const N = 8192,
    win = new Float32Array(N);
  for (let i = 0; i < N; i++)
    win[i]! = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
  const W = 5 * sr,
    windows = Math.floor(n / W),
    chroma: number[][] = [],
    bands: number[][] = [];
  const edges = Array.from(
    { length: 25 },
    (_, k) => 40 * Math.pow(10000 / 40, k / 24),
  );
  for (let w = 1; w < windows; w++) {
    // skip first window (fade-in)
    const ch = new Float64Array(12),
      bd = new Float64Array(24);
    for (let f = 0; f < 6; f++) {
      const start = w * W + Math.floor((f * (W - N)) / 5),
        re = new Float64Array(N),
        im = new Float64Array(N);
      for (let i = 0; i < N; i++)
        re[i]! = (L[start + i]! + R[start + i]!) * 0.5 * win[i]!;
      fft(re, im);
      for (let k = 1; k < N / 2; k++) {
        const fr = (k * sr) / N,
          mag = Math.hypot(re[k]!, im[k]!);
        if (fr >= 80 && fr <= 1000) {
          const pc = ((Math.round(12 * Math.log2(fr / 440)) % 12) + 12) % 12;
          ch[pc]! += mag * mag;
        }
        for (let b = 0; b < 24; b++)
          if (fr >= edges[b]! && fr < edges[b + 1]!) {
            bd[b]! += mag * mag;
            break;
          }
      }
    }
    const cn = Math.hypot(...ch) || 1;
    chroma.push(Array.from(ch, (v) => v / cn));
    bands.push(Array.from(bd, (v) => 10 * Math.log10(v + 1e-12)));
  }
  const cos = (a: number[], b: number[]) =>
    a.reduce((s, v, i) => s + v * b[i]!, 0);
  const lag = 6; // 30 s
  const sim30: number[] = [],
    spec30: number[] = [];
  for (let i = 0; i + lag < chroma.length; i++) {
    sim30.push(cos(chroma[i]!, chroma[i + lag]!));
    spec30.push(
      bands[i]!.reduce((s, v, k) => s + Math.abs(v - bands[i + lag]![k]!), 0) /
        24,
    );
  }
  const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
  /* How many distinct chroma "states" occur: windows whose chroma differs (cos < 0.9) from all earlier states. */
  const states: number[][] = [];
  for (const c of chroma)
    if (!states.some((s) => cos(s, c) > 0.9)) states.push(c);
  return {
    chromaSim30: +mean(sim30).toFixed(3),
    spectralChange30dB: +mean(spec30).toFixed(2),
    chromaStates: states.length,
  };
}
