export const KEYS = [
  'C',
  'C♯',
  'D',
  'E♭',
  'E',
  'F',
  'F♯',
  'G',
  'A♭',
  'A',
  'B♭',
  'B',
] as const;
export const SCALES = { maj: [0, 2, 4, 7, 9], min: [0, 3, 5, 7, 10] } as const;
export const mtof = (midi: number): number =>
  440 * Math.pow(2, (midi - 69) / 12);
export const clamp = (value: number, low: number, high: number): number =>
  Math.max(low, Math.min(high, value));
export function deg(scale: readonly number[], index: number): number {
  const value = scale[((index % scale.length) + scale.length) % scale.length];
  if (value === undefined || !Number.isInteger(index))
    throw new RangeError('Invalid scale degree');
  return value + 12 * Math.floor(index / scale.length);
}
