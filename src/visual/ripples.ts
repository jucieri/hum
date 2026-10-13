import type { Ripple } from '../audio/types';
import type { DrawContext } from './types';
export function drawRipples(
  v: DrawContext,
  events: readonly Ripple[],
  now: number,
): void {
  const { g, W, H, color, circle, px } = v;
  for (const event of events.slice(-80)) {
    const age = now - event.at;
    if (age < 0 || age >= 2.6) continue;
    const x = event.x * W,
      y = event.y * H;
    g.strokeStyle = color((1 - age / 2.6) * 0.42);
    g.lineWidth = 1;
    circle(x, y, px(3 + age * 34 * event.s));
    g.stroke();
    if (age < 0.2) {
      g.fillStyle = color(0.9 * (1 - age / 0.2));
      circle(x, y, px(2.2));
      g.fill();
    }
  }
}
