import { UI_COPY as C } from '../../content/copy';
import { preference } from '../components/shared';
import type { ViewState } from '../types';
export function timer(s: ViewState): string {
  const on = (n: number) =>
    !s.scene &&
    (n ? s.timer.total === n * 60 && s.timer.left > 0 : s.timer.left <= 0);
  return `<h2>${C.timer}</h2><p class="lead">${C.timerLead}${s.scene ? C.timerSceneExit : ''}</p><div class="pills">${[0, 10, 15, 30, 45, 60, 90].map((n) => `<button class="pill" data-act="timer" data-min="${n}" aria-pressed="${on(n)}">${n ? `${n} ${C.minute}` : C.off}</button>`).join('')}</div><div class="set-row" style="border:0;padding:0"><div>${C.endAt}<small>${C.wakeLead}</small></div><div class="seg">${preference(s, 'timerEnd')}</div></div>`;
}
