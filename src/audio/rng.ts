export type Random = () => number;

export function rng(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ordered scheduling (DESIGN §8.4): the random stream of sequence `k` (as dev/sleep-reference). */
export function sequenceStream(seed: number, k: number): Random {
  return rng(
    (Math.imul(seed ^ 0x5bd1e995, 0x9e3779b1) +
      Math.imul(k + 1, 0x85ebca6b)) >>>
      0,
  );
}

export function pick<T>(rand: Random, values: readonly T[]): T {
  const value = values[Math.floor(rand() * values.length)];
  if (value === undefined)
    throw new RangeError('Cannot select from an empty list');
  return value;
}

// Selection entropy belongs to the caller; recipe streams remain independent.
export function newSeed(
  avoid: readonly number[] = [],
  random: Random = Math.random,
): number {
  const blocked = new Set(avoid);
  const choices = Array.from({ length: 9999 }, (_, i) => i + 1).filter(
    (seed) => !blocked.has(seed),
  );
  // QUESTION(Q7): Fail explicitly rather than silently reuse an avoided seed.
  if (choices.length === 0) throw new RangeError('All seeds are avoided');
  return pick(random, choices);
}

export function preferredSeed(
  { liked, avoided }: { liked: readonly number[]; avoided: readonly number[] },
  random: Random = Math.random,
): number {
  const blocked = new Set(avoided);
  const preferred = liked.filter((seed) => !blocked.has(seed));
  if (preferred.length > 0 && random() < 0.3) {
    const center = pick(random, preferred);
    const candidate = Math.max(
      1,
      Math.min(9999, center + Math.floor(random() * 101) - 50),
    );
    if (!blocked.has(candidate)) return candidate;
  }
  // QUESTION(Q7): A blocked preferred candidate falls back to an allowed seed.
  return newSeed(avoided, random);
}
