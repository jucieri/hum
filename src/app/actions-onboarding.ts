import type { Actions } from '../ui/dom';
import { isModuleId } from './store-validate';
import { ACTION_COPY } from '../content/action-copy';
import type { AppContext } from './context';
export function onboardingActions(app: AppContext): Actions {
  const s = app.state;
  function finish() {
    s.store.prefs.onboarded = true;
    s.store.prefs.goals = [...s.goals];
    if (s.store.prefs.goals[0]) s.selected = s.store.prefs.goals[0];
    app.flush();
    s.onboardingStep = 0;
    app.go('home');
  }
  return {
    goal: (el) => {
      const id = el.dataset.id;
      if (!isModuleId(id)) return;
      if (s.goals.has(id)) s.goals.delete(id);
      else s.goals.add(id);
      el.setAttribute('aria-pressed', String(s.goals.has(id)));
    },
    ear: (el) => {
      try {
        app.engine.test(Number(el.dataset.p));
        el.classList.remove('ping');
        void el.offsetWidth;
        el.classList.add('ping');
      } catch {
        app.toast(ACTION_COPY.audioFailed);
      }
    },
    'ob-next': () => {
      if (s.onboardingStep < 2) {
        s.onboardingStep++;
        app.view.render();
      } else finish();
    },
    'ob-prev': () => {
      s.onboardingStep = Math.max(0, s.onboardingStep - 1);
      app.view.render();
    },
    'ob-done': () => finish(),
  };
}
