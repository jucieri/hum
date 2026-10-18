// Ported from dev/sleep-reference/metrics.js without changing its calculations.
function biquad(
  x: Float32Array,
  type: string,
  f0: number,
  sr: number,
  q: number,
  gainDb = 0,
) {
  const A = Math.pow(10, gainDb / 40),
    w = (2 * Math.PI * f0) / sr,
    c = Math.cos(w),
    s = Math.sin(w),
    al = s / (2 * q);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'hp') {
    b0 = (1 + c) / 2;
    b1 = -(1 + c);
    b2 = (1 + c) / 2;
    a0 = 1 + al;
    a1 = -2 * c;
    a2 = 1 - al;
  } else {
    const sq = 2 * Math.sqrt(A) * al;
    b0 = A * (A + 1 + (A - 1) * c + sq);
    b1 = -2 * A * (A - 1 + (A + 1) * c);
    b2 = A * (A + 1 + (A - 1) * c - sq);
    a0 = A + 1 - (A - 1) * c + sq;
    a1 = 2 * (A - 1 - (A + 1) * c);
    a2 = A + 1 - (A - 1) * c - sq;
  }
  const y = new Float32Array(x.length);
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = (b0 * x[i]! + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x[i]!;
    y2 = y1;
    y1 = v;
    y[i]! = v;
  }
  return y;
}
export const kw = (x: Float32Array, sr: number) =>
  biquad(biquad(x, 'hs', 1500, sr, 0.707, 4), 'hp', 38, sr, 0.5);
