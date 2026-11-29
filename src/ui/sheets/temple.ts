import { PREFERENCE_OPTIONS, TEMPLE_COPY as T } from '../../content/copy';
import type { ViewState } from '../types';

/* 晨钟's panel: where the 早课 comes from, and how often. The three distances sit under a line that
   runs from you to the hall; the hall stands over the chosen one. */
const HALL =
  '<svg viewBox="0 0 24 18" width="26" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 6.5Q5 6 7 3.5h10Q19 6 22.5 6.5"/><path d="M5 7v8M19 7v8M2.5 15.5h19M9.5 15.5v-4.5h5v4.5"/></svg>';
function choices(
  s: ViewState,
  key: 'templeDistance' | 'templeService',
  marker = false,
): string {
  return PREFERENCE_OPTIONS[key]
    .map(([value, label]) => {
      const on = s.store.prefs[key] === value;
      return `<div class="tp-cell">${marker ? `<span class="tp-mark" aria-hidden="true">${on ? HALL : '<i></i>'}</span>` : ''}<button type="button" data-act="pref" data-k="${key}" data-v="${value}" aria-pressed="${on}">${label}</button></div>`;
    })
    .join('');
}
export function temple(s: ViewState): string {
  return `<h2>${T.title}</h2><p class="lead">${T.lead}</p>
  <section class="tp-sec" aria-labelledby="tp-d"><div><b id="tp-d">${T.distance}</b><small>${T.distanceLead}</small></div><div class="tp-track" role="group" aria-labelledby="tp-d"><span class="tp-you" aria-hidden="true"></span>${choices(s, 'templeDistance', true)}</div></section>
  <section class="tp-sec" aria-labelledby="tp-s"><div><b id="tp-s">${T.service}</b><small>${T.serviceLead}</small></div><div class="tp-row" role="group" aria-labelledby="tp-s">${choices(s, 'templeService')}</div></section>
  <p class="tp-note">${T.synthNote}</p>`;
}
