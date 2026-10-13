import type { DrawScene } from '../types';
const TAU = Math.PI * 2;
import { VISUAL_COPY } from '../../content/visual-copy';
const nearestSize = (n: number) =>
  [11, 12, 13, 14, 15, 16, 17, 18, 20, 24, 32, 36, 42].reduce((a, b) =>
    Math.abs(b - n) < Math.abs(a - n) ? b : a,
  );
export const cradle: DrawScene = (v, t, cx, cy, R, l) => {
  const { g, W, H, color: S, circle, drawStars, rain, px } = v;

  drawStars(t, 36);
  g.strokeStyle = S(0.12 + l * 0.45);
  g.lineWidth = 1;
  circle(cx, cy, R * 1.15);
  g.stroke();
  const bx = cx,
    by = cy + R * 0.22,
    a = Math.sin(t * 1.1) * 0.09,
    rx = R * 0.95,
    hr = R * 0.24,
    hy = -hr * 0.55;
  g.save();
  g.translate(bx, by);
  g.rotate(a);
  g.lineWidth = 1.5;
  g.strokeStyle = S(0.92);
  g.beginPath();
  g.ellipse(0, 0, rx, R * 0.55, 0, 0, Math.PI);
  g.ellipse(0, 0, rx, R * 0.24, 0, Math.PI, 0, true);
  g.closePath();
  g.stroke();
  circle(0, hy, hr);
  g.stroke();
  g.lineWidth = 1.5; // QUESTION(Q10): Use the required main-line width.
  [-1, 1].forEach((s) => {
    g.beginPath();
    g.arc(
      s * hr * 0.38,
      hy + hr * 0.02,
      hr * 0.17,
      0.15 * Math.PI,
      0.85 * Math.PI,
    );
    g.stroke();
  });
  g.beginPath();
  g.arc(0, hy + hr * 0.42, hr * 0.08, 0, Math.PI);
  g.stroke();
  g.restore();
  g.textAlign = 'center';
  for (let k = 0; k < 3; k++) {
    const p = (t * 0.16 + k / 3) % 1,
      x = bx + hr * 1.1 + Math.sin(p * 6 + k) * px(8) + p * R * 0.3,
      y = by + hy - hr - p * R * 0.7;
    g.fillStyle = S(Math.sin(p * Math.PI) * 0.8);
    g.font = `500 ${nearestSize(px(11 + p * 11))}px Figtree, sans-serif`;
    g.fillText(VISUAL_COPY.sleepGlyph, x, y);
  }
};
