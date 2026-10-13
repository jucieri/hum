import type { ModuleId, SceneId } from '../content/types';
import { ACTION_COPY as C } from '../content/action-copy';
import { formatCopy } from '../content/copy';
import { SCN } from '../content/scenes';
import { preferredSeed } from '../audio/rng';
import { dayKey, mixOf } from './store';
import type { AppContext } from './context';
export function createPlayback(app: AppContext) {
  const s = app.state;
  function update() {
    s.current = app.engine.current;
    s.playing = app.engine.playing;
    app.visual.setScene(s.selected);
    app.view.update();
  }
  function play(
    id: ModuleId = s.selected,
    options: { seed?: number; regen?: boolean; fromScene?: boolean } = {},
  ): boolean {
    if (s.scene && id !== s.selected && !options.fromScene) {
      s.scene = null;
      app.toast(C.sceneExit);
    }
    s.selected = id;
    if (options.seed) s.seeds[id] = options.seed;
    else if (options.regen)
      s.seeds[id] = preferredSeed(
        s.store.seedPrefs[id] ?? { liked: [], avoided: [] },
      );
    try {
      const was = s.playing;
      if (s.current?.id !== id || s.current.seed !== s.seeds[id])
        app.engine.start(id, s.seeds[id], { mix: mixOf(s.store, id) });
      else if (!s.playing) app.engine.resume();
      if (!was && !s.scene && s.timer.left <= 0 && s.store.prefs.defTimer)
        s.timer = {
          total: s.store.prefs.defTimer * 60,
          left: s.store.prefs.defTimer * 60,
        };
      s.store.last = id;
      app.save();
      update();
      return true;
    } catch {
      app.toast(C.audioFailed);
      return false;
    }
  }
  function toggle() {
    if (s.playing) {
      app.engine.pause();
      update();
    } else play();
  }
  function setTimer(min: number) {
    app.toast(
      s.scene
        ? C.sceneTimer
        : min
          ? formatCopy(C.timerSet, { n: min })
          : C.timerOff,
    );
    s.scene = null;
    s.timer = { total: min * 60, left: min * 60 };
    update();
  }
  function startScene(id: SceneId) {
    const scene = SCN.find((item) => item.id === id)!;
    s.scene = { id, index: 0, left: scene.steps[0]!.min * 60 };
    s.timer = { total: 0, left: 0 };
    play(scene.steps[0]!.id, { fromScene: true });
    app.toast(formatCopy(C.sceneStart, { name: scene.zh, n: scene.min }));
  }
  let ticks = 0;
  function tick() {
    if (!s.playing || !s.current) return;
    const today = (s.store.stats[dayKey(new Date())] ??= {});
    today[s.current.id] = (today[s.current.id] ?? 0) + 1;
    if (++ticks % 10 === 0) app.save();
    if (s.scene) {
      s.scene.left--;
      if (s.scene.left <= 0) {
        const scene = SCN.find((item) => item.id === s.scene?.id)!;
        const step = scene.steps[++s.scene.index];
        if (step) {
          s.scene.left = step.min * 60;
          play(step.id, { fromScene: true });
        } else {
          s.scene = null;
          app.engine.pause(8);
          app.toast(formatCopy(C.sceneDone, { name: scene.zh }));
          update();
        }
      }
    } else if (s.timer.left > 0 && --s.timer.left <= 0) {
      s.timer.total = 0;
      app.engine.pause(8);
      app.toast(C.timerDone);
      update();
    }
  }
  return { play, toggle, setTimer, startScene, update, tick };
}
export type Playback = ReturnType<typeof createPlayback>;
