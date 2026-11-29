import { MODS } from '../content/modules';
import type { ModuleId, Layer } from '../content/types';
import { seedPrefs } from '../audio/bias';
import {
  record,
  isModuleId,
  readPreferences,
  readMix,
  readSongs,
  readWisdom,
  readStats,
  readFeedback,
  unitMix,
} from './store-validate';
import type { Store, StoragePort } from './store-types';
export type { Store, StoragePort } from './store-types';
export const STORAGE_KEY = 'hum:v1';

export function defaults(): Store {
  return {
    v: 1,
    prefs: {
      onboarded: false,
      goals: [],
      vol: 0.8,
      motion: 'system',
      defTimer: 0,
      timerEnd: 'fade',
      quality: 'standard',
      haptics: true,
      templeDistance: 'farther',
      templeService: 'often',
    },
    last: 'focus',
    mix: {},
    fav: { songs: [], wisdom: [] },
    stats: {},
    feedback: [],
    seedPrefs: {},
  };
}
export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function migrate(raw: unknown): Store {
  const s = record(raw),
    d = defaults();
  // QUESTION(Q7): Unknown schemas reset; no undocumented v0 mapping is invented.
  if (s.v !== 1) return d;
  const fav = record(s.fav);
  const out: Store = {
    ...d,
    prefs: readPreferences(s.prefs, d.prefs),
    last: isModuleId(s.last) ? s.last : d.last,
    mix: readMix(s.mix),
    fav: { songs: readSongs(fav.songs), wisdom: readWisdom(fav.wisdom) },
    stats: readStats(s.stats),
    feedback: readFeedback(s.feedback),
  };
  capLists(out);
  return out;
}
export function load(storage: StoragePort, now = new Date()): Store {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    const result = raw ? migrate(JSON.parse(raw) as unknown) : defaults();
    pruneStats(result, 400, now);
    return result;
  } catch {
    return defaults();
  }
}
export function save(storage: StoragePort, store: Store): boolean {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}
export function mixOf(store: Store, id: ModuleId): Record<Layer, number> {
  return { ...unitMix(), ...store.mix[id] };
}
export function minutesOn(store: Store, key: string): number {
  return (
    Object.values(store.stats[key] ?? {}).reduce(
      (sum, value) => sum + value,
      0,
    ) / 60
  );
}
export function streak(store: Store, now = new Date()): number {
  const day = new Date(now);
  day.setHours(12, 0, 0, 0);
  let count = 0;
  while (minutesOn(store, dayKey(day)) >= 1) {
    count++;
    day.setDate(day.getDate() - 1);
  }
  return count;
}
export function pruneStats(
  store: Store,
  keepDays = 400,
  now = new Date(),
): void {
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - Math.max(0, keepDays) + 1);
  const first = dayKey(cutoff),
    last = dayKey(now);
  for (const key of Object.keys(store.stats))
    if (key < first || key > last) delete store.stats[key];
}
export function capLists(store: Store): void {
  store.fav.songs = store.fav.songs.slice(-500);
  store.feedback = store.feedback.slice(-200);
  store.fav.wisdom = readWisdom(store.fav.wisdom);
  // The cache is derived so imported data cannot contradict feedback.
  store.seedPrefs = {};
  for (const module of MODS) {
    const prefs = seedPrefs(store.feedback, module.id);
    if (prefs.liked.length || prefs.avoided.length)
      store.seedPrefs[module.id] = prefs;
  }
}
