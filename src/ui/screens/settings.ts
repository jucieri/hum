import { UI_COPY as C, SETTINGS_COPY as S } from '../../content/copy';
import { UI } from '../icons';
import { credits } from '../components/credits';
import { escapeHtml } from '../dom';
import { top, preference } from '../components/shared';
import type { ViewState } from '../types';
const row = (title: string, description: string, control = '') =>
  `<div class="set-row"><div>${title}${description ? `<small>${description}</small>` : ''}</div>${control}</div>`;
export function settings(s: ViewState): string {
  const segment = (key: Parameters<typeof preference>[1]) =>
    `<div class="seg">${preference(s, key)}</div>`;
  return `${top(C.settings, s.settingsFrom)}<div class="group"><h3>${S.playback}</h3>${row(S.defaultTimer, S.defaultTimerLead, segment('defTimer'))}${row(S.timerEnd, S.timerEndLead, segment('timerEnd'))}${row(S.quality, S.qualityLead, segment('quality'))}</div>
  <div class="group"><h3>${S.interface}</h3>${row(S.motion, '', segment('motion'))}${row(S.haptics, S.hapticsLead, `<button class="switch" role="switch" data-act="pref-toggle" data-k="haptics" aria-checked="${s.store.prefs.haptics}" aria-label="${S.haptics}"></button>`)}</div>
  <div class="group"><h3>${S.data}</h3>${row(S.export, S.exportLead, `<button class="pill" data-act="export">${S.copy}</button>`)}
  ${row(C.importTitle, C.importLead, `<button class="pill" data-act="import-open" aria-expanded="${s.importOpen}">${C.importTitle}</button>`)}
  ${s.importOpen ? `<div class="import-form"><label for="import-data">${C.importLabel}</label><textarea id="import-data" data-input="import" spellcheck="false">${escapeHtml(s.importDraft)}</textarea><p role="alert">${s.importError}</p><div class="pills"><button class="pill" data-act="import-submit">${C.importAction}</button><button class="pill" data-act="import-close">${C.cancel}</button></div></div>` : ''}
  ${row(S.clear, S.clearLead, s.confirmClear ? `<div class="confirm"><button class="pill" data-act="clear-no">${C.cancel}</button><button class="pill" data-act="clear-yes" aria-pressed="true">${S.confirmClear}</button></div>` : `<button class="pill" data-act="clear-ask">${S.clearAction}</button>`)}</div>
  <div class="group"><h3>${S.about}</h3>${row(S.version, '', `<span class="row-end">${S.versionValue}</span>`)}${row(S.privacy, S.privacyLead)}${credits()}<button class="set-row" data-act="ob-again"><div>${S.onboardingAgain}</div><span class="chev">${UI.chev}</span></button></div>`;
}
