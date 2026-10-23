import { CREDITS, CREDITS_COPY as C } from '../../content/credits';
import { UI } from '../icons';
export function credits(): string {
  const content =
    import.meta.env.MODE === 'single'
      ? `<p>${C.empty}</p>`
      : CREDITS.map(
          (item) =>
            `<p>${item.title}<small>${item.author}</small><a href="${item.url}" target="_blank" rel="noopener noreferrer">${C.source} · <span>${item.source}</span></a><a href="${item.licenseUrl}" target="_blank" rel="noopener noreferrer">${C.license} · <span>${item.license}</span></a></p>`,
        ).join('');
  return `<details class="sound-credits"><summary class="set-row">${C.title}<span class="chev">${UI.chev}</span></summary><div class="credit-lines">${content}</div></details>`;
}
