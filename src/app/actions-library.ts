import { ACTION_COPY as A } from '../content/action-copy';
import { UI_COPY as C, formatCopy } from '../content/copy';
import { moduleOf, pad4 } from '../ui/components/shared';
import type { Actions } from '../ui/dom';
import type { AppContext } from './context';
import type { Playback } from './playback';
import { haptic } from './haptics';
export function libraryActions(app: AppContext, player: Playback): Actions {
  const s = app.state;
  function changed() {
    app.save();
    if (s.screen === 'favorites') app.view.render();
    else app.view.update();
  }
  function removeSong(index: number) {
    const song = s.store.fav.songs.splice(index, 1)[0];
    if (!song) return;
    haptic(s.store.prefs.haptics);
    changed();
    app.toast(C.removed, () => {
      if (
        !s.store.fav.songs.some(
          (item) => item.id === song.id && item.seed === song.seed,
        )
      )
        s.store.fav.songs.splice(
          Math.min(index, s.store.fav.songs.length),
          0,
          song,
        );
      changed();
      app.toast(C.restored);
    });
  }
  return {
    'lib-filter': (el) => {
      s.filter = el.dataset.v!;
      app.view.render();
    },
    'fav-tab': (el) => {
      const value = el.dataset.v;
      if (value === 'songs' || value === 'clips' || value === 'wisdom') {
        s.favoriteTab = value;
        app.view.render();
      }
    },
    'fav-play': (el) => {
      const song = s.store.fav.songs[Number(el.dataset.i)];
      if (song) {
        player.play(song.id, { seed: song.seed });
        app.layers.openPlayer();
      }
    },
    'fav-del': (el) => removeSong(Number(el.dataset.i)),
    'wis-del': (el) => {
      haptic(s.store.prefs.haptics);
      const i = Number(el.dataset.i);
      s.store.fav.wisdom = s.store.fav.wisdom.filter((value) => value !== i);
      changed();
      app.toast(C.removed, () => {
        if (!s.store.fav.wisdom.includes(i)) s.store.fav.wisdom.push(i);
        changed();
        app.toast(C.restored);
      });
    },
    heart: () => {
      const c = s.current;
      if (!c || c.id !== s.selected) return;
      const i = s.store.fav.songs.findIndex(
        (song) => song.id === c.id && song.seed === c.seed,
      );
      if (i >= 0) removeSong(i);
      else {
        haptic(s.store.prefs.haptics);
        s.store.fav.songs.push({ ...c, at: Date.now() });
        changed();
        app.toast(
          formatCopy(c.id === 'cradle' ? A.savedSong : A.savedClip, {
            name: moduleOf(c.id).zh,
            no: pad4(c.seed),
          }),
        );
      }
    },
    'wisdom-save': () => {
      if (!s.store.fav.wisdom.includes(s.wisdomIndex)) {
        haptic(s.store.prefs.haptics);
        s.store.fav.wisdom.push(s.wisdomIndex);
        changed();
        app.toast(A.wisdomSaved);
      } else app.toast(A.wisdomAlready);
    },
  };
}
