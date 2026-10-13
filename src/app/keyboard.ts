import type { AppContext } from './context';
import type { Playback } from './playback';
import { MODS } from '../content/modules';
export function keyboard(app: AppContext, player: Playback): void {
  const s = app.state;
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (s.sheet) app.layers.closeSheet();
      else if (s.playerOpen) app.layers.closePlayer();
      return;
    }
    if (
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      (event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          /INPUT|TEXTAREA/.test(event.target.tagName)))
    )
      return;
    if (
      event.code === 'Space' &&
      !(event.target instanceof HTMLButtonElement)
    ) {
      event.preventDefault();
      player.toggle();
    }
    if (!s.playerOpen || s.sheet) return;
    const key = event.key.toLowerCase();
    if (key === 'arrowleft' || key === 'arrowright') {
      event.preventDefault();
      const index = MODS.findIndex((m) => m.id === s.selected);
      player.play(
        MODS[
          (index + (key === 'arrowright' ? 1 : -1) + MODS.length) % MODS.length
        ]!.id,
      );
    }
    if (key === 'r') player.play(s.selected, { regen: true });
    if (key === 't') app.layers.openSheet('timer');
    if (key === 'm') app.layers.openSheet('mix');
  });
}
