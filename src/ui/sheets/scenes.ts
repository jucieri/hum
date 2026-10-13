import { UI_COPY as C } from '../../content/copy';
import { SCN } from '../../content/scenes';
import { sceneRow } from '../components/shared';
import type { ViewState } from '../types';
export function scenes(s: ViewState): string {
  return `<h2>${C.scenes}</h2><p class="lead">${C.sceneLead}</p><div class="list">${SCN.map((scene) => sceneRow(scene) + (scene.id === 'pomo' ? `<div class="set-row repeat-row"><div>${C.repeatPomo}</div><button class="switch" role="switch" data-act="repeat-pomo" aria-label="${C.repeatPomo}" aria-checked="${s.repeatPomo}"></button></div>` : '')).join('')}</div>`;
}
