import { MODS } from '../content/modules';
import { WISDOM } from '../content/wisdom';
import { clamp } from '../audio/theory';
import type { Feedback, Layer, ModuleId } from '../content/types';
import type { Song, Store } from './store-types';

export function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
export const isModuleId = (value: unknown): value is ModuleId =>
  MODS.some((module) => module.id === value);
const finite = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const validSeed = (value: unknown): value is number =>
  finite(value) && Number.isInteger(value) && value >= 1 && value <= 9999;
export const layers: readonly Layer[] = ['amb', 'harm', 'mel', 'bass'];
export const unitMix = (): Record<Layer, number> => ({
  amb: 1,
  harm: 1,
  mel: 1,
  bass: 1,
});

export function readPreferences(
  raw: unknown,
  fallback: Store['prefs'],
): Store['prefs'] {
  const p = record(raw);
  return {
    onboarded:
      typeof p.onboarded === 'boolean' ? p.onboarded : fallback.onboarded,
    goals: Array.isArray(p.goals)
      ? [...new Set(p.goals.filter(isModuleId))]
      : [],
    vol: finite(p.vol) ? clamp(p.vol, 0, 1) : fallback.vol,
    motion: p.motion === 'on' || p.motion === 'off' ? p.motion : 'system',
    defTimer:
      p.defTimer === 15 || p.defTimer === 30 || p.defTimer === 60
        ? p.defTimer
        : 0,
    timerEnd: p.timerEnd === 'wake' ? 'wake' : 'fade',
    quality: p.quality === 'lite' ? 'lite' : 'standard',
    haptics: typeof p.haptics === 'boolean' ? p.haptics : true,
    templeDistance:
      p.templeDistance === 'yard' || p.templeDistance === 'far'
        ? p.templeDistance
        : 'farther',
    templeService:
      p.templeService === 'once' || p.templeService === 'off'
        ? p.templeService
        : 'often',
  };
}
export function readMix(raw: unknown): Store['mix'] {
  const out: Store['mix'] = {};
  for (const [id, value] of Object.entries(record(raw))) {
    if (!isModuleId(id)) continue;
    // QUESTION(Q13): Missing layers retain automatic feedback adjustment.
    const mix: Partial<Record<Layer, number>> = {},
      input = record(value);
    for (const layer of layers) {
      const level = input[layer];
      if (finite(level)) mix[layer] = clamp(level, 0, 1.5);
    }
    out[id] = mix;
  }
  return out;
}
export function readSongs(raw: unknown): Song[] {
  if (!Array.isArray(raw)) return [];
  const out: Song[] = [];
  for (const value of raw) {
    const s = record(value);
    if (
      !isModuleId(s.id) ||
      !validSeed(s.seed) ||
      typeof s.key !== 'string' ||
      !finite(s.bpm) ||
      s.bpm <= 0 ||
      !finite(s.at)
    )
      continue;
    if (!out.some((song) => song.id === s.id && song.seed === s.seed)) {
      out.push({ id: s.id, seed: s.seed, key: s.key, bpm: s.bpm, at: s.at });
    }
  }
  return out.slice(-500);
}
export function readWisdom(raw: unknown): number[] {
  return Array.isArray(raw)
    ? [
        ...new Set(
          raw.filter(
            (n): n is number =>
              finite(n) && Number.isInteger(n) && n >= 0 && n < WISDOM.length,
          ),
        ),
      ]
    : [];
}
export function readFeedback(raw: unknown): Feedback[] {
  if (!Array.isArray(raw)) return [];
  const out: Feedback[] = [];
  for (const value of raw) {
    const f = record(value);
    if (
      !isModuleId(f.id) ||
      (f.seed !== null && !validSeed(f.seed)) ||
      !['like', 'meh', 'dislike'].includes(String(f.kind)) ||
      !finite(f.at)
    )
      continue;
    const kind = f.kind as Feedback['kind'];
    out.push({
      id: f.id,
      seed: f.seed,
      kind,
      at: f.at,
      reasons: Array.isArray(f.reasons)
        ? f.reasons.filter((s): s is string => typeof s === 'string')
        : [],
    });
  }
  return out.slice(-200);
}
export function validDay(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const date = new Date(`${key}T12:00:00`);
  return (
    Number.isFinite(date.getTime()) &&
    date.getFullYear() === Number(key.slice(0, 4)) &&
    date.getMonth() + 1 === Number(key.slice(5, 7)) &&
    date.getDate() === Number(key.slice(8, 10))
  );
}
export function readStats(raw: unknown): Store['stats'] {
  const out: Store['stats'] = {};
  for (const [day, value] of Object.entries(record(raw))) {
    if (!validDay(day)) continue;
    const bucket: Partial<Record<ModuleId, number>> = {};
    for (const [id, seconds] of Object.entries(record(value))) {
      if (isModuleId(id) && finite(seconds) && seconds >= 0)
        bucket[id] = seconds;
    }
    out[day] = bucket;
  }
  return out;
}
