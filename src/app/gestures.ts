import { MODS } from '../content/modules';
import { $ } from '../ui/dom';
import type { AppContext } from './context';
import type { Playback } from './playback';
type Drag = {
  pointer: number;
  x: number;
  y: number;
  at: number;
  lastY: number;
  lastAt: number;
  velocity: number;
  dy: number;
  dx: number;
  kind: 'stage' | 'player' | 'sheet';
  element: HTMLElement;
};
export function gestures(app: AppContext, player: Playback): void {
  let drag: Drag | null = null,
    suppressClick = false;
  const s = app.state;
  function restore(item: Drag, closed = false) {
    item.element.classList.remove('dragging');
    item.element.style.transition = s.reduced
      ? 'none'
      : 'transform var(--t-state) var(--ease)';
    item.element.style.transform = closed ? 'translateY(100%)' : '';
    setTimeout(
      () => {
        item.element.style.transition = '';
        item.element.style.transform = '';
      },
      s.reduced ? 0 : 250,
    );
  }
  document.addEventListener('pointerdown', (event) => {
    if (
      event.button !== 0 ||
      !event.isPrimary ||
      !(event.target instanceof Element) ||
      event.target.closest('button,input,textarea')
    )
      return;
    const kind =
      s.sheet && event.target.closest('.sheet-handle,#sheet h2')
        ? 'sheet'
        : s.playerOpen && !s.sheet && event.target.closest('.p-bar,.p-head')
          ? 'player'
          : s.playerOpen && !s.sheet && event.target.closest('#stage')
            ? 'stage'
            : null;
    if (!kind) return;
    const element = $(
      kind === 'sheet' ? '#sheet' : kind === 'player' ? '#player' : '#stage',
    );
    drag = {
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      at: event.timeStamp,
      lastY: event.clientY,
      lastAt: event.timeStamp,
      velocity: 0,
      dx: 0,
      dy: 0,
      kind,
      element,
    };
    element.setPointerCapture(event.pointerId);
  });
  document.addEventListener(
    'pointermove',
    (event) => {
      if (!drag || drag.pointer !== event.pointerId) return;
      drag.dx = event.clientX - drag.x;
      drag.dy = event.clientY - drag.y;
      const elapsed = event.timeStamp - drag.lastAt;
      if (elapsed > 0) drag.velocity = (event.clientY - drag.lastY) / elapsed;
      drag.lastY = event.clientY;
      drag.lastAt = event.timeStamp;
      if (drag.kind !== 'stage') {
        drag.element.classList.add('dragging');
        drag.element.style.transition = 'none';
        drag.element.style.transform = `translateY(${drag.dy < 0 ? drag.dy * 0.2 : drag.dy}px)`;
        event.preventDefault();
      }
    },
    { passive: false },
  );
  function finish(event: PointerEvent, cancelled = false) {
    if (!drag || drag.pointer !== event.pointerId) return;
    const item = drag;
    drag = null;
    if (item.element.hasPointerCapture(event.pointerId))
      item.element.releasePointerCapture(event.pointerId);
    if (cancelled) {
      restore(item);
      return;
    }
    suppressClick = Math.hypot(item.dx, item.dy) > 8;
    setTimeout(() => {
      suppressClick = false;
    }, 0);
    if (item.kind === 'stage') {
      if (
        Math.abs(item.dx) >= 56 &&
        Math.abs(item.dx) > Math.abs(item.dy) * 1.5
      ) {
        const index = MODS.findIndex((m) => m.id === s.selected);
        player.play(
          MODS[(index + (item.dx < 0 ? 1 : -1) + MODS.length) % MODS.length]!
            .id,
        );
      }
    } else {
      const velocity = event.timeStamp - item.lastAt <= 100 ? item.velocity : 0;
      const close =
        item.dy > (item.kind === 'player' ? 120 : 80) ||
        (item.dy > 0 && velocity > 0.6);
      if (close) {
        if (item.kind === 'player') app.layers.closePlayer();
        else app.layers.closeSheet();
      }
      restore(item, close);
    }
  }
  document.addEventListener('pointerup', (event) => finish(event));
  document.addEventListener('pointercancel', (event) => finish(event, true));
  document.addEventListener(
    'click',
    (event) => {
      if (suppressClick) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true,
  );
}
