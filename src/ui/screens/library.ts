import { UI_COPY as C, FILTERS } from '../../content/copy';
import { MODS } from '../../content/modules';
import { SCN } from '../../content/scenes';
import type { ViewState } from '../types';
import { icon, UI } from '../icons';
import { top, sceneRow } from '../components/shared';
export function library(s: ViewState): string {
  const list = MODS.filter(
    (m) => s.filter === 'all' || m.cat.includes(s.filter),
  );
  return `${top(C.allSoundscapes)}<div class="seg" role="group" aria-label="${C.filter}">${FILTERS.map(([value, label]) => `<button type="button" data-act="lib-filter" data-v="${value}" aria-pressed="${s.filter === value}">${label}</button>`).join('')}</div>
  <div class="list">${list.map((m) => `<div class="row">${icon(m.id)}<div class="row-main"><div class="row-t">${m.zh}<span class="en">${m.en}</span></div><div class="row-d">${m.short}</div><div class="row-d">${C.suggested} ${m.span}</div></div><button class="round" data-act="play-open" data-id="${m.id}" aria-label="${C.play}${m.zh}">${UI.play}</button></div>`).join('')}</div>
  <section><div class="sec-h"><h2>${C.scenes}</h2><span class="en">Programs</span></div><div class="list">${SCN.map(sceneRow).join('')}</div></section>`;
}
