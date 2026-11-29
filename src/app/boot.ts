import { createEngine } from '../audio/engine';
import { createRenderer } from '../visual/renderer';
import { shell } from '../ui/shell';
import { createLayers } from '../ui/layers';
import { createView } from '../ui/view';
import { createToast } from '../ui/toast';
import { $, delegate } from '../ui/dom';
import { centerCarousel } from '../ui/player-view';
import { live } from '../ui/live';
import type { Screen } from '../ui/types';
import { load } from './store';
import { createState } from './state';
import { persistence, storage } from './persistence';
import { isModuleId } from './store-validate';
import { createPlayback } from './playback';
import { playerActions, playerInputs } from './actions-player';
import { settingsActions } from './actions-settings';
import { libraryActions } from './actions-library';
import { onboardingActions } from './actions-onboarding';
import { keyboard } from './keyboard';
import { matchIntent } from './intent';
import { ACTION_COPY as A } from '../content/action-copy';
import { formatCopy } from '../content/copy';
import { moduleOf } from '../ui/components/shared';
import { SCN } from '../content/scenes';
import { WISDOM } from '../content/wisdom';
import type { AppContext } from './context';
import { gestures } from './gestures';
import { sidewaysRows } from './rows';
import { system } from './system';
export function boot(): void {
  document.body.innerHTML = shell();
  const state = createState(load(storage)),
    engine = createEngine(),
    visual = createRenderer(engine),
    view = createView(state),
    toast = createToast();
  visual.mount($<HTMLCanvasElement>('#cv'));
  const layers = createLayers(
    state,
    () => {
      centerCarousel(state);
      visual.start();
    },
    () => visual.stop(),
  );
  const saved = persistence(() => state.store);
  function motion() {
    state.reduced =
      state.store.prefs.motion === 'on' ||
      (state.store.prefs.motion === 'system' &&
        matchMedia('(prefers-reduced-motion: reduce)').matches);
    document.documentElement.classList.toggle('rm', state.reduced);
    visual.setReducedMotion(state.reduced);
  }
  function route() {
    const name = location.hash.slice(1);
    if (!state.store.prefs.onboarded) {
      view.show('onboard');
      return;
    }
    if (isModuleId(name)) {
      state.selected = name;
      view.show('home');
      layers.openPlayer();
      return;
    }
    view.show(
      ['home', 'library', 'favorites', 'stats', 'settings'].includes(name)
        ? (name as Screen)
        : 'home',
    );
  }
  function go(name: Screen) {
    layers.closePlayer();
    if (location.hash.slice(1) === name) route();
    else location.hash = name;
  }
  const app: AppContext = {
    state,
    engine,
    visual,
    layers,
    view,
    toast,
    go,
    motion,
    ...saved,
  };
  const player = createPlayback(app);
  const hideSplash = () => {
    $('#splash').classList.add('out');
    setTimeout(() => {
      $('#splash').hidden = true;
    }, 650);
    try {
      sessionStorage.setItem('hum:splash', '1');
    } catch {
      /* Storage may be unavailable. */
    }
  };
  function ask(q: string) {
    if (!q.trim()) return;
    const intent = matchIntent(q);
    if (intent.kind === 'scene') player.startScene(intent.id, intent.minutes);
    else player.play(intent.kind === 'module' ? intent.id : 'focus');
    if (intent.minutes && intent.kind !== 'scene')
      player.setTimer(intent.minutes);
    layers.openPlayer();
    toast(
      formatCopy(intent.kind === 'fallback' ? A.fallback : A.intent, {
        q,
        name:
          intent.kind === 'scene'
            ? SCN.find((scene) => scene.id === intent.id)!.zh
            : moduleOf(state.selected).zh,
      }),
    );
  }
  delegate(
    {
      ...playerActions(app, player),
      ...settingsActions(app),
      ...libraryActions(app, player),
      ...onboardingActions(app),
      'splash-skip': hideSplash,
      go: (el) => {
        const to = el.dataset.to;
        if (
          ['home', 'library', 'favorites', 'stats', 'settings'].includes(
            to ?? '',
          )
        )
          go(to as Screen);
      },
      hint: (el) => {
        $<HTMLInputElement>('#ask').value = el.textContent ?? '';
        ask(el.textContent ?? '');
      },
    },
    playerInputs(app),
  );
  document.addEventListener('submit', (event) => {
    if (
      event.target instanceof HTMLFormElement &&
      event.target.id === 'askForm'
    ) {
      event.preventDefault();
      ask($<HTMLInputElement>('#ask').value);
    }
  });
  keyboard(app, player);
  gestures(app, player);
  sidewaysRows();
  system(app, player);
  window.addEventListener('hashchange', route);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener(
    'change',
    motion,
  );
  engine.setVolume(state.store.prefs.vol);
  engine.setQuality(state.store.prefs.quality);
  motion();
  route();
  let seen = false;
  try {
    seen = sessionStorage.getItem('hum:splash') === '1';
  } catch {
    /* Storage may be unavailable. */
  }
  if (seen) $('#splash').hidden = true;
  else setTimeout(hideSplash, 1600);
  setInterval(
    () => {
      player.tick();
      live(state);
    },
    import.meta.env.DEV && location.search.includes('speed=') ? 250 : 1000,
  );
  document.addEventListener('visibilitychange', () => {
    player.tick();
    live(state);
  });
  if (import.meta.env.DEV)
    Object.assign(window, {
      humDebug: { state: () => player.debug?.(), tick: player.tick },
    });
  setInterval(() => {
    if (state.selected === 'wobble' && state.playing) {
      state.wisdomIndex = (state.wisdomIndex + 1) % WISDOM.length;
      view.update();
    }
  }, 13000);
}
