import { UI_COPY as C, WEEKDAYS, formatCopy } from '../../content/copy';
import { dayKey, minutesOn, streak } from '../../app/store';
import { isModuleId } from '../../app/store-validate';
import { UI } from '../icons';
import { top, moduleOf } from '../components/shared';
import type { ViewState } from '../types';
export function stats(s: ViewState): string {
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = new Date();
    day.setDate(day.getDate() - 6 + i);
    return day;
  });
  const values = days.map((day) => Math.floor(minutesOn(s.store, dayKey(day))));
  const maximum = Math.max(60, ...values),
    continuous = streak(s.store);
  const per = Object.entries(s.store.stats[dayKey(new Date())] ?? {})
    .filter(([, seconds]) => seconds >= 60)
    .sort((a, b) => b[1] - a[1]);
  return `${top(C.stats, 'home', `<button class="round" data-act="go" data-to="settings" aria-label="${C.settings}">${UI.gear}</button>`)}
  <section><div class="big"><b>${values[6]}</b><span>${C.minute}</span></div><p class="muted" style="margin:6px 0 0">${C.listenedToday}${continuous > 1 ? formatCopy(C.streak, { n: continuous }) : ''}</p></section>
  ${per.length ? `<div class="pills">${per.map(([id, seconds]) => (isModuleId(id) ? `<span class="pill">${moduleOf(id).zh}<span class="en">${Math.floor(seconds / 60)} min</span></span>` : '')).join('')}</div>` : `<p class="note">${C.statsEmpty}</p>`}
  <section><div class="sec-h"><h2>${C.recentWeek}</h2><span class="en">Minutes</span></div><div class="bars">${days.map((day, i) => `<div class="bar ${i === 6 ? 'today' : ''}"><em>${values[i] || ''}</em><i style="height:${Math.max(4, (values[i]! / maximum) * 100).toFixed(1)}%"></i><span>${i === 6 ? C.todayShort : WEEKDAYS[day.getDay()]}</span></div>`).join('')}</div></section><p class="note">${C.statsLocal}</p>`;
}
