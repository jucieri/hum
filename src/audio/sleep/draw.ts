// The random source sleep's planners draw from. In the recipe it is the module (ordered
// scheduling gives every sequence its own stream); tests pass a seeded generator.
import { pick, type Random } from '../rng';

export interface Draw {
  rand: Random;
  r: (low: number, high: number) => number;
  pick: <T>(items: readonly T[]) => T;
}
export function drawFrom(rand: Random): Draw {
  return {
    rand,
    r: (low, high) => low + (high - low) * rand(),
    pick: (items) => pick(rand, items),
  };
}
export const clamp = (value: number, low: number, high: number): number =>
  Math.max(low, Math.min(high, value));
