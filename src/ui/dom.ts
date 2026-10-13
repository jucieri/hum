export const $ = <T extends HTMLElement = HTMLElement>(selector: string): T => {
  const node = document.querySelector<T>(selector);
  if (!node) throw new Error(`Missing element: ${selector}`);
  return node;
};
export const $$ = <T extends HTMLElement = HTMLElement>(
  selector: string,
): T[] => [...document.querySelectorAll<T>(selector)];
export const escapeHtml = (value: string | number): string =>
  String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        character
      ]!,
  );
export type Action = (
  element: HTMLElement,
  event: Event,
) => void | Promise<void>;
export type Actions = Record<string, Action>;
export function delegate(actions: Actions, inputs: Actions): () => void {
  const click = (event: Event) => {
    const element =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>('[data-act]')
        : null;
    if (!element || element.hasAttribute('disabled')) return;
    const action = actions[element.dataset.act ?? ''];
    if (action) {
      event.preventDefault();
      void action(element, event);
    }
  };
  const input = (event: Event) => {
    const element = event.target;
    if (element instanceof HTMLElement)
      void inputs[element.dataset.input ?? '']?.(element, event);
  };
  document.addEventListener('click', click);
  document.addEventListener('input', input);
  return () => {
    document.removeEventListener('click', click);
    document.removeEventListener('input', input);
  };
}
export function text(selector: string, value: string | number): void {
  const node = document.querySelector(selector);
  if (node && node.textContent !== String(value))
    node.textContent = String(value);
}
export function html(selector: string, value: string): void {
  const node = document.querySelector(selector);
  if (node && node.innerHTML !== value) node.innerHTML = value;
}
export function setInert(player: boolean, sheet: boolean): void {
  $('#app').inert = player || sheet;
  $('#dock').inert = player || sheet;
  $('#player').inert = !player || sheet;
  $('#sheetLayer').inert = !sheet;
}
