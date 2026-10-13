import { capLists, migrate } from './store';
import { record } from './store-validate';
import type { Store } from './store-types';
export function importData(store: Store, json: string): Store | null {
  let value: unknown;
  try {
    value = JSON.parse(json) as unknown;
  } catch {
    return null;
  }
  const raw = record(value);
  if (raw.v !== 1 || !raw.fav || !raw.stats) return null;
  const incoming = migrate(raw),
    result = migrate(store);
  const keys = new Set(
    result.fav.songs.map((song) => `${song.id}:${song.seed}`),
  );
  for (const song of incoming.fav.songs)
    if (!keys.has(`${song.id}:${song.seed}`)) {
      result.fav.songs.push(song);
      keys.add(`${song.id}:${song.seed}`);
    }
  result.fav.wisdom = [
    ...new Set([...result.fav.wisdom, ...incoming.fav.wisdom]),
  ];
  // QUESTION(Q12): Reimporting a backup must not double-count listening time.
  for (const [day, counts] of Object.entries(incoming.stats)) {
    const existing = (result.stats[day] ??= {});
    for (const id of Object.keys(counts) as (keyof typeof counts)[])
      existing[id] = Math.max(existing[id] ?? 0, counts[id] ?? 0);
  }
  capLists(result);
  return result;
}
