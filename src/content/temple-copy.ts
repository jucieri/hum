import type { Layer } from './types';
/** 晨钟's own panel in the player (DESIGN §8.15). */
export const TEMPLE_COPY = {
  chip: '远近 · 早课',
  title: '远近与早课',
  lead: '改了马上就能听到，下次打开还是这样。',
  distance: '早课从多远传来',
  distanceLead: '院子对面听得清字，更远只剩轮廓',
  service: '早课多久一次',
  serviceLead: '一次：开始后约 1 分钟诵一遍。偶尔：每 8–15 分钟一遍',
  synthNote: '诵经是合成的，没有用人声录音。',
};
/** The mixer's rows for 晨钟: it has no bass, and its layers are named after what they carry. */
export const TEMPLE_LAYERS: readonly (readonly [Layer, string, string])[] = [
  ['amb', '环境', '鸟鸣、檐铃'],
  ['harm', '钟声', '梵钟和余韵'],
  ['mel', '早课', '远处的诵经和木鱼'],
];
