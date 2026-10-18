import { expect, test } from 'vitest';
import { waveCorrelation } from '../e2e/helpers/wave-correlation';
import { rng } from '../../src/audio/rng';

test('FFT waveform correlation matches direct Pearson at every lag', () => {
  const random = rng(427);
  const rate = 16;
  const data = Float32Array.from({ length: rate * 110 }, () => random() - 0.5);
  let maximum = 0;
  for (let lag = rate; lag <= rate * 30; lag++) {
    const a = data.slice(0, -lag),
      b = data.slice(lag);
    const meanA = a.reduce((sum, value) => sum + value, 0) / a.length;
    const meanB = b.reduce((sum, value) => sum + value, 0) / b.length;
    let covariance = 0,
      powerA = 0,
      powerB = 0;
    a.forEach((value, i) => {
      const x = value - meanA,
        y = b[i]! - meanB;
      covariance += x * y;
      powerA += x * x;
      powerB += y * y;
    });
    maximum = Math.max(
      maximum,
      Math.abs(covariance / Math.sqrt(powerA * powerB)),
    );
  }
  expect(waveCorrelation(data, rate).maximum).toBeCloseTo(maximum, 10);
});

test('correlation catches an unchanged six-second noise loop', () => {
  const random = rng(427),
    rate = 16;
  const loop = Float32Array.from({ length: rate * 6 }, () => random() - 0.5);
  const data = Float32Array.from(
    { length: rate * 110 },
    (_, i) => loop[i % loop.length]!,
  );
  expect(waveCorrelation(data, rate).maximum).toBeCloseTo(1, 10);
});
