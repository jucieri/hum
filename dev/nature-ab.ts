import '../src/styles/tokens.css';
import '../src/styles/base.css';
import '../src/styles/components.css';
import './audio-review.css';
import { createEngine } from '../src/audio/engine';
import { NATURE_COPY as C } from '../src/content/nature-copy';
const main = document.querySelector<HTMLElement>('#review')!;
main.innerHTML = `<h1>${C.title}</h1><p>${C.instructions}</p><p>${C.warning}</p>${(['recovery', 'relax'] as const).map((id) => `<h2>${C[id]}</h2><div class="pills">${(['synthetic', 'recorded'] as const).map((version) => `<button class="pill" data-act="listen" data-id="${id}" data-version="${version}">${C[version]}</button>`).join('')}</div>`).join('')}<button class="btn" data-act="stop">${C.stop}</button><p id="status" role="status">${C.stopped}</p>`;
const status = main.querySelector<HTMLElement>('#status')!;
let engine: ReturnType<typeof createEngine> | undefined;
let generation = 0;
main.addEventListener('click', async (event) => {
  const button = (event.target as Element).closest<HTMLElement>('[data-act]');
  if (!button) return;
  const token = ++generation;
  const previous = engine;
  previous?.pause(0.1);
  if (previous) setTimeout(() => previous.dispose(), 550);
  engine = undefined;
  status.textContent = C.stopped;
  const id = button.dataset.id;
  if (id !== 'recovery' && id !== 'relax') return;
  const recorded = button.dataset.version === 'recorded';
  const context = new AudioContext();
  void context.resume();
  try {
    let buffer: AudioBuffer | undefined;
    if (recorded) {
      status.textContent = C.loading;
      // QUESTION(Q18): The rejected sea candidate is only available in this local diagnostic page.
      const url =
        id === 'relax' ? '/assets-src/sea-a.m4a' : '/audio/rain-a.m4a';
      try {
        const response = await fetch(url);
        if (response.ok)
          buffer = await context.decodeAudioData(await response.arrayBuffer());
      } catch {
        /* Keep the original synthesis available offline. */
      }
    }
    if (token !== generation) {
      await context.close();
      return;
    }
    engine = createEngine({
      context,
      recorded: recorded && Boolean(buffer),
      recordings: { [id === 'relax' ? 'sea-a' : 'rain-a']: buffer },
    });
    engine.start(id, 427, { phaseOverride: 'afternoon' });
    status.textContent =
      recorded && !buffer
        ? C.unavailable
        : `${C.playing}${C[id]} · ${recorded ? C.recorded : C.synthetic}`;
  } catch {
    await context.close();
    status.textContent = C.error;
  }
});
window.addEventListener('pagehide', () => {
  generation++;
  engine?.dispose();
});
