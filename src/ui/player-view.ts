import { phaseOf } from '../audio/phase';
import { UI_COPY as C, formatCopy } from '../content/copy';
import { ACTION_COPY as A } from '../content/action-copy';
import { WISDOM } from '../content/wisdom';
import { $, $$, text, html } from './dom';
import { moduleOf, pad4 } from './components/shared';
import { icon, UI } from './icons';
import type { ViewState } from './types';
export function centerCarousel(s: ViewState, smooth = false): void {
  const car = $('#carousel'),
    item = car.querySelector<HTMLElement>(`[data-id="${s.selected}"]`);
  if (item)
    car.scrollTo({
      left: item.offsetLeft - (car.clientWidth - item.offsetWidth) / 2,
      behavior: smooth && !s.reduced ? 'smooth' : 'auto',
    });
}
export function playerView(s: ViewState): void {
  const selectedBefore = document
    .querySelector('.c-item[aria-current="true"]')
    ?.getAttribute('data-id');
  const m = moduleOf(s.selected),
    ph = phaseOf(),
    c = s.current?.id === s.selected ? s.current : null;
  document.body.classList.toggle('is-playing', s.playing);
  html('#mIcon', icon(s.selected));
  text('#mNm', m.zh);
  for (const id of ['mPlay', 'pPlay']) {
    html(`#${id}`, s.playing ? UI.pause : UI.play);
    $(`#${id}`).setAttribute('aria-label', s.playing ? C.pause : C.play);
  }
  $$('.dial[data-id],.card[data-id],.c-item[data-id]').forEach((b) =>
    b.setAttribute('aria-current', String(b.dataset.id === s.selected)),
  );
  text('#pEn', m.en);
  text('#pTitle', m.zh);
  text('#pSub', `${ph.zh} · ${ph.line}`);
  text(
    '#pMeta',
    c
      ? `${s.selected === 'cradle' ? formatCopy(C.songNumber, { no: pad4(c.seed) }) : '#' + pad4(c.seed)} · ${c.key} · ${c.bpm} BPM`
      : A.generated,
  );
  text('#pDesc', m.desc);
  $('#pRegen').setAttribute(
    'aria-label',
    s.selected === 'cradle' ? C.regenerateCradle : C.regenerate,
  );
  const saved = Boolean(
    c &&
      s.store.fav.songs.some(
        (song) => song.id === c.id && song.seed === c.seed,
      ),
  );
  html('#pHeart', saved ? UI.heartOn : UI.heart);
  $('#pHeart').setAttribute('aria-pressed', String(saved));
  $<HTMLButtonElement>('#pHeart').disabled = !c;
  $('#cTemple').hidden = s.selected !== 'temple';
  $('.p-chips').classList.toggle('four', s.selected === 'temple');
  const wisdom = $('#wisdom');
  wisdom.hidden = s.selected !== 'wobble';
  text('#wisdom', WISDOM[s.wisdomIndex] ?? '');
  wisdom.setAttribute(
    'aria-label',
    formatCopy(C.saveWisdom, { text: wisdom.textContent ?? '' }),
  );
  if (s.playerOpen && selectedBefore !== s.selected) centerCarousel(s, true);
}
