import { UI_COPY as C, GOALS, PHASES, formatCopy } from '../../content/copy';
import { phaseOf } from '../../audio/phase';
import { icon } from '../icons';
import type { ViewState } from '../types';
export function onboarding(s: ViewState): string {
  const phase = phaseOf();
  const bodies = [
    `<h1>${C.goalsTitle}</h1><p>${C.goalsBody}</p><div class="pills">${GOALS.map(([id, label]) => `<button class="goal" data-act="goal" data-id="${id}" aria-pressed="${s.goals.has(id)}">${icon(id)}<span>${label}</span></button>`).join('')}</div>`,
    `<h1>${C.earsTitle}</h1><p>${C.earsBody}</p><div class="ears"><button class="ear" data-act="ear" data-p="-1"><b>${C.left}</b><small>LEFT</small></button><button class="ear" data-act="ear" data-p="1"><b>${C.right}</b><small>RIGHT</small></button></div><p class="note" style="text-align:center">${C.earsNote}</p>`,
    `<h1>${C.phaseTitle}</h1><p>${formatCopy(C.phaseBody, { phase: phase.zh })}</p><div class="list">${PHASES.map((p, i) => `<div class="row phase-row ${i === phase.i ? 'now' : ''}"><div class="row-main"><div class="row-t">${p[0]} · ${p[2]}<span class="en">${p[1]}</span></div><div class="row-d">${p[3]}</div></div>${i === phase.i ? `<span class="chip">${C.now}</span>` : ''}</div>`).join('')}</div>`,
  ];
  return `<div class="ob"><div class="ob-top"><div class="dots" role="img" aria-label="${formatCopy(C.onboardingStep, { n: s.onboardingStep + 1 })}">${[0, 1, 2].map((i) => `<i class="${i === s.onboardingStep ? 'on' : ''}"></i>`).join('')}</div><button class="link" data-act="ob-done">${C.skip}</button></div><div class="ob-body">${bodies[s.onboardingStep]}</div><div class="ob-foot"><button class="btn" data-act="ob-next">${s.onboardingStep === 2 ? C.start : C.next}</button>${s.onboardingStep ? `<button class="link" style="align-self:center;padding:8px" data-act="ob-prev">${C.previous}</button>` : ''}</div></div>`;
}
