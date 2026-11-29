import '../src/styles/tokens.css';
import '../src/styles/base.css';
import '../src/styles/components.css';
import './audio-review.css';
import { createEngine } from '../src/audio/engine';
import { MODS } from '../src/content/modules';
import { AUDIO_REVIEW_COPY as COPY } from '../src/content/audio-review-copy';
import { createReference } from './audio-reference';

const reference =
  new URLSearchParams(location.search).get('engine') === 'reference';
const modules = reference ? MODS.filter((m) => m.id !== 'temple') : MODS;
const main = document.querySelector<HTMLElement>('#review')!;
document.title = `${COPY.title} · ${reference ? COPY.reference : COPY.migrated}`;
main.innerHTML = `<h1>${COPY.title}</h1><h2>${reference ? COPY.reference : COPY.migrated}</h2>
<p>${COPY.setup}</p><p>${COPY.instructions}</p>
<nav><a href="?engine=reference" target="_blank" rel="noopener">${COPY.referenceTab}</a>
<a href="?engine=migrated" target="_blank" rel="noopener">${COPY.migratedTab}</a></nav>
<div class="pills">${modules.map((m) => `<button class="pill" data-act="listen" data-id="${m.id}">${m.zh}</button>`).join('')}</div>
<button class="btn" data-act="stop">${COPY.stop}</button><p id="status" role="status">${COPY.stopped}</p>
<p>${COPY.limits}</p><p>${COPY.pending}</p>`;
let stop = () => {};
const status = document.querySelector<HTMLElement>('#status')!;
main.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLElement>('[data-act]');
  if (!button) return;
  stop();
  stop = () => {};
  status.textContent = COPY.stopped;
  const module = modules.find((m) => m.id === button.dataset.id);
  if (!module || button.dataset.act !== 'listen') return;
  try {
    if (reference) {
      const engine = createReference();
      if (!engine.start(module.id, 427)) throw new Error('Audio unavailable');
      stop = () => {
        engine.pause(0.1);
        engine.cur?.stop(0.1);
        setTimeout(() => {
          void engine.ctx?.close();
        }, 550);
      };
    } else {
      const engine = createEngine();
      engine.start(module.id, 427, { phaseOverride: 'afternoon' });
      stop = () => {
        engine.pause(0.1);
        setTimeout(() => engine.dispose(), 550);
      };
    }
    status.textContent = COPY.playing + module.zh;
  } catch {
    stop();
    status.textContent = COPY.error;
  }
});
window.addEventListener('pagehide', () => stop());
