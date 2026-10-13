import { expect, it, vi } from 'vitest';
import { createPlayback } from '../../src/app/playback';
import { createState } from '../../src/app/state';
import { defaults } from '../../src/app/store';
import type { AppContext } from '../../src/app/context';
import type { Current, StartOptions } from '../../src/audio/types';
import type { ModuleId } from '../../src/content/types';
function fixture() {
  let now = 0,
    current: Current | null = null;
  const state = createState(defaults());
  const engine = {
    get current() {
      return current;
    },
    start: vi.fn((id: ModuleId, seed: number, _opts: StartOptions) => {
      current = { id, seed, key: 'C', bpm: 64 };
    }),
    pause: vi.fn(),
    resume: vi.fn(),
  };
  const app = {
    state,
    engine,
    visual: { setScene: vi.fn() },
    view: { update: vi.fn() },
    save: vi.fn(),
    toast: vi.fn(),
  } as unknown as AppContext;
  const player = createPlayback(app, { now: () => now, speed: 1 });
  return {
    state,
    engine,
    player,
    app,
    advance(seconds: number) {
      now += seconds * 1000;
      player.tick();
    },
  };
}
it('initial generation also excludes persisted avoided seeds', () => {
  const store = defaults();
  store.seedPrefs.focus = {
    liked: [],
    avoided: Array.from({ length: 9998 }, (_, i) => i + 1),
  };
  expect(createState(store).seeds.focus).toBe(9999);
});
it('manual switching and timer selection exit scenes, regeneration does not', () => {
  const f = fixture();
  f.player.startScene('nap');
  f.player.play('recovery', { regen: true });
  expect(f.state.scene?.id).toBe('nap');
  f.player.play('deep');
  expect(f.state.scene).toBeNull();
  f.player.startScene('baby');
  f.player.setTimer(10);
  expect(f.state.scene).toBeNull();
  expect(f.state.timer.left).toBe(600);
});
it('pauses precisely, compensates background elapsed time and resumes a fading voice', () => {
  const f = fixture();
  f.player.play('focus');
  f.player.setTimer(5);
  f.advance(100);
  f.player.pause();
  f.advance(500);
  expect(f.state.timer.left).toBe(200);
  f.player.play();
  f.advance(200);
  expect(f.state.playback).toBe('fading');
  expect(f.engine.pause).toHaveBeenLastCalledWith(8);
  f.advance(1);
  f.player.toggle();
  expect(f.state.playback).toBe('playing');
  expect(f.engine.resume).toHaveBeenCalled();
  f.advance(10);
  expect(f.state.playback).toBe('playing');
});
it('wakes with morning mix, allows cancellation and preserves timers', () => {
  const f = fixture();
  f.state.store.prefs.timerEnd = 'wake';
  f.player.play('sleep');
  f.player.setTimer(5);
  f.advance(180);
  expect(f.state.selected).toBe('focus');
  expect(f.engine.start).toHaveBeenLastCalledWith(
    'focus',
    expect.any(Number),
    expect.objectContaining({
      phaseOverride: 'morning',
      crossfade: 4,
      mix: expect.objectContaining({ mel: 1.2 }),
    }),
  );
  f.player.play('relax');
  expect(f.state.timer.wakeCancelled).toBe(true);
  expect(f.state.timer.left).toBe(120);
  f.advance(120);
  expect(f.state.playback).toBe('fading');
  f.advance(8);
  expect(f.state.playback).toBe('paused');
});
it('plays nap and four pomodoro rounds completely with the expected transition order', () => {
  const f = fixture();
  f.player.startScene('nap');
  f.advance(1080);
  expect(f.engine.start).toHaveBeenLastCalledWith(
    'focus',
    expect.any(Number),
    expect.objectContaining({ phaseOverride: 'morning' }),
  );
  f.advance(120);
  expect(f.state.scene).toBeNull();
  f.state.repeatPomo = true;
  f.player.startScene('pomo');
  f.advance(130 * 60);
  expect(f.state.playback).toBe('fading');
  expect(f.engine.start.mock.calls.slice(-8).map(([id]) => id)).toEqual([
    'deep',
    'relax',
    'deep',
    'relax',
    'deep',
    'relax',
    'deep',
    'relax',
  ]);
});
