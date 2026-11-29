import {
  UI_COPY as C,
  LAYERS,
  NO_AMBIENT,
  TEMPLE_LAYERS,
} from '../../content/copy';
import { effectiveMix } from '../../app/mix';
import { moduleOf } from '../components/shared';
import type { ViewState } from '../types';
export function mix(s: ViewState): string {
  const values = effectiveMix(s.store, s.selected, Date.now());
  const rows = s.selected === 'temple' ? TEMPLE_LAYERS : LAYERS;
  return `<h2>${C.mix} · ${moduleOf(s.selected).zh}</h2><p class="lead">${C.mixLead}</p>${rows
    .filter(([key]) => key !== 'amb' || !NO_AMBIENT.includes(s.selected))
    .map(
      ([key, name, description]) =>
        `<div class="mix-row"><div><b style="font-weight:500">${name}</b><small>${description}</small></div><output id="mxo-${key}">${Math.round(values[key] * 100)}%</output><input type="range" id="mix-${key}" min="0" max="150" step="5" value="${Math.round(values[key] * 100)}" data-input="mix" data-layer="${key}" aria-label="${name}"></div>`,
    )
    .join(
      '',
    )}<button class="pill" data-act="mix-reset" style="align-self:flex-start">${C.resetMix}</button>`;
}
