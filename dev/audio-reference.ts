import prototype from '../prototype/hum.html?raw';
import { rng } from '../src/audio/rng';
import { clamp, mtof, KEYS, SCALES, deg } from '../src/audio/theory';
import { phaseById } from '../src/audio/phase';
import type { ModuleId } from '../src/content/types';

interface ReferenceEngine {
  start(id: ModuleId, seed: number): boolean;
  pause(fade?: number): void;
  ctx: AudioContext | null;
  cur: { stop(seconds: number): void } | null;
}
export function createReference(): ReferenceEngine {
  // Execute the audio section from the immutable file with fixed test settings.
  const from = prototype.indexOf('function noiseBuf(');
  const to = prototype.indexOf('/* ===', prototype.indexOf('const RECIPES ='));
  if (from < 0 || to < from) throw new Error('Reference section not found');
  const create = new Function(
    'ST',
    'rng',
    'clamp',
    'mtof',
    'KEYS',
    'SC',
    'deg',
    'phaseOf',
    'LAYERS',
    'mixOf',
    'update',
    'toast',
    `${prototype.slice(from, to)}; return E;`,
  );
  return create(
    { prefs: { vol: 0.8, quality: 'standard' } },
    rng,
    clamp,
    mtof,
    KEYS,
    SCALES,
    deg,
    () => phaseById('afternoon'),
    [['amb'], ['harm'], ['mel'], ['bass']],
    () => ({ amb: 1, harm: 1, mel: 1, bass: 1 }),
    () => undefined,
    () => undefined,
  ) as ReferenceEngine;
}
