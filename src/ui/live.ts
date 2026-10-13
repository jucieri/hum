import { UI_COPY as C, formatCopy } from '../content/copy';
import { ACTION_COPY as A } from '../content/action-copy';
import { SCN } from '../content/scenes';
import { phaseOf } from '../audio/phase';
import { dayKey, minutesOn } from '../app/store';
import { $, text } from './dom';
import { mmss } from './components/shared';
import type { ViewState } from './types';
import { sceneRemaining } from '../app/scenes';
export function live(s: ViewState): void {
  const scene = SCN.find((item) => item.id === s.scene?.id);
  const left = s.scene ? sceneRemaining(s.scene) : s.timer.left;
  const status = s.playing
    ? C.playing
    : s.playback === 'fading'
      ? A.fading
      : s.playback === 'interrupted'
        ? A.interrupted
        : C.paused;
  const round = s.scene?.steps[s.scene.index]?.round;
  text(
    '#pStatus',
    `${status} · ${scene && s.scene ? (round ? `${scene.zh} ${formatCopy(A.round, { n: round })}` : formatCopy(A.sceneStep, { name: scene.zh, n: s.scene.index + 1, total: s.scene.steps.length })) + ' · ' + formatCopy(C.remaining, { time: mmss(left) }) : s.timer.left > 0 ? formatCopy(C.timerRemaining, { time: mmss(left) }) : C.noTimer}`,
  );
  text(
    '#mSt',
    !s.playing
      ? status
      : scene
        ? `${scene.zh} · ${formatCopy(C.remaining, { time: mmss(left) })}`
        : s.timer.left > 0
          ? formatCopy(C.remaining, { time: mmss(left) })
          : C.playingNow,
  );
  text(
    '#dTimer',
    scene
      ? formatCopy(C.sceneStatus, { name: scene.zh })
      : formatCopy(C.timerStatus, {
          time: s.timer.left > 0 ? mmss(left) : C.off,
        }),
  );
  text(
    '#dVol',
    formatCopy(C.volumeStatus, { n: Math.round(s.store.prefs.vol * 100) }),
  );
  if (s.screen !== 'home') return;
  const now = new Date(),
    ph = phaseOf(now),
    today = Math.floor(minutesOn(s.store, dayKey(now)));
  text(
    '#clock',
    `${ph.zh} · ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
  );
  text('#greet', ph.greet);
  $('#ringFg').setAttribute(
    'stroke-dasharray',
    `${((Math.min(today, 60) / 60) * 125.7).toFixed(1)} 126`,
  );
  text('#ringN', String(today));
  const count = s.store.fav.songs.length + s.store.fav.wisdom.length;
  text(
    '#mine-favorites',
    count ? formatCopy(C.savedCount, { n: count }) : C.notYet,
  );
  text('#mine-stats', formatCopy(C.todayMinutes, { n: today }));
}
