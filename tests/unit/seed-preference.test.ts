import { describe, expect, it } from 'vitest';
import { preferredSeed, rng } from '../../src/audio/rng';

const stream =
  (...values: number[]) =>
  () =>
    values.shift() ?? 0;
describe('seed preferences', () => {
  it('uses a liked neighborhood below the 30 percent threshold', () => {
    expect(
      preferredSeed({ liked: [427], avoided: [] }, stream(0.299, 0, 0)),
    ).toBe(377);
    expect(
      preferredSeed({ liked: [427], avoided: [] }, stream(0.299, 0, 0.999)),
    ).toBe(477);
    expect(preferredSeed({ liked: [427], avoided: [] }, stream(0.3, 0))).toBe(
      1,
    );
  });
  it('clamps neighborhoods at both boundaries', () => {
    expect(preferredSeed({ liked: [1], avoided: [] }, stream(0, 0, 0))).toBe(1);
    expect(
      preferredSeed({ liked: [9999], avoided: [] }, stream(0, 0, 0.999)),
    ).toBe(9999);
  });
  it('never emits an avoided value, including collisions and conflicting likes', () => {
    expect(
      preferredSeed({ liked: [427], avoided: [377] }, stream(0, 0, 0, 0)),
    ).toBe(1);
    expect(preferredSeed({ liked: [427], avoided: [427] }, stream(0))).toBe(1);
    const random = rng(427);
    const avoided = Array.from({ length: 101 }, (_, i) => i + 377);
    for (let i = 0; i < 1000; i++)
      expect(avoided).not.toContain(
        preferredSeed({ liked: [427, 428], avoided }, random),
      );
  });
});
