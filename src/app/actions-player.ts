import type { Actions } from '../ui/dom';
import { $ } from '../ui/dom';
import { UI_COPY as C, LAYERS, formatCopy } from '../content/copy';
import { ACTION_COPY as A } from '../content/action-copy';
import { SCN } from '../content/scenes';
import { isModuleId } from './store-validate';
import { capLists, mixOf } from './store';
import { effectiveMix } from './mix';
import type { AppContext } from './context';
import type { Playback } from './playback';
import type { Sheet } from '../ui/types';
export function playerActions(app: AppContext, player: Playback): Actions {
  const s = app.state;
  return {
    'repeat-pomo': () => {
      s.repeatPomo = !s.repeatPomo;
      app.layers.refreshSheet();
    },
    'play-open': (el) => {
      if (isModuleId(el.dataset.id)) {
        player.play(el.dataset.id);
        app.layers.openPlayer();
      }
    },
    'open-player': () => app.layers.openPlayer(),
    'close-player': () => app.layers.closePlayer(),
    'close-sheet': () => app.layers.closeSheet(),
    toggle: () => player.toggle(),
    carousel: (el) => {
      if (isModuleId(el.dataset.id)) player.play(el.dataset.id);
    },
    regen: () => {
      if (player.play(s.selected, { regen: true }))
        app.toast(
          s.selected === 'cradle'
            ? formatCopy(A.composed, {
                no: String(s.seeds.cradle).padStart(4, '0'),
              })
            : A.changed,
        );
    },
    info: () => {
      const desc = $('#pDesc');
      desc.hidden = !desc.hidden;
      $('#pInfo').setAttribute('aria-expanded', String(!desc.hidden));
    },
    sheet: (el) => {
      if (
        ['timer', 'vol', 'mix', 'feedback', 'scenes', 'temple'].includes(
          el.dataset.name ?? '',
        )
      )
        app.layers.openSheet(el.dataset.name as Sheet);
    },
    timer: (el) => {
      player.setTimer(Number(el.dataset.min));
      app.layers.refreshSheet();
    },
    scn: (el) => {
      const scene = SCN.find((item) => item.id === el.dataset.id);
      if (scene) {
        app.layers.closeSheet();
        player.startScene(scene.id);
        app.layers.openPlayer();
      }
    },
    'mix-reset': () => {
      delete s.store.mix[s.selected];
      const automatic = effectiveMix(s.store, s.selected, Date.now());
      LAYERS.forEach(([layer]) => app.engine.setMix(layer, automatic[layer]));
      app.save();
      app.layers.refreshSheet();
    },
    'fb-kind': (el) => {
      const kind = el.dataset.k;
      if (kind === 'like' || kind === 'meh' || kind === 'dislike') {
        s.feedback.kind = kind;
        app.layers.refreshSheet();
      }
    },
    'fb-reason': (el) => {
      const key = el.dataset.k!;
      if (s.feedback.reasons.has(key)) s.feedback.reasons.delete(key);
      else s.feedback.reasons.add(key);
      app.layers.refreshSheet();
    },
    'fb-submit': () => {
      if (!s.feedback.kind) return;
      s.store.feedback.push({
        id: s.selected,
        seed: s.current?.id === s.selected ? s.current.seed : null,
        kind: s.feedback.kind,
        reasons: [...s.feedback.reasons],
        at: Date.now(),
      });
      capLists(s.store);
      s.feedback = { kind: null, reasons: new Set() };
      app.save();
      app.layers.closeSheet();
      app.toast(A.feedback);
    },
  };
}
export function playerInputs(app: AppContext): Actions {
  const s = app.state;
  return {
    vol: (el) => {
      const value = Number((el as HTMLInputElement).value);
      s.store.prefs.vol = value / 100;
      app.engine.setVolume(value / 100);
      $('#volO').textContent = `${value}%`;
      app.view.update();
      app.save();
    },
    mix: (el) => {
      const layer = LAYERS.find(([key]) => key === el.dataset.layer)?.[0];
      if (!layer) return;
      const value = Number((el as HTMLInputElement).value) / 100;
      s.store.mix[s.selected] = {
        ...s.store.mix[s.selected],
        [layer]: value,
      };
      app.engine.setMix(layer, value);
      $(`#mxo-${layer}`).textContent = `${Math.round(value * 100)}%`;
      app.save();
    },
    import: (el) => {
      s.importDraft = (el as HTMLTextAreaElement).value;
      s.importError = '';
    },
  };
}
