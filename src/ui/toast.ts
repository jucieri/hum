import { UI_COPY } from '../content/copy';
import { $ } from './dom';
export function createToast() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (
    message: string,
    undo?: () => void,
    seconds = undo ? 5 : 2.6,
  ): void => {
    clearTimeout(timer);
    const node = $('#toast');
    node.replaceChildren(document.createTextNode(message));
    node.classList.toggle('actionable', Boolean(undo));
    node.classList.add('show');
    if (undo) {
      const button = document.createElement('button');
      button.textContent = UI_COPY.undo;
      button.onclick = () => {
        clearTimeout(timer);
        node.classList.remove('show', 'actionable');
        undo();
      };
      node.append(button);
    }
    timer = setTimeout(() => {
      node.classList.remove('show', 'actionable');
      node.replaceChildren();
    }, seconds * 1000);
  };
}
