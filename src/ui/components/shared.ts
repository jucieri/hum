import { UI_COPY as C, PREFERENCE_OPTIONS } from '../../content/copy';
import { MODS } from '../../content/modules';
import type { Scene, ModuleId } from '../../content/types';
import type { ViewState, Screen } from '../types';
import { UI, icon } from '../icons';
export const moduleOf = (id: ModuleId) => MODS.find((m) => m.id === id)!;
export const pad4 = (value: number) => String(value).padStart(4, '0');
export const mmss = (value: number) => {
  const seconds = Math.max(0, Math.round(value));
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
};
export const backButton = (to: Screen = 'home') =>
  `<button class="round" data-act="go" data-to="${to}" aria-label="${C.back}">${UI.back}</button>`;
export const top = (
  title: string,
  to: Screen = 'home',
  right = '<span></span>',
) => `<div class="sub-top">${backButton(to)}<h1>${title}</h1>${right}</div>`;
export function preference(
  s: ViewState,
  key: keyof typeof PREFERENCE_OPTIONS,
): string {
  return PREFERENCE_OPTIONS[key]
    .map(
      ([value, label]) =>
        `<button type="button" data-act="pref" data-k="${key}" data-v="${value}" aria-pressed="${String(s.store.prefs[key]) === String(value)}">${label}</button>`,
    )
    .join('');
}
export const sceneRow = (scene: Scene) =>
  `<button class="row" data-act="scn" data-id="${scene.id}">${icon(scene.steps[0]!.id)}<div class="row-main"><div class="row-t">${scene.zh}<span class="en">${scene.min} min</span></div><div class="tl">${scene.steps.map((step) => `<i style="flex:${step.min}"></i>`).join('')}</div><div class="row-d">${scene.steps.map((step) => `${moduleOf(step.id).zh} ${step.min} ${C.minute}`).join(' → ')}</div></div><span class="chev">${UI.chev}</span></button>`;
