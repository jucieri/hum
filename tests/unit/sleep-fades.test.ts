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
      current = { id, seed, key: 'C', bpm: 40 };
    }),
    pause: vi.fn(),
    resume: vi.fn(),
  };
  const app = {
    state,
    engine,
    visual: { setScene: vi.fn() },
    view: { update: vi.fn(), render: vi.fn() },
    layers: { refreshSheet: vi.fn() },
    save: vi.fn(),
    toast: vi.fn(),
  } as unknown as AppContext;
  const player = createPlayback(app, { now: () => now, speed: 1 });
  return {
    state,
    engine,
    player,
    advance(seconds: number) {
      now += seconds * 1000;
      player.tick();
    },
  };
}
it('ends a sleep timer with a 20 second fade and keeps 8 seconds elsewhere (DESIGN §7.1)', () => {
  for (const [id, fade] of [
    ['sleep', 20],
    ['focus', 8],
  ] as const) {
    const f = fixture();
    f.player.play(id);
    f.player.setTimer(10);
    f.advance(600);
    expect(f.state.playback).toBe('fading');
    expect(f.engine.pause).toHaveBeenLastCalledWith(fade);
    f.advance(fade - 1);
    expect(f.state.playback).toBe('fading');
    f.advance(1);
    expect(f.state.playback).toBe('paused');
  }
});
it('ends the bedtime scene, which finishes on sleep, with a 20 second fade', () => {
  const f = fixture();
  f.player.startScene('bed');
  f.advance(30 * 60);
  expect(f.state.playback).toBe('fading');
  expect(f.engine.pause).toHaveBeenLastCalledWith(20);
});
