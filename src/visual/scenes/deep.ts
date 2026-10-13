import type { DrawScene } from '../types';
const TAU = Math.PI * 2;
export const deep: DrawScene = (v, t, cx, cy, R, l) => {
  const { g, W, H, color: S, circle, drawStars, rain, px } = v;

  for (let i = 0; i < 9; i++) {
    const s = R * 1.38 * (1 - i / 10) * (1 + l * 0.18 * (1 - i / 9));
    g.save();
    g.translate(cx, cy);
    g.rotate((Math.PI / 4) * (i % 2) + t * 0.05 * (i % 2 ? 1 : -1));
    g.strokeStyle = S(0.14 + 0.09 * i);
    g.lineWidth = 1;
    g.strokeRect(-s / 2, -s / 2, s, s);
    g.restore();
  }
  g.fillStyle = S(0.95);
  circle(cx, cy, px(2.5));
  g.fill();
};
