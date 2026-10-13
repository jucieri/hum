import { UI_COPY as C, FAVORITE_TABS, formatCopy } from '../../content/copy';
import { WISDOM } from '../../content/wisdom';
import { icon, UI } from '../icons';
import { escapeHtml } from '../dom';
import { top, moduleOf, pad4 } from '../components/shared';
import type { ViewState } from '../types';
const empty = (image: string, heading: string, body: string) =>
  `<div class="empty">${icon(image)}<b>${heading}</b><p>${body}</p></div>`;
export function favorites(s: ViewState): string {
  let body: string;
  if (s.favoriteTab === 'wisdom')
    body = s.store.fav.wisdom.length
      ? `<div class="list">${s.store.fav.wisdom.map((i) => `<div class="row"><div class="row-main"><div class="row-t">${WISDOM[i]}</div></div><button class="round" data-act="wis-del" data-i="${i}" aria-label="${C.remove}">${UI.x}</button></div>`).join('')}</div>`
      : empty('wobble', C.emptyWisdom, C.emptyWisdomBody);
  else {
    const wantCradle = s.favoriteTab === 'songs';
    const items = s.store.fav.songs
      .map((song, index) => ({ ...song, index }))
      .filter((song) => (song.id === 'cradle') === wantCradle)
      .reverse();
    body = items.length
      ? `<div class="list">${items
          .map((song) => {
            const date = new Date(song.at),
              label =
                song.id === 'cradle'
                  ? formatCopy(C.songNumber, { no: pad4(song.seed) })
                  : `${moduleOf(song.id).zh} #${pad4(song.seed)}`;
            return `<div class="row">${icon(song.id)}<div class="row-main"><div class="row-t">${label}</div><div class="row-d">${escapeHtml(song.key)} · ${song.bpm} BPM</div><div class="row-d">${formatCopy(C.savedOn, { date: formatCopy(C.shortDate, { month: date.getMonth() + 1, day: date.getDate() }) })}</div></div><button class="round" data-act="fav-play" data-i="${song.index}" aria-label="${C.play}">${UI.play}</button><button class="round" data-act="fav-del" data-i="${song.index}" aria-label="${C.remove}">${UI.x}</button></div>`;
          })
          .join('')}</div>`
      : empty(
          wantCradle ? 'cradle' : 'heart',
          wantCradle ? C.emptyCradle : C.emptyClips,
          C.emptySongsBody,
        );
  }
  return `${top(C.favorites)}<div class="seg" role="group" aria-label="${C.category}">${FAVORITE_TABS.map(([value, label]) => `<button type="button" data-act="fav-tab" data-v="${value}" aria-pressed="${s.favoriteTab === value}">${label}</button>`).join('')}</div>${body}`;
}
