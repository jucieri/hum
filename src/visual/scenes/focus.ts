import type { DrawScene } from '../types';
const TAU = Math.PI * 2;
export const focus: DrawScene = (v, t, cx, cy, R, l) => {
  const { g, W, H, color: S, circle, drawStars, rain, px } = v;

  g.lineWidth = 1;
  g.strokeStyle = S(0.1);
  g.beginPath();
  g.moveTo(cx - Math.min(R * 1.3, Math.min(cx, cy) - 1), cy);
  g.lineTo(cx + Math.min(R * 1.3, Math.min(cx, cy) - 1), cy);
  g.moveTo(cx, cy - Math.min(R * 1.3, Math.min(cx, cy) - 1));
  g.lineTo(cx, cy + Math.min(R * 1.3, Math.min(cx, cy) - 1));
  g.stroke();
  for (let i = 1; i <= 7; i++) {
    const r =
      (R * i) / 7 + Math.sin(t * 0.9 - i * 0.7) * px(2 + l * 26) * (i / 7);
    g.strokeStyle = S(0.16 + 0.72 * (i / 7) ** 2);
    g.lineWidth = i === 7 ? 1.5 : 1;
    circle(cx, cy, r);
    g.stroke();
  }
  const a = t * 0.35;
  g.fillStyle = S(0.95);
  circle(cx + Math.cos(a) * R, cy + Math.sin(a) * R, px(3));
  g.fill();
};
