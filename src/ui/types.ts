import type { Store } from '../app/store-types';
import type { Current } from '../audio/types';
import type { ModuleId, SceneId, Feedback } from '../content/types';
import type { PlayerState } from '../app/player';
import type { Timer } from '../app/timer';
import type { SceneRun } from '../app/scenes';
export type Screen =
  | 'home'
  | 'library'
  | 'favorites'
  | 'stats'
  | 'settings'
  | 'onboard';
export type Sheet = 'timer' | 'vol' | 'mix' | 'feedback' | 'scenes' | 'temple';
export interface ViewState {
  store: Store;
  selected: ModuleId;
  seeds: Record<ModuleId, number>;
  current: Current | null;
  playing: boolean;
  playback: PlayerState;
  screen: Screen;
  settingsFrom: Screen;
  playerOpen: boolean;
  sheet: Sheet | null;
  filter: string;
  favoriteTab: 'songs' | 'clips' | 'wisdom';
  onboardingStep: number;
  goals: Set<ModuleId>;
  confirmClear: boolean;
  importOpen: boolean;
  importDraft: string;
  importError: string;
  feedback: { kind: Feedback['kind'] | null; reasons: Set<string> };
  timer: Timer;
  scene: SceneRun | null;
  wisdomIndex: number;
  reduced: boolean;
  repeatPomo: boolean;
}
