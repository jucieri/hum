// The foreground conductor (DESIGN §8.11 「前景：三种声音轮流」).
// Pure: every random number comes from `d`, in the same order as the reference recipe.
import type { Draw } from './draw';
import { FG, type ForegroundType, type Stage } from './score';

export interface ForegroundItem {
  type: ForegroundType;
  t: number;
  rel: number;
  end: number;
  stage: Stage;
}
export interface Conductor {
  lastType: ForegroundType | null;
  lastType2: ForegroundType | null;
  lastFlavour: number;
  items: ForegroundItem[];
}
export const conductor = (): Conductor => ({
  lastType: null,
  lastType2: null,
  lastFlavour: -1e9,
  items: [],
});
/** The same kind can come twice running, but rarely (a quarter of its weight) and never three times. */
export function pickType(
  d: Draw,
  c: Conductor,
  t: number,
  stage: Stage,
): ForegroundType {
  const E = FG[stage],
    w = { ...E.w };
  if (c.lastType) w[c.lastType] *= c.lastType === c.lastType2 ? 0 : 0.25;
  if (t - c.lastFlavour < E.flavourEvery) w.flavour = 0;
  let r = d.rand() * (w.line + w.voice + w.flavour);
  for (const k of ['line', 'voice', 'flavour'] as const)
    if ((r -= w[k]) < 0) return k;
  return 'line';
}
/**
 * Records the item that just started and returns when the next one starts: inside this one's
 * fade (a hand-over), or after a stretch of base only. Never while the one before this is
 * still sounding, so at most two sound at once. `density` divides the base-only stretch.
 */
export function advance(
  d: Draw,
  c: Conductor,
  item: ForegroundItem,
  density = 1,
): { next: number; over: boolean } {
  const E = FG[item.stage];
  if (item.type === 'flavour') c.lastFlavour = item.t;
  c.lastType2 = c.lastType;
  c.lastType = item.type;
  c.items.push(item);
  const over = d.rand() < E.over;
  let next = over
    ? item.rel + d.r(0, 0.6) * (item.end - item.rel)
    : item.end + d.r(E.gap[0], E.gap[1]) / density;
  const before = c.items[c.items.length - 2];
  if (before) next = Math.max(next, before.end);
  return { next, over };
}
