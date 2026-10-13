import type { Store } from './store-types';
import type { ViewState } from '../ui/types';
import { newSeed } from '../audio/rng';
import { createTimer } from './timer';
import { MODS } from '../content/modules';
import type { ModuleId } from '../content/types';
export function createState(store: Store): ViewState {
  return {
    store,
    selected: store.last,
    seeds: Object.fromEntries(
      MODS.map(({ id }) => [id, newSeed(store.seedPrefs[id]?.avoided)]),
    ) as Record<ModuleId, number>,
    current: null,
    playing: false,
    playback: 'idle',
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
    timer: createTimer(),
    scene: null,
    wisdomIndex: 0,
    reduced: false,
    repeatPomo: false,
  };
}
