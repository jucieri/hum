import type { DrawScene } from '../types';
const TAU = Math.PI * 2;
export const recovery: DrawScene = (v, t, cx, cy, R, l) => {
  const { g, W, H, color: S, circle, drawStars, rain, px } = v;

  g.lineWidth = 1;
  rain.forEach((d) => {
    const y = (((d.o + t * d.v) % 1.2) - 0.1) * H,
      x = d.x * W;
    g.strokeStyle = S(0.2);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, y + d.l * H);
    g.stroke();
  });
  const L = R * 1.05,
    Wd = R * 0.44;
  g.save();
  g.translate(cx, cy + R * 0.05);
  g.rotate(-0.45 + Math.sin(t * 0.45) * 0.06 * (1 + l * 2));
  g.strokeStyle = S(0.92);
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(0, L * 0.5);
  g.bezierCurveTo(Wd, L * 0.25, Wd, -L * 0.3, 0, -L * 0.58);
  g.bezierCurveTo(-Wd, -L * 0.3, -Wd, L * 0.25, 0, L * 0.5);
  g.stroke();
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(0, L * 0.78);
  g.lineTo(0, -L * 0.48);
  g.stroke();
  g.strokeStyle = S(0.5);
  for (let k = 1; k <= 5; k++) {
    const y = L * 0.42 - k * L * 0.15,
      w = Wd * 0.62 * (1 - Math.abs(k - 3) * 0.14);
    [-1, 1].forEach((sd) => {
      g.beginPath();
      g.moveTo(0, y);
      g.quadraticCurveTo(sd * w * 0.5, y - L * 0.03, sd * w, y - L * 0.13);
      g.stroke();
    });
  }
  g.restore();
};
