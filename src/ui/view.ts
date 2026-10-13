import { $, $$ } from './dom';
import { home } from './screens/home';
import { library } from './screens/library';
import { favorites } from './screens/favorites';
import { stats } from './screens/stats';
import { settings } from './screens/settings';
import { onboarding } from './screens/onboarding';
import { playerView } from './player-view';
import { live } from './live';
import type { Screen, ViewState } from './types';
const screens = {
  home,
  library,
  favorites,
  stats,
  settings,
  onboard: onboarding,
};
export function createView(s: ViewState) {
  function update() {
    playerView(s);
    live(s);
  }
  function render() {
    const focused = document.activeElement;
    const selector =
      focused instanceof HTMLElement && focused.dataset.act
        ? `[data-act="${focused.dataset.act}"]${Object.entries(focused.dataset)
            .filter(([key]) => key !== 'act')
            .map(([key, value]) => `[data-${key}="${CSS.escape(value ?? '')}"]`)
            .join('')}`
        : '';
    const section = $(`[data-screen="${s.screen}"]`);
    const restore = focused instanceof Node && section.contains(focused);
    section.innerHTML = screens[s.screen](s);
    if (restore && selector)
      section
        .querySelector<HTMLElement>(selector)
        ?.focus({ preventScroll: true });
    update();
  }
  function show(name: Screen) {
    if (name === 'settings' && s.screen !== 'settings')
      s.settingsFrom = s.screen === 'stats' ? 'stats' : 'home';
    if (name !== 'settings') s.confirmClear = false;
    s.screen = name;
    $$('.screen').forEach((node) => {
      node.hidden = node.dataset.screen !== name;
    });
    $('#dock').hidden = name === 'onboard';
    render();
    window.scrollTo(0, 0);
  }
  return { render, update, show };
}
