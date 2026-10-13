import { deriveBias } from '../audio/bias';
import { clamp } from '../audio/theory';
import type { ModuleId, Layer } from '../content/types';
import { layers } from './store-validate';
import type { Store } from './store-types';
export function effectiveMix(
  store: Store,
  id: ModuleId,
  now: number,
  waking = false,
): Record<Layer, number> {
  const bias = deriveBias(store.feedback, id, now);
  const result = Object.fromEntries(
    layers.map((layer) => [
      layer,
      store.mix[id]?.[layer] ?? clamp(1 + (bias.mix[layer] ?? 0), 0, 1.5),
    ]),
  ) as Record<Layer, number>;
  if (waking) result.mel = Math.min(1.5, result.mel * 1.2);
  return result;
}
