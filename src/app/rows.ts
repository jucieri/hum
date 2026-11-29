/* The sideways rows on the home screen (soundscape dials, scenes) scroll natively with touch and
   trackpads. A mouse gets the same: its vertical wheel scrolls the row sideways until the row's
   end (then the page scrolls on), and dragging scrolls it without triggering the button under the
   pointer. */
const ROWS = '.dials,.scns';
const rowAt = (target: EventTarget | null) =>
  target instanceof Element ? target.closest<HTMLElement>(ROWS) : null;
export function sidewaysRows(): void {
  document.addEventListener(
    'wheel',
    (event) => {
      const row = rowAt(event.target);
      if (
        !row ||
        event.ctrlKey ||
        Math.abs(event.deltaX) >= Math.abs(event.deltaY)
      )
        return;
      const max = row.scrollWidth - row.clientWidth,
        delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      if (max <= 0) return;
      if (
        (delta < 0 && row.scrollLeft <= 0) ||
        (delta > 0 && row.scrollLeft >= max - 1)
      )
        return;
      event.preventDefault();
      const smooth =
        Math.abs(delta) > 40 &&
        !document.documentElement.classList.contains('rm');
      row.scrollBy({ left: delta, behavior: smooth ? 'smooth' : 'auto' });
    },
    { passive: false },
  );
  let drag: {
      row: HTMLElement;
      pointer: number;
      x: number;
      left: number;
      moved: boolean;
    } | null = null,
    swallow = false;
  document.addEventListener('pointerdown', (event) => {
    const row = rowAt(event.target);
    if (
      event.pointerType !== 'mouse' ||
      event.button !== 0 ||
      !row ||
      row.scrollWidth <= row.clientWidth
    )
      return;
    drag = {
      row,
      pointer: event.pointerId,
      x: event.clientX,
      left: row.scrollLeft,
      moved: false,
    };
  });
  document.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.pointer) return;
    const dx = event.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 6) return;
    drag.moved = true;
    drag.row.classList.add('dragging');
    drag.row.scrollLeft = drag.left - dx;
  });
  const end = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.pointer) return;
    swallow = drag.moved && event.type === 'pointerup';
    drag.row.classList.remove('dragging');
    drag = null;
  };
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', end);
  // a drag ends with a click on whatever is under the pointer; that click is not a choice
  document.addEventListener(
    'click',
    (event) => {
      if (!swallow) return;
      swallow = false;
      event.preventDefault();
      event.stopPropagation();
    },
    true,
  );
}
