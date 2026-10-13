import { UI_COPY as C } from '../../content/copy';
import { SCN } from '../../content/scenes';
import { sceneRow } from '../components/shared';
export function scenes(): string {
  return `<h2>${C.scenes}</h2><p class="lead">${C.sceneLead}</p><div class="list">${SCN.map(sceneRow).join('')}</div>`;
}
