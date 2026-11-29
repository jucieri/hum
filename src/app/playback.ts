import type { ModuleId, SceneId } from '../content/types';
import type { StartOptions } from '../audio/types';
import { deriveBias } from '../audio/bias';
import { ACTION_COPY as C } from '../content/action-copy';
import { formatCopy } from '../content/copy';
import { SCN } from '../content/scenes';
import { preferredSeed } from '../audio/rng';
import { dayKey } from './store';
import { effectiveMix } from './mix';
import {
  createTimer,
  createClock,
  timerBoundary,
  advanceTimer,
  cancelWake,
} from './timer';
import {
  createScene,
  advanceScene,
  sceneRemaining,
  scaleScene,
} from './scenes';
import { haptic } from './haptics';
import { transition } from './player';
import type { AppContext } from './context';
import { moduleOf } from '../ui/components/shared';
export function createPlayback(
  app: AppContext,
  options: { now?: () => number; speed?: number } = {},
) {
  const now = options.now ?? (() => performance.now());
  const s = app.state,
    clock = createClock(now());
  const requested =
    options.speed ??
    (import.meta.env.DEV
      ? Number(new URLSearchParams(location.search).get('speed') ?? 1)
      : 1);
  const speed = Number.isFinite(requested)
    ? Math.max(1, Math.min(6000, requested))
    : 1;
  let wechatHinted = false,
    fadeUntil = 0,
    unsaved = 0;
  const listeners = new Set<() => void>();
  function update() {
    s.current = app.engine.current;
    s.playing = s.playback === 'playing';
    app.visual.setScene(s.selected);
    app.view.update();
    listeners.forEach((listener) => listener());
  }
  // DEV only: `?age=秒数` starts a session that far in (DESIGN §8.11).
  const age =
    import.meta.env.DEV && typeof location !== 'undefined'
      ? Number(new URLSearchParams(location.search).get('age') ?? 0) || 0
      : 0;
  function start(id: ModuleId, opts: StartOptions = {}, waking = false) {
    s.selected = id;
    app.engine.start(id, s.seeds[id], {
      bias: deriveBias(s.store.feedback, id, Date.now()),
      mix: effectiveMix(s.store, id, Date.now(), waking),
      temple: {
        distance: s.store.prefs.templeDistance,
        service: s.store.prefs.templeService,
      },
      ...(age > 0 ? { age } : {}),
      ...opts,
    });
    s.current = app.engine.current;
    s.store.last = id;
    app.save();
  }
  function end(message: string) {
    s.playback = transition(s.playback, 'END');
    // Sleep ends with a 20 s fade, everything else with 8 s (DESIGN §7.1).
    const fade = s.current?.id === 'sleep' ? 20 : 8;
    fadeUntil = now() + fade * 1000;
    app.engine.pause(fade);
    app.toast(message);
    update();
  }
  function tick() {
    let seconds = clock.take(now(), s.playback === 'playing', speed);
    if (s.playback === 'fading' && now() >= fadeUntil) {
      s.playback = transition(s.playback, 'FADE_DONE');
      update();
    }
    while (seconds > 0 && s.playback === 'playing' && s.current) {
      const boundary =
        s.scene?.left ??
        timerBoundary(s.timer, s.store.prefs.timerEnd === 'wake');
      const chunk = Math.min(seconds, boundary);
      const today = (s.store.stats[dayKey(new Date())] ??= {});
      today[s.current.id] = (today[s.current.id] ?? 0) + chunk;
      seconds -= chunk;
      unsaved += chunk;
      if (s.scene) {
        const scene = SCN.find((item) => item.id === s.scene?.id)!;
        const result = advanceScene(s.scene, chunk, true);
        s.scene = result.run;
        for (const step of result.steps) {
          start(
            step.id,
            {
              phaseOverride: step.phaseOverride,
              crossfade: step.phaseOverride ? 4 : 2.5,
            },
            Boolean(step.phaseOverride),
          );
          app.toast(
            formatCopy(C.sceneNext, {
              name: scene.zh,
              module: moduleOf(step.id).zh,
            }),
          );
          update();
        }
        if (result.ended) end(formatCopy(C.sceneDone, { name: scene.zh }));
      } else {
        const result = advanceTimer(
          s.timer,
          chunk,
          true,
          s.store.prefs.timerEnd === 'wake',
        );
        s.timer = result.timer;
        if (result.wake) {
          start('focus', { phaseOverride: 'morning', crossfade: 4 }, true);
          app.toast(C.waking);
          update();
        }
        if (result.ended) end(C.timerDone);
      }
    }
    if (unsaved >= 10) {
      app.save();
      unsaved %= 10;
    }
  }
  function play(
    id: ModuleId = s.selected,
    options: { seed?: number; regen?: boolean } = {},
  ): boolean {
    tick();
    const switching = id !== s.selected;
    if (s.scene && switching) {
      s.scene = null;
      app.toast(C.sceneExit);
    }
    if (switching && s.timer.wakeStarted) s.timer = cancelWake(s.timer);
    try {
      if (options.seed) s.seeds[id] = options.seed;
      else if (options.regen)
        s.seeds[id] = preferredSeed(
          s.store.seedPrefs[id] ?? { liked: [], avoided: [] },
        );
      const was = s.playback;
      if (
        s.current?.id !== id ||
        s.current.seed !== s.seeds[id] ||
        options.regen
      ) {
        const morning =
          !switching &&
          ((s.timer.wakeStarted && !s.timer.wakeCancelled) ||
            s.scene?.steps[s.scene.index]?.phaseOverride === 'morning');
        start(id, morning ? { phaseOverride: 'morning' } : {}, morning);
      } else if (was !== 'playing') app.engine.resume();
      s.selected = id;
      s.playback = transition(s.playback, 'PLAY');
      if (
        was !== 'playing' &&
        was !== 'fading' &&
        !s.scene &&
        s.timer.left <= 0 &&
        s.store.prefs.defTimer
      )
        s.timer = createTimer(s.store.prefs.defTimer);
      update();
      if (was !== 'playing' || switching || options.regen || options.seed)
        haptic(s.store.prefs.haptics);
      // WeChat's in-app browser stops audio when the screen locks: say so once per page load.
      if (!wechatHinted && /MicroMessenger/i.test(navigator.userAgent)) {
        wechatHinted = true;
        app.toast(C.wechat, undefined, 6);
      }
      return true;
    } catch {
      app.toast(C.playFailed);
      return false;
    }
  }
  function pause() {
    tick();
    const was = s.playback;
    app.engine.pause();
    s.playback = transition(s.playback, 'PAUSE');
    app.save();
    update();
    if (was === 'playing' || was === 'fading') haptic(s.store.prefs.haptics);
  }
  function toggle() {
    if (s.playback === 'playing') pause();
    else play();
  }
  function setTimer(min: number) {
    tick();
    app.toast(
      s.scene
        ? C.sceneTimer
        : min
          ? formatCopy(C.timerSet, { n: min })
          : C.timerOff,
    );
    s.scene = null;
    s.timer = createTimer(min);
    update();
  }
  function startScene(id: SceneId, minutes?: number) {
    tick();
    const run = scaleScene(createScene(id, s.repeatPomo), minutes);
    try {
      start(run.steps[0]!.id);
      s.scene = run;
      s.timer = createTimer();
      s.playback = 'playing';
      update();
      haptic(s.store.prefs.haptics);
      app.toast(
        formatCopy(C.sceneStart, {
          name: SCN.find((scene) => scene.id === id)!.zh,
          n: Math.round(sceneRemaining(run) / 60),
        }),
      );
    } catch {
      app.toast(C.playFailed);
    }
  }
  function interrupt() {
    tick();
    s.playback = transition(s.playback, 'INTERRUPT');
    app.toast(C.audioFailed);
    update();
  }
  return {
    play,
    pause,
    toggle,
    setTimer,
    startScene,
    update,
    tick,
    interrupt,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    ...(import.meta.env.DEV
      ? {
          debug: () => ({
            enginePlaying: app.engine.playing,
            playback: s.playback,
            timer: { ...s.timer },
            scene: s.scene,
            selected: s.selected,
            bias: deriveBias(s.store.feedback, s.selected, Date.now()),
          }),
        }
      : {}),
  };
}
export type Playback = ReturnType<typeof createPlayback>;
