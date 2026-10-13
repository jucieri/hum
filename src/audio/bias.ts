import type { Feedback, Layer, ModuleId } from '../content/types';
import { clamp } from './theory';

export interface Bias {
  density: number;
  tempo: number;
  bright: number;
  mix: Partial<Record<Layer, number>>;
}
export const defaultBias = (): Bias => ({
  density: 1,
  tempo: 1,
  bright: 1,
  mix: {},
});
export function deriveBias(
  feedback: readonly Feedback[],
  id: ModuleId,
  now: number,
): Bias {
  const bias = defaultBias();
  const recent = feedback
    .filter((entry) => entry.id === id && entry.at <= now)
    .slice()
    .sort((a, b) => b.at - a.at)
    .slice(0, 10);
  for (const entry of recent) {
    const weight = 0.5 ** ((now - entry.at) / 86400000 / 7);
    for (const reason of new Set(entry.reasons)) {
      if (reason === 'loud') {
        bias.mix.amb = (bias.mix.amb ?? 0) - 0.15 * weight;
        bias.mix.mel = (bias.mix.mel ?? 0) - 0.1 * weight;
      }
      if (reason === 'plain') bias.density += 0.15 * weight;
      if (reason === 'busy') bias.density -= 0.2 * weight;
      if (reason === 'fast') bias.tempo -= 0.06 * weight;
      if (reason === 'dark') bias.bright += 0.15 * weight;
    }
    if (entry.kind === 'dislike') bias.density -= 0.1 * weight;
  }
  bias.density = clamp(bias.density, 0.6, 1.4);
  bias.tempo = clamp(bias.tempo, 0.9, 1.06);
  bias.bright = clamp(bias.bright, 0.8, 1.3);
  for (const layer of ['amb', 'harm', 'mel', 'bass'] as const) {
    if (bias.mix[layer] !== undefined)
      bias.mix[layer] = clamp(bias.mix[layer], -0.3, 0.3);
  }
  return bias;
}
export function seedPrefs(
  feedback: readonly Feedback[],
  id: ModuleId,
): { liked: number[]; avoided: number[] } {
  const liked = new Set<number>(),
    avoided = new Set<number>();
  for (const entry of feedback) {
    if (
      entry.id !== id ||
      entry.seed === null ||
      !Number.isInteger(entry.seed) ||
      entry.seed < 1 ||
      entry.seed > 9999
    )
      continue;
    if (entry.kind === 'dislike') avoided.add(entry.seed);
    else if (entry.kind === 'like' || entry.reasons.includes('good'))
      liked.add(entry.seed);
  }
  // QUESTION(Q7): A dislike takes priority if feedback conflicts for one seed.
  return {
    liked: [...liked].filter((seed) => !avoided.has(seed)),
    avoided: [...avoided],
  };
}
