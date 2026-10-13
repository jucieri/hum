import type { DrawContext, Star, RainDrop } from './types';
const TAU = Math.PI * 2;
export function createFields(random = Math.random): {
  stars: Star[];
  rain: RainDrop[];
} {
  return {
    stars: Array.from({ length: 70 }, () => ({
      x: random(),
      y: random(),
      s: 0.4 + random() * 1.2,
      p: random() * TAU,
      big: random() < 0.07,
    })),
    rain: Array.from({ length: 34 }, () => ({
      x: random(),
      v: 0.05 + random() * 0.12,
      l: 0.05 + random() * 0.14,
      o: random(),
    })),
  };
}
export function drawContext(
  g: CanvasRenderingContext2D,
  W: number,
  H: number,
  color: DrawContext['color'],
  fields: ReturnType<typeof createFields>,
): DrawContext {
  const R = Math.min(W, H) * 0.4;
  // QUESTION(Q10): Preserve 358px reference-stage details while scaling by R.
  const px = (pixels: number) => (pixels * R) / 143.2;
  const circle = (x: number, y: number, radius: number) => {
    g.beginPath();
    g.arc(x, y, Math.max(px(0.5), radius), 0, TAU);
  };
  function drawStars(time: number, count: number) {
    for (const star of fields.stars.slice(0, count)) {
      const alpha =
        0.15 + 0.55 * (0.5 + 0.5 * Math.sin(time * 0.7 * star.s + star.p));
      const x = star.x * W,
        y = star.y * H;
      if (star.big) {
        const radius = px(4 + star.s * 2);
        g.strokeStyle = color(alpha);
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(x - radius, y);
        g.lineTo(x + radius, y);
        g.moveTo(x, y - radius);
        g.lineTo(x, y + radius);
        g.stroke();
      } else {
        g.fillStyle = color(alpha);
        circle(x, y, px(star.s * 0.8));
        g.fill();
      }
    }
  }
  return { g, W, H, R, color, ...fields, circle, drawStars, px };
}
