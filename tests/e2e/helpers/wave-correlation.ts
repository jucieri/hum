import { fft } from './metric-fft';

// Linear (zero-padded) autocorrelation at every sample lag, with overlap-specific
// Pearson normalization. No downsampling or coarse lag grid is used.
// QUESTION(Q16): Keep per-channel overlap normalization until the design fixes its measurement convention.
export function waveCorrelation(data: Float32Array, sampleRate: number) {
  let size = 1;
  while (size < data.length * 2) size *= 2;
  const real = new Float64Array(size),
    imaginary = new Float64Array(size);
  real.set(data);
  fft(real, imaginary);
  for (let i = 0; i < size; i++) {
    real[i] = real[i]! ** 2 + imaginary[i]! ** 2;
    imaginary[i] = 0;
  }
  fft(real, imaginary);
  let sumA = 0,
    squareA = 0;
  for (const value of data) {
    sumA += value;
    squareA += value * value;
  }
  let sumB = sumA,
    squareB = squareA,
    maximum = 0,
    at = 0;
  for (let lag = 1; lag <= sampleRate * 30; lag++) {
    const end = data[data.length - lag]!,
      start = data[lag - 1]!;
    sumA -= end;
    squareA -= end * end;
    sumB -= start;
    squareB -= start * start;
    if (lag < sampleRate) continue;
    const count = data.length - lag;
    const covariance = real[lag]! / size - (sumA * sumB) / count;
    const denominator = Math.sqrt(
      (squareA - (sumA * sumA) / count) * (squareB - (sumB * sumB) / count),
    );
    const correlation = Math.abs(covariance / denominator);
    if (correlation > maximum) {
      maximum = correlation;
      at = lag / sampleRate;
    }
  }
  return { maximum, at };
}
