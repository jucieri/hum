import { UI_COPY as C, FB_REASONS, FEEDBACK_KINDS } from '../../content/copy';
import { FACE } from '../icons';
import { moduleOf, pad4 } from '../components/shared';
import type { ViewState } from '../types';
import { deriveBias } from '../../audio/bias';
export function feedback(s: ViewState): string {
  const current = s.current?.id === s.selected ? s.current : null;
  const bias = deriveBias(s.store.feedback, s.selected, Date.now());
  const adjusted =
    bias.density !== 1 ||
    bias.tempo !== 1 ||
    bias.bright !== 1 ||
    Object.values(bias.mix).some((value) => value !== 0);
  return `<h2>${C.feedbackTitle}</h2><p class="lead">${moduleOf(s.selected).zh}${current ? ' #' + pad4(current.seed) : ''}${adjusted ? `。${C.feedbackAdjusted}` : C.feedbackLead}</p><div class="faces">${FEEDBACK_KINDS.map(([key, label]) => `<button class="face" data-act="fb-kind" data-k="${key}" aria-pressed="${s.feedback.kind === key}">${FACE[key]}<span>${label}</span></button>`).join('')}</div><div class="pills">${FB_REASONS.map(([key, label]) => `<button class="pill" data-act="fb-reason" data-k="${key}" aria-pressed="${s.feedback.reasons.has(key)}">${label}</button>`).join('')}</div><button class="btn" data-act="fb-submit" ${s.feedback.kind ? '' : 'disabled'}>${C.submit}</button>`;
}
