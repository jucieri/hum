import { afterEach, expect, it, vi } from 'vitest';
import { createPlayback } from '../../src/app/playback';
import { system } from '../../src/app/system';
import { createState } from '../../src/app/state';
import { defaults } from '../../src/app/store';
import { ACTION_COPY } from '../../src/content/action-copy';
import type { AppContext } from '../../src/app/context';

afterEach(() => vi.unstubAllGlobals());
function fixture() {
  vi.stubGlobal(
    'document',
    Object.assign(new EventTarget(), { hidden: false }),
  );
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('navigator', {});
  let now = 0;
  let notify: (state: string) => void = () => {};
  const state = createState(defaults());
  const engine = {
    current: { id: 'focus', seed: state.seeds.focus, key: 'C', bpm: 64 },
    playing: false,
    start: vi.fn(() => {
      engine.playing = true;
    }),
    resume: vi.fn(() => {
      engine.playing = true;
    }),
    pause: vi.fn(() => {
      engine.playing = false;
    }),
    onState: (listener: typeof notify) => {
      notify = listener;
    },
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
  const interrupt = vi.spyOn(player, 'interrupt');
  system(app, player);
  player.play('focus');
  app.toast = vi.fn();
  return {
    state,
    engine,
    app,
    player,
    interrupt,
    notify: (value: string) => notify(value),
    advance: (ms: number) => {
      now += ms;
    },
  };
}

it('ignores our own suspend between the fade deadline and the next UI tick', () => {
  const f = fixture();
  f.player.setTimer(1);
  f.advance(60000);
  f.player.tick();
  expect(f.state.playback).toBe('fading');
  expect(f.engine.pause).toHaveBeenCalledWith(8);
  expect(f.engine.playing).toBe(false);
  expect(f.app.toast).toHaveBeenLastCalledWith(ACTION_COPY.timerDone);
  vi.mocked(f.app.toast).mockClear();
  f.advance(8150);
  f.notify('suspended');
  expect(f.interrupt).not.toHaveBeenCalled();
  expect(f.app.toast).not.toHaveBeenCalled();
  expect(f.state.playback).toBe('fading');
  f.advance(850);
  f.player.tick();
  expect(f.state.playback).toBe('paused');
  expect(f.app.toast).not.toHaveBeenCalled();
});

it.each(['suspended', 'interrupted'])(
  'reports an unexpected %s during playback',
  (status) => {
    const f = fixture();
    expect(f.engine.playing).toBe(true);
    f.notify(status);
    expect(f.interrupt).toHaveBeenCalledOnce();
    expect(f.state.playback).toBe('interrupted');
    expect(f.app.toast).toHaveBeenCalledOnce();
    expect(f.app.toast).toHaveBeenCalledWith(ACTION_COPY.audioFailed);
  },
);

it('still reports a genuine interruption during a requested fade', () => {
  const f = fixture();
  f.player.setTimer(1);
  f.advance(60000);
  f.player.tick();
  vi.mocked(f.app.toast).mockClear();
  f.advance(1000);
  f.notify('interrupted');
  expect(f.state.playback).toBe('interrupted');
  expect(f.app.toast).toHaveBeenCalledOnce();
  expect(f.app.toast).toHaveBeenCalledWith(ACTION_COPY.audioFailed);
});
