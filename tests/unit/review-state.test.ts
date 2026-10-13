import { afterEach, expect, it, vi } from 'vitest';
import { createScene, scaleScene } from '../../src/app/scenes';
import { shouldWakeLock } from '../../src/app/player';
import { system } from '../../src/app/system';
import { createState } from '../../src/app/state';
import { defaults } from '../../src/app/store';
import type { AppContext } from '../../src/app/context';
import type { Playback } from '../../src/app/playback';
afterEach(() => vi.unstubAllGlobals());
it('preserves the two-minute wake stage while scaling other scene segments', () => {
  expect(scaleScene(createScene('nap'), 60).steps.map((s) => s.min)).toEqual([
    58, 2,
  ]);
  const pomo = scaleScene(createScene('pomo'), 50);
  expect(pomo.steps[0]!.min).toBeCloseTo(41.666667);
  expect(pomo.steps[1]!.min).toBeCloseTo(8.333333);
  expect(scaleScene(createScene('nap'), 1).steps.map((s) => s.min)).toEqual([
    0.9, 0.1,
  ]);
  expect(scaleScene(createScene('nap'), 2).steps.map((s) => s.min)).toEqual([
    0, 2,
  ]);
  for (const minutes of [undefined, 0, -2, NaN, Infinity]) {
    const run = createScene('nap');
    expect(scaleScene(run, minutes)).toBe(run);
  }
  const fixed = createScene('nap');
  fixed.steps = [fixed.steps[1]!];
  expect(scaleScene(fixed, 5).steps[0]!.min).toBe(5);
});
it('exempts the entire nap scene from screen wake locks, including its focus stage', () => {
  expect(shouldWakeLock('playing', 'recovery', 'nap', true)).toBe(false);
  expect(shouldWakeLock('playing', 'focus', 'nap', true)).toBe(false);
  expect(shouldWakeLock('playing', 'focus', undefined, true)).toBe(true);
});
it('silences unsolicited running after interruption and keeps the interrupted state', () => {
  vi.stubGlobal(
    'document',
    Object.assign(new EventTarget(), { hidden: false }),
  );
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('navigator', {});
  const state = createState(defaults());
  state.playback = 'interrupted';
  let listener: (state: string) => void = () => {};
  const pause = vi.fn();
  const app = {
    state,
    engine: {
      pause,
      onState: (fn: typeof listener) => {
        listener = fn;
      },
    },
  } as unknown as AppContext;
  const player = {
    subscribe: vi.fn(),
    interrupt: vi.fn(),
  } as unknown as Playback;
  system(app, player);
  listener('running');
  expect(pause).toHaveBeenCalledWith(0.05);
  expect(state.playback).toBe('interrupted');
  expect(player.interrupt).not.toHaveBeenCalled();
  state.playback = 'playing';
  listener('running');
  expect(pause).toHaveBeenCalledTimes(1);
  listener('interrupted');
  expect(player.interrupt).toHaveBeenCalledOnce();
});
