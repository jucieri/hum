import { expect, it } from 'vitest';
import { matchIntent } from '../../src/app/intent';
import { deriveBias, seedPrefs } from '../../src/audio/bias';
import type { Feedback } from '../../src/content/types';

const modules = [
  ['写代码', 'deep'],
  ['读论文半小时', 'deep'],
  ['哄宝宝睡', 'cradle'],
  ['lullaby', 'cradle'],
  ['BABY', 'cradle'],
  ['孩子睡觉', 'cradle'],
  ['开心', 'wobble'],
  ['画画', 'wobble'],
  ['FUN', 'wobble'],
  ['play', 'wobble'],
  ['睡觉', 'sleep'],
  ['失眠', 'sleep'],
  ['BED', 'sleep'],
  ['躺着', 'sleep'],
  ['复习', 'deep'],
  ['DEBUG', 'deep'],
  ['作业', 'deep'],
  ['有点累', 'recovery'],
  ['运动', 'recovery'],
  ['午休', 'recovery'],
  ['recover', 'recovery'],
  ['茶', 'relax'],
  ['想放空', 'relax'],
  ['发呆', 'relax'],
  ['RELAX', 'relax'],
  ['学习', 'focus'],
  ['读书', 'focus'],
  ['工作', 'focus'],
  ['study', 'focus'],
  ['WORK', 'focus'],
];
it.each(modules)('matches %s before broader keywords', (query, id) => {
  const result = matchIntent(query ?? '');
  expect(result).toMatchObject({ kind: 'module', id });
});
it.each([
  ['午睡 20 分钟', 'nap', 20],
  ['番茄钟半小时', 'pomo', 30],
  ['睡前1 小时', 'bed', 60],
  ['冥想一小时', 'calm', 60],
  ['哄睡 40 分钟', 'baby', 40],
] as const)('prioritizes scene %s', (q, id, minutes) => {
  expect(matchIntent(q)).toEqual({ kind: 'scene', id, minutes });
});
it('parses duration safely and leaves unrecognized text explicit', () => {
  expect(matchIntent('随便')).toEqual({ kind: 'fallback' });
  expect(matchIntent('读论文半小时')).toEqual({
    kind: 'module',
    id: 'deep',
    minutes: 30,
  });
  expect(matchIntent('2 小时')).toEqual({ kind: 'fallback', minutes: 120 });
  expect(matchIntent('0分钟')).toEqual({ kind: 'fallback' });
  expect(matchIntent('99999999999999999999小时')).toEqual({ kind: 'fallback' });
  expect(matchIntent('')).toEqual({ kind: 'fallback' });
});
const now = 1800000000000;
const feedback = (
  reasons: string[],
  offset = 0,
  kind: Feedback['kind'] = 'meh',
): Feedback => ({
  id: 'focus',
  seed: 427,
  kind,
  reasons,
  at: now - offset * 86400000,
});
it('weights feedback by age, limits recent entries and clamps bias', () => {
  expect(deriveBias([], 'focus', now)).toEqual({
    density: 1,
    tempo: 1,
    bright: 1,
    mix: {},
  });
  expect(
    deriveBias(
      Array.from({ length: 3 }, () => feedback(['loud'])),
      'focus',
      now,
    ).mix.amb,
  ).toBe(-0.3);
  const today = deriveBias([feedback(['plain'])], 'focus', now).density - 1;
  const old = deriveBias([feedback(['plain'], 14)], 'focus', now).density - 1;
  expect(old).toBeCloseTo(today / 4);
  const low = deriveBias(
    Array.from({ length: 20 }, () =>
      feedback(['busy', 'fast', 'loud'], 0, 'dislike'),
    ),
    'focus',
    now,
  );
  expect(low).toEqual({
    density: 0.6,
    tempo: 0.9,
    bright: 1,
    mix: { amb: -0.3, mel: -0.3 },
  });
  expect(
    deriveBias(
      Array.from({ length: 20 }, () => feedback(['plain', 'dark'])),
      'focus',
      now,
    ).bright,
  ).toBe(1.3);
  expect(deriveBias([feedback(['busy'], -1)], 'focus', now).density).toBe(1);
  expect(deriveBias([feedback(['busy'])], 'sleep', now).density).toBe(1);
  expect(deriveBias([feedback(['busy', 'busy'])], 'focus', now).density).toBe(
    0.8,
  );
  const entries = [
    feedback(['busy'], 1),
    ...Array.from({ length: 10 }, () => feedback([])),
  ];
  expect(deriveBias(entries, 'focus', now).density).toBe(1);
});
it('derives unique seed preferences with avoidance taking precedence', () => {
  const base = feedback([], 0, 'like');
  expect(
    seedPrefs(
      [
        base,
        { ...base, seed: 428, reasons: ['good'], kind: 'meh' },
        { ...base, seed: 427, kind: 'dislike' },
        { ...base, seed: null },
        { ...base, seed: 0 },
        { ...base, seed: 10000 },
        { ...base, seed: 1.5 },
      ],
      'focus',
    ),
  ).toEqual({ liked: [428], avoided: [427] });
  expect(seedPrefs([base], 'sleep')).toEqual({ liked: [], avoided: [] });
});
