import type { DrawScene } from '../types';
const TAU = Math.PI * 2;
export const relax: DrawScene = (v, t, cx, cy, R, l) => {
  const { g, W, H, color: S, circle, drawStars, rain, px } = v;

  for (let i = 0; i < 7; i++) {
    const base = cy + (i - 3) * R * 0.13,
      amp = R * 0.12 * (1 + l * 2.5) * (1 - Math.abs(i - 3) / 5);
    g.strokeStyle = S(0.88 - Math.abs(i - 3) * 0.22);
    g.lineWidth = i === 3 ? 1.5 : 1;
    g.beginPath();
    for (let x = 0; x <= W; x += Math.max(px(6), W / 120)) {
      const y =
        base +
        Math.sin((x / px(1)) * 0.012 + t * 0.5 + i * 0.8) * amp +
        Math.sin((x / px(1)) * 0.004 - t * 0.3) * amp * 0.6;
      x ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  }
};
