import { expect, it } from 'vitest';
import {
  defaults,
  load,
  save,
  migrate,
  dayKey,
  mixOf,
  minutesOn,
  streak,
  pruneStats,
  capLists,
} from '../../src/app/store';
import type { StoragePort } from '../../src/app/store';
import {
  validDay,
  readFeedback,
  readSongs,
  readWisdom,
} from '../../src/app/store-validate';
const now = new Date(2026, 9, 13, 12);
const memory = (value: string | null): StoragePort => ({
  getItem: () => value,
  setItem: (_key, next) => {
    value = next;
  },
});
it('returns usable defaults for invalid JSON, schema, missing fields and blocked storage', () => {
  for (const input of [
    null,
    '{',
    'null',
    'false',
    '[]',
    '{"v":0}',
    '{"v":2}',
    '{"v":1}',
  ]) {
    expect(load(memory(input), now)).toEqual(defaults());
  }
  const blocked: StoragePort = {
    getItem: () => {
      throw new Error('Blocked');
    },
    setItem: () => {
      throw new Error('Full');
    },
  };
  expect(load(blocked)).toEqual(defaults());
  expect(save(blocked, defaults())).toBe(false);
  const storage = memory(null);
  const store = defaults();
  store.prefs.vol = 0.25;
  expect(save(storage, store)).toBe(true);
  expect(load(storage).prefs.vol).toBe(0.25);
});
it('sanitizes nested imported data without sharing defaults', () => {
  const data = migrate({
    v: 1,
    prefs: {
      goals: ['sleep', 'unknown', 'sleep'],
      vol: 8,
      onboarded: true,
      motion: 'on',
      defTimer: 15,
      timerEnd: 'wake',
      quality: 'lite',
      haptics: false,
    },
    last: 'sleep',
    mix: { focus: { amb: 2, mel: -1, harm: NaN, bass: 0.5 }, bogus: {} },
    fav: {
      songs: [
        {},
        { id: 'focus', seed: 427, key: 'C', bpm: 64, at: 1 },
        { id: 'focus', seed: 427, key: 'C', bpm: 64, at: 2 },
      ],
      wisdom: [0, 0, -1, 0.5, 9999, '1'],
    },
    stats: {
      '2026-10-13': { focus: 60, unknown: 99, deep: -3, relax: NaN },
      '2026-02-30': { focus: 60 },
    },
    feedback: [
      {},
      { id: 'focus', seed: 427, kind: 'like', reasons: ['good', 7], at: 1 },
    ],
  });
  expect(data.prefs).toMatchObject({
    goals: ['sleep'],
    vol: 1,
    onboarded: true,
    haptics: false,
  });
  expect(data.last).toBe('sleep');
  expect(data.fav.songs).toHaveLength(1);
  expect(data.fav.wisdom).toEqual([0]);
  expect(data.mix.focus).toEqual({ amb: 1.5, mel: 0, bass: 0.5 });
  expect(mixOf(data, 'focus').harm).toBe(1);
  expect(data.stats).toEqual({ '2026-10-13': { focus: 60 } });
  expect(data.feedback[0]?.reasons).toEqual(['good']);
  expect(data.seedPrefs.focus?.liked).toEqual([427]);
  data.prefs.goals.push('deep');
  expect(defaults().prefs.goals).toEqual([]);
  expect(
    migrate({ v: 1, prefs: { motion: 'off', vol: -2, defTimer: 30 } }).prefs,
  ).toMatchObject({ motion: 'off', vol: 0, defTimer: 30 });
  expect(migrate({ v: 1, prefs: { defTimer: 60 } }).prefs.defTimer).toBe(60);
});
it('handles malformed lists and invalid dates', () => {
  expect(readFeedback({})).toEqual([]);
  expect(readSongs(null)).toEqual([]);
  expect(readWisdom(false)).toEqual([]);
  expect(
    readFeedback([{ id: 'focus', seed: null, kind: 'meh', at: 0 }])[0]?.reasons,
  ).toEqual([]);
  expect(validDay('2026-2-01')).toBe(false);
  expect(validDay('2026-99-99')).toBe(false);
  expect(validDay('2024-02-29')).toBe(true);
  expect(validDay('2026-02-29')).toBe(false);
});
it('counts local days, pauses below a minute and preserves cutoff boundaries', () => {
  const store = defaults();
  store.stats = {
    '2026-10-13': { focus: 30, deep: 60 },
    '2026-10-12': { focus: 60 },
    '2026-10-11': { focus: 59 },
    '2026-10-14': { focus: 60 },
  };
  expect(dayKey(now)).toBe('2026-10-13');
  expect(minutesOn(store, dayKey(now))).toBe(1.5);
  expect(minutesOn(store, 'missing')).toBe(0);
  expect(streak(store, now)).toBe(2);
  expect(streak(defaults())).toBe(0);
  expect(mixOf(store, 'focus')).toEqual({ amb: 1, harm: 1, mel: 1, bass: 1 });
  store.mix.focus = { amb: 0, harm: 1, mel: 0.5, bass: 1.5 };
  const mix = mixOf(store, 'focus');
  mix.amb = 99;
  expect(store.mix.focus.amb).toBe(0);
  pruneStats(store, 2, now);
  expect(Object.keys(store.stats)).toEqual(['2026-10-13', '2026-10-12']);
  pruneStats(store, 0, now);
  expect(store.stats).toEqual({});
  pruneStats(store);
});
it('caps newest songs and feedback and recomputes seed preferences', () => {
  const store = defaults();
  store.fav.songs = Array.from({ length: 510 }, (_, seed) => ({
    id: 'focus',
    seed: seed + 1,
    key: 'C',
    bpm: 64,
    at: seed,
  }));
  store.feedback = Array.from({ length: 210 }, (_, seed) => ({
    id: 'focus',
    seed: seed + 1,
    kind: 'meh',
    reasons: [],
    at: seed,
  }));
  capLists(store);
  expect(store.fav.songs).toHaveLength(500);
  expect(store.fav.songs[0]?.seed).toBe(11);
  expect(store.feedback).toHaveLength(200);
  const sanitized = migrate({
    ...store,
    feedback: store.feedback,
    fav: { ...store.fav, songs: store.fav.songs },
  });
  expect(sanitized.fav.songs).toHaveLength(500);
});
