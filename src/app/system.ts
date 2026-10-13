import { ACTION_COPY } from '../content/copy';
import type { AppContext } from './context';
import type { Playback } from './playback';
import { shouldWakeLock } from './player';
import { createTimer } from './timer';
import { MODS } from '../content/modules';
import { SCN } from '../content/scenes';
import { phaseOf } from '../audio/phase';
import { live } from '../ui/live';
import { artwork } from './artwork';
export function system(app: AppContext, player: Playback): void {
  const s = app.state;
  let lock: WakeLockSentinel | null = null,
    requesting = false,
    generation = 0,
    lastMetadata = '';
  const wantsLock = () =>
    shouldWakeLock(s.playback, s.selected, s.scene?.id, !document.hidden);
  async function syncWake() {
    if (!wantsLock()) {
      generation++;
      if (lock) {
        const old = lock;
        lock = null;
        await old.release().catch(() => {});
      }
      return;
    }
    if (lock || requesting || !navigator.wakeLock) return;
    requesting = true;
    const token = generation;
    try {
      const next = await navigator.wakeLock.request('screen');
      if (token !== generation || !wantsLock()) {
        await next.release();
      } else {
        lock = next;
        next.addEventListener('release', () => {
          if (lock === next) lock = null;
        });
      }
    } catch {
      /* Wake lock is optional and may be denied by the device. */
    } finally {
      requesting = false;
      if (token !== generation && wantsLock()) void syncWake();
    }
  }
  function syncMedia() {
    if (!navigator.mediaSession || typeof MediaMetadata === 'undefined') return;
    navigator.mediaSession.playbackState =
      s.playback === 'playing' || s.playback === 'fading'
        ? 'playing'
        : s.playback === 'idle'
          ? 'none'
          : 'paused';
    const current = s.current;
    if (!current) return;
    const module = MODS.find((m) => m.id === current.id)!,
      album = SCN.find((scene) => scene.id === s.scene?.id)?.zh ?? phaseOf().zh;
    const key = `${module.id}:${album}`;
    if (key === lastMetadata) return;
    lastMetadata = key;
    const metadata = {
      title: module.zh,
      artist: ACTION_COPY.mediaArtist,
      album,
    };
    navigator.mediaSession.metadata = new MediaMetadata(metadata);
    void artwork(module.id)
      .then((src) => {
        if (lastMetadata === key)
          navigator.mediaSession.metadata = new MediaMetadata({
            ...metadata,
            artwork: [{ src, sizes: '512x512', type: 'image/png' }],
          });
      })
      .catch(() => {});
  }
  if (navigator.mediaSession) {
    const actions: Partial<Record<MediaSessionAction, () => void>> = {
      play: () => {
        player.play();
      },
      pause: player.pause,
      nexttrack: () => {
        player.play(s.selected, { regen: true });
      },
      previoustrack: () => {
        const i = MODS.findIndex((m) => m.id === s.selected);
        player.play(MODS[(i + MODS.length - 1) % MODS.length]!.id);
      },
      stop: () => {
        player.pause();
        s.scene = null;
        s.timer = createTimer();
        player.update();
      },
    };
    for (const [action, callback] of Object.entries(actions))
      try {
        navigator.mediaSession.setActionHandler(
          action as MediaSessionAction,
          callback,
        );
      } catch {
        /* Individual actions may be unsupported. */
      }
  }
  app.engine.onState((state) => {
    if (
      (state === 'interrupted' || state === 'suspended') &&
      s.playback === 'playing'
    )
      player.interrupt();
  });
  player.subscribe(() => {
    syncMedia();
    void syncWake();
  });
  document.addEventListener('visibilitychange', () => {
    player.tick();
    live(s);
    void syncWake();
  });
  document.addEventListener('click', (event) => {
    if (
      s.store.prefs.haptics &&
      event.target instanceof Element &&
      event.target.closest('button:not([disabled])')
    )
      navigator.vibrate?.(8);
  });
  window.addEventListener('pagehide', () => {
    generation++;
    void lock?.release().catch(() => {});
    lock = null;
  });
}
