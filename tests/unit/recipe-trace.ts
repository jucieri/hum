import type { ModuleCtx } from '../../src/audio/module';
import type { Bias } from '../../src/audio/bias';
import type { Phase } from '../../src/audio/phase';
import { defaultBias } from '../../src/audio/bias';
import { phaseById } from '../../src/audio/phase';
import { rng, pick } from '../../src/audio/rng';
import type { ModuleId } from '../../src/content/types';

export type Recipe = (module: ModuleCtx, phase: Phase, bias: Bias) => void;
type Options = Record<string, unknown>;
export function traceRecipe(recipe: Recipe, id: ModuleId, seed: number) {
  const rand = rng(seed);
  const calls: { voice: string; args: unknown[]; options: Options }[] = [];
  const sequences: {
    next: number;
    index: number;
    step: (t: number, i: number) => void;
    duration: (i: number) => number;
  }[] = [];
  function capture(
    voice: string,
    args: unknown[],
    options: Options,
    layer: string,
  ) {
    calls.push({ voice, args, options: { layer, ...options } });
  }
  function schedule(sequence: (typeof sequences)[number], horizon: number) {
    while (sequence.next < horizon) {
      sequence.step(sequence.next, sequence.index++);
      sequence.next += Math.max(0.04, sequence.duration(sequence.index));
    }
  }
  const M = {
    id,
    seed,
    ctx: { currentTime: 0 },
    bpm: 0,
    key: '',
    rand,
    r: (a: number, b: number) => a + (b - a) * rand(),
    pick: <T>(items: readonly T[]) => pick(rand, items),
    quality: () => 'standard',
    noise: (kind: string, options: Options = {}) => {
      capture('noise', [kind], options, 'amb');
      return {
        g: {
          gain: {
            setValueAtTime: () => undefined,
            linearRampToValueAtTime: () => undefined,
          },
        },
      };
    },
    drone: (pitch: number, options: Options = {}) =>
      capture('drone', [pitch], options, 'harm'),
    pad: (
      pitches: number[],
      at: number,
      duration: number,
      options: Options = {},
    ) => capture('pad', [pitches, at, duration], options, 'harm'),
    pluck: (pitch: number, at: number, options: Options = {}) => {
      capture('pluck', [pitch, at], options, 'mel');
      if (options.pan === undefined) rand();
      if (options.ripple !== false && options.ry === undefined) rand();
    },
    boing: (pitch: number, at: number, options: Options = {}) => {
      capture('boing', [pitch, at], options, 'bass');
      rand();
    },
    seq: (
      step: (t: number, i: number) => void,
      duration: (i: number) => number,
    ) => {
      const sequence = { next: 0.15, index: 0, step, duration };
      sequences.push(sequence);
      schedule(sequence, 1.2);
    },
  };
  // A narrow voice recorder substitutes for the audio graph in recipe tests.
  recipe(M as unknown as ModuleCtx, phaseById('afternoon'), defaultBias());
  for (let tick = 0.12; tick <= 120; tick += 0.12)
    for (const sequence of sequences) schedule(sequence, tick + 1.2);
  return { calls, bpm: M.bpm, key: M.key };
}
