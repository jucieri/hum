import { COPY, UI_COPY as C, HINTS, formatCopy } from '../../content/copy';
import { MODS } from '../../content/modules';
import { SCN } from '../../content/scenes';
import { dayKey, minutesOn } from '../../app/store';
import { brand, icon, UI } from '../icons';
import type { ViewState } from '../types';
export function home(s: ViewState): string {
  const today = Math.floor(minutesOn(s.store, dayKey(new Date()))),
    count = s.store.fav.songs.length + s.store.fav.wisdom.length;
  // Every soundscape is in the row (it scrolls sideways); the ones picked in onboarding come first.
  const core = [...MODS].sort(
    (a, b) =>
      Number(s.store.prefs.goals.includes(b.id)) -
      Number(s.store.prefs.goals.includes(a.id)),
  );
  return `<header class="top"><div class="mark" id="mark">${brand()}hum</div><div class="top-r"><div class="chip" id="clock"></div><button class="ring" data-act="go" data-to="stats" aria-label="${C.todayStats}"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" fill="none" stroke="var(--line-2)" stroke-width="1.5"/><circle id="ringFg" cx="22" cy="22" r="20" fill="none" stroke="var(--fg)" stroke-width="2" stroke-linecap="round" stroke-dasharray="0 126" transform="rotate(-90 22 22)"/></svg><b id="ringN">${today}</b></button></div></header>
  <section class="hello"><h1 id="greet"></h1><p>${COPY['home.lead']}</p></section>
  <section><form class="ask" id="askForm" autocomplete="off"><input id="ask" type="text" placeholder="${COPY['home.ask.placeholder']}" aria-label="${C.askLabel}"><button type="submit" aria-label="${C.askAction}" id="askGo">${UI.arrow}</button></form><div class="hints" id="hints">${HINTS.map((hint) => `<button class="hint" type="button" data-act="hint">${hint}</button>`).join('')}</div></section>
  <section><div class="sec-h"><h2>${C.soundscapes}</h2><button class="link" data-act="go" data-to="library">${C.all}<span>${UI.chev}</span></button></div><div class="dials" id="dials">${core.map((m) => `<button class="dial" data-act="play-open" data-id="${m.id}" aria-label="${C.play}${m.zh}">${icon(m.id)}<span>${m.zh}</span></button>`).join('')}</div></section>
  <section><div class="sec-h"><h2>${C.special}</h2><span class="en">Generative</span></div><div class="special" id="special">${MODS.filter(
    (m) => m.special,
  )
    .map(
      (m) =>
        `<button class="card" data-act="play-open" data-id="${m.id}"><div class="card-top">${icon(m.id)}<span class="tag">${m.tag}</span></div><div><div class="card-nm">${m.zh}<span class="en">${m.en}</span></div><p>${m.short}</p></div></button>`,
    )
    .join('')}</div></section>
  <section><div class="sec-h"><h2>${C.scenes}</h2><span class="en">Programs</span></div><div class="scns" id="scns">${SCN.map((scene) => `<button class="scn" data-act="scn" data-id="${scene.id}">${icon(scene.steps[0]!.id)}<span class="stack"><b>${scene.zh}</b><span class="sub">${scene.min} ${C.minute}</span></span></button>`).join('')}</div></section>
  <section><div class="sec-h"><h2>${C.yours}</h2></div><div class="list" id="mine">${[
    [
      'favorites',
      icon('heart'),
      C.favorites,
      count ? formatCopy(C.savedCount, { n: count }) : C.notYet,
    ],
    ['stats', icon('bars'), C.stats, formatCopy(C.todayMinutes, { n: today })],
    ['settings', `<span class="ic-wrap">${UI.gear}</span>`, C.settings, ''],
  ]
    .map(
      ([to, image, title, end]) =>
        `<button class="row" data-act="go" data-to="${to}">${image}<div class="row-main"><div class="row-t">${title}</div></div><span class="row-end" id="mine-${to}">${end}</span><span class="chev">${UI.chev}</span></button>`,
    )
    .join('')}</div></section>`;
}
