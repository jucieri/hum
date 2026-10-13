import { describe, expect, it } from 'vitest';
import {
  advanceTimer,
  cancelWake,
  createClock,
  createTimer,
  timerBoundary,
} from '../../src/app/timer';
import {
  advanceScene,
  createScene,
  sceneRemaining,
  sceneSteps,
} from '../../src/app/scenes';
import { shouldWakeLock, transition } from '../../src/app/player';
import { effectiveMix } from '../../src/app/mix';
import { defaults, migrate } from '../../src/app/store';
describe('timer and scene timelines', () => {
  it('counts elapsed time and excludes pauses without losing background time', () => {
    const clock = createClock(1000);
    expect(clock.take(2000, true)).toBe(1);
    expect(clock.take(60000, false)).toBe(0);
    expect(clock.take(75000, true)).toBe(15);
    expect(clock.take(74000, true)).toBe(0);
    const timer = createTimer(5);
    expect(advanceTimer(timer, 100, false, true).timer).toEqual(timer);
    expect(advanceTimer(timer, 0, true, true).timer).toEqual(timer);
    expect(advanceTimer(createTimer(), 1, true, true).ended).toBe(false);
    expect(timerBoundary(createTimer(), true)).toBe(Infinity);
  });
  it('wakes at 120 seconds only for eligible timers and only once', () => {
    let timer = createTimer(5);
    expect(timerBoundary(timer, true)).toBe(180);
    expect(timerBoundary(timer, false)).toBe(300);
    let result = advanceTimer(timer, 179, true, true);
    expect(result.wake).toBe(false);
    result = advanceTimer(result.timer, 1, true, true);
    expect(result.wake).toBe(true);
    expect(result.timer.left).toBe(120);
    expect(advanceTimer(result.timer, 1, true, true).wake).toBe(false);
    expect(timerBoundary(result.timer, true)).toBe(120);
    expect(advanceTimer(cancelWake(result.timer), 10, true, true).wake).toBe(
      false,
    );
    expect(advanceTimer(createTimer(4), 121, true, true).wake).toBe(false);
    expect(advanceTimer(createTimer(5), 999, true, true)).toMatchObject({
      ended: true,
      wake: false,
      timer: { total: 0, left: 0 },
    });
    timer = cancelWake(createTimer(5));
    expect(timerBoundary(timer, true)).toBe(300);
    expect(advanceTimer(timer, 180, true, true).wake).toBe(false);
  });
  it('runs all programs, compensates across boundaries and keeps pause stable', () => {
    for (const id of ['nap', 'pomo', 'bed', 'baby', 'calm'] as const) {
      const run = createScene(id);
      expect(advanceScene(run, 30, false).run).toEqual(run);
      expect(advanceScene(run, 0, true).run).toEqual(run);
      expect(advanceScene(run, sceneRemaining(run) + 10, true)).toMatchObject({
        run: null,
        ended: true,
      });
    }
    const nap = createScene('nap');
    const result = advanceScene(nap, 18 * 60, true);
    expect(result.steps).toEqual([
      { id: 'focus', min: 2, phaseOverride: 'morning' },
    ]);
    expect(sceneRemaining(result.run!)).toBe(120);
    const rounds = createScene('pomo', true);
    expect(sceneRemaining(rounds) / 60).toBe(130);
    expect(rounds.steps).toHaveLength(8);
    expect(rounds.steps.at(-1)).toEqual({ id: 'relax', min: 15, round: 4 });
    expect(sceneSteps('pomo')).toHaveLength(2);
  });
  it('returns to play during fading and keeps interruption explicit', () => {
    expect(transition('idle', 'PLAY')).toBe('playing');
    expect(transition('playing', 'END')).toBe('fading');
    expect(transition('fading', 'PLAY')).toBe('playing');
    expect(transition('fading', 'FADE_DONE')).toBe('paused');
    expect(transition('playing', 'FADE_DONE')).toBe('playing');
    expect(transition('playing', 'INTERRUPT')).toBe('interrupted');
    expect(transition('interrupted', 'PLAY')).toBe('playing');
    expect(transition('idle', 'PAUSE')).toBe('idle');
    expect(transition('playing', 'PAUSE')).toBe('paused');
  });
  it('exempts sleep, cradle and bedtime programs from screen wake', () => {
    expect(shouldWakeLock('playing', 'focus', undefined, true)).toBe(true);
    expect(shouldWakeLock('fading', 'deep', 'pomo', true)).toBe(true);
    expect(shouldWakeLock('paused', 'focus', undefined, true)).toBe(false);
    expect(shouldWakeLock('playing', 'focus', undefined, false)).toBe(false);
    for (const id of ['sleep', 'cradle'] as const)
      expect(shouldWakeLock('playing', id, undefined, true)).toBe(false);
    for (const scene of ['bed', 'baby'] as const)
      expect(shouldWakeLock('playing', 'relax', scene, true)).toBe(false);
  });
  it('manual mixing overrides only the touched layer and waking is temporary', () => {
    const store = defaults();
    store.feedback.push({
      id: 'focus',
      seed: 427,
      kind: 'meh',
      reasons: ['loud'],
      at: 100,
    });
    store.mix.focus = { amb: 0.6 };
    expect(effectiveMix(store, 'focus', 100)).toEqual({
      amb: 0.6,
      mel: 0.9,
      harm: 1,
      bass: 1,
    });
    expect(effectiveMix(store, 'focus', 100, true).mel).toBeCloseTo(1.08);
    expect(effectiveMix(store, 'deep', 100).mel).toBe(1);
    expect(migrate(store).mix.focus).toEqual({ amb: 0.6 });
    expect(store.mix.focus).toEqual({ amb: 0.6 });
  });
});
