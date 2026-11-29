import { UI_COPY as C, PREFERENCE_OPTIONS } from '../content/copy';
import { ACTION_COPY as A } from '../content/action-copy';
import type { Actions } from '../ui/dom';
import { $ } from '../ui/dom';
import { defaults, STORAGE_KEY } from './store';
import { importData } from './import';
import { readPreferences } from './store-validate';
import type { AppContext } from './context';
import { createState } from './state';
export function settingsActions(app: AppContext): Actions {
  const s = app.state;
  function render() {
    app.view.render();
    app.layers.refreshSheet();
  }
  return {
    pref: (el) => {
      const key = el.dataset.k as keyof typeof PREFERENCE_OPTIONS;
      const option = PREFERENCE_OPTIONS[key]?.find(
        ([value]) => String(value) === el.dataset.v,
      );
      if (!option) return;
      s.store.prefs = readPreferences(
        { ...s.store.prefs, [key]: option[0] },
        s.store.prefs,
      );
      app.save();
      app.motion();
      app.engine.setQuality(s.store.prefs.quality);
      // 晨钟's two settings act on the running module at once (only 晨钟 listens).
      if (key === 'templeDistance')
        app.engine.control('distance', s.store.prefs.templeDistance);
      if (key === 'templeService')
        app.engine.control('service', s.store.prefs.templeService);
      render();
    },
    'pref-toggle': () => {
      s.store.prefs.haptics = !s.store.prefs.haptics;
      app.save();
      render();
    },
    export: async () => {
      try {
        await navigator.clipboard.writeText(JSON.stringify(s.store, null, 2));
        app.toast(A.copied);
      } catch {
        app.toast(A.copyFailed);
      }
    },
    'import-open': () => {
      s.importOpen = true;
      app.view.render();
      $('#import-data').focus();
    },
    'import-close': () => {
      s.importOpen = false;
      app.view.render();
      $('[data-act="import-open"]').focus();
    },
    'import-submit': () => {
      const merged = importData(s.store, s.importDraft);
      if (!merged) {
        s.importError = C.importError;
        app.view.render();
        return;
      }
      s.store = merged;
      app.save();
      s.importOpen = false;
      s.importDraft = '';
      s.importError = '';
      app.view.render();
      $('[data-act="import-open"]').focus();
      app.toast(C.importSuccess);
    },
    'clear-ask': () => {
      s.confirmClear = true;
      render();
      $('[data-act="clear-no"]').focus();
    },
    'clear-no': () => {
      s.confirmClear = false;
      render();
      $('[data-act="clear-ask"]').focus();
    },
    'clear-yes': () => {
      app.engine.pause();
      app.layers.closePlayer();
      Object.assign(s, createState(defaults()));
      app.flush();
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        /* Storage may be unavailable. */
      }
      app.motion();
      app.engine.setVolume(s.store.prefs.vol);
      app.engine.setQuality(s.store.prefs.quality);
      app.go('onboard');
      app.toast(A.cleared);
    },
    'ob-again': () => {
      s.store.prefs.onboarded = false;
      s.onboardingStep = 0;
      app.save();
      app.go('onboard');
    },
  };
}
