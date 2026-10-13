import type { Store } from './store-types';
import type { ViewState } from '../ui/types';
import { newSeed } from '../audio/rng';
export function createState(store: Store): ViewState {
  return {
    store,
    selected: store.last,
    seeds: {
      focus: newSeed(),
      deep: newSeed(),
      relax: newSeed(),
      sleep: newSeed(),
      recovery: newSeed(),
      cradle: newSeed(),
      wobble: newSeed(),
    },
    current: null,
    playing: false,
    screen: 'home',
    settingsFrom: 'home',
    playerOpen: false,
    sheet: null,
    filter: 'all',
    favoriteTab: 'songs',
    onboardingStep: 0,
    goals: new Set(store.prefs.goals),
    confirmClear: false,
    importOpen: false,
    importDraft: '',
    importError: '',
    feedback: { kind: null, reasons: new Set() },
    timer: { total: 0, left: 0 },
    scene: null,
    wisdomIndex: 0,
    reduced: false,
    repeatPomo: false,
  };
}
