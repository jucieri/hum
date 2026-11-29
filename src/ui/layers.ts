import { UI_COPY as C, TEMPLE_COPY } from '../content/copy';
import { $, $$, setInert } from './dom';
import type { ViewState, Sheet } from './types';
import { timer } from './sheets/timer';
import { volume } from './sheets/volume';
import { mix } from './sheets/mix';
import { feedback } from './sheets/feedback';
import { scenes } from './sheets/scenes';
import { temple } from './sheets/temple';
const sheets = { timer, vol: volume, mix, feedback, scenes, temple };
const names = {
  timer: C.timer,
  vol: C.volume,
  mix: C.mix,
  feedback: C.feedback,
  scenes: C.scenes,
  temple: TEMPLE_COPY.title,
};
const focusable =
  'button:not([disabled]),input:not([disabled]),textarea:not([disabled]),a[href]';
export function createLayers(
  s: ViewState,
  opened: () => void,
  closed: () => void,
) {
  let playerTrigger: HTMLElement | null = null,
    sheetTrigger: HTMLElement | null = null;
  const active = () =>
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
  function focusVisible(
    node: HTMLElement | undefined | null,
    valid: () => boolean,
  ) {
    if (!node || !valid()) return;
    if (getComputedStyle(node).visibility !== 'visible') {
      requestAnimationFrame(() => focusVisible(node, valid));
      return;
    }
    node.focus({ preventScroll: true });
  }
  function sync() {
    setInert(s.playerOpen, Boolean(s.sheet));
    document.documentElement.style.overflow =
      s.playerOpen || s.sheet ? 'hidden' : '';
  }
  function refreshSheet() {
    if (!s.sheet) return;
    const box = $('#sheet'),
      scroll = box.scrollTop,
      focused = active();
    const selector = focused?.id
      ? `#${CSS.escape(focused.id)}`
      : focused?.dataset.act
        ? `[data-act="${focused.dataset.act}"]${Object.entries(focused.dataset)
            .filter(([key]) => key !== 'act')
            .map(([key, value]) => `[data-${key}="${CSS.escape(value ?? '')}"]`)
            .join('')}`
        : '';
    box.innerHTML = `<div class="sheet-handle"></div>${sheets[s.sheet](s)}`;
    box.scrollTop = scroll;
    if (selector)
      box.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
  }
  function closeSheet() {
    if (!s.sheet) return;
    s.sheet = null;
    $('#sheetLayer').classList.remove('open');
    sync();
    if (sheetTrigger?.isConnected) sheetTrigger.focus({ preventScroll: true });
    sheetTrigger = null;
  }
  function closePlayer() {
    closeSheet();
    s.playerOpen = false;
    $('#player').classList.remove('open');
    sync();
    closed();
    if (playerTrigger?.isConnected)
      playerTrigger.focus({ preventScroll: true });
    playerTrigger = null;
  }
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab' || (!s.playerOpen && !s.sheet)) return;
    const layer = s.sheet ? $('#sheet') : $('#player');
    const items = [
      ...layer.querySelectorAll<HTMLElement>(focusable),
      ...$$('#toast.show button'),
    ].filter((node) => !node.hidden && node.getClientRects().length > 0);
    const first = items[0],
      last = items.at(-1);
    if (event.shiftKey && active() === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && active() === last) {
      event.preventDefault();
      first?.focus();
    }
  });
  return {
    refreshSheet,
    closeSheet,
    closePlayer,
    openPlayer() {
      if (s.playerOpen) return;
      playerTrigger = active();
      s.playerOpen = true;
      $('#player').classList.add('open');
      sync();
      requestAnimationFrame(() => {
        if (s.playerOpen) {
          focusVisible($('#pClose'), () => s.playerOpen && !s.sheet);
          opened();
        }
      });
    },
    openSheet(name: Sheet) {
      if (!s.sheet) sheetTrigger = active();
      s.sheet = name;
      refreshSheet();
      $('#sheet').setAttribute('aria-label', names[name]);
      $('#sheetLayer').classList.add('open');
      sync();
      focusVisible(
        $('#sheet').querySelector<HTMLElement>(focusable),
        () => s.sheet === name,
      );
    },
  };
}
