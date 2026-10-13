import { UI_COPY as C } from '../../content/copy';
import { UI } from '../icons';
import type { ViewState } from '../types';
export function volume(s: ViewState): string {
  const n = Math.round(s.store.prefs.vol * 100);
  return `<h2>${C.volume}</h2><p class="lead">${C.volumeLead}</p><div class="vol-big">${UI.vol}<input type="range" id="volR" min="0" max="100" value="${n}" data-input="vol" aria-label="${C.volume}"><output id="volO">${n}%</output></div>`;
}
