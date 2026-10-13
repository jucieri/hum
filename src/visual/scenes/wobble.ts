import type { DrawScene } from '../types';
const TAU = Math.PI * 2;
export const wobble: DrawScene = (v, t, cx, cy, R, l) => {
  const { g, W, H, color: S, circle, drawStars, rain, px } = v;

  const R2 = R * 0.62,
    bounce = Math.sin(t * 2.4) * px(3 + l * 14),
    sq = Math.sin(t * 2.4) * 0.04,
    ox = cx,
    oy = cy - R * 0.12 - bounce;
  g.fillStyle = S(0.08);
  g.beginPath();
  g.ellipse(
    cx,
    cy + R2 * 0.98,
    R2 * (0.8 + bounce * 0.004),
    R2 * 0.09,
    0,
    0,
    TAU,
  );
  g.fill();
  [1, 0.9].forEach((sc, j) => {
    g.beginPath();
    for (let k = 0; k <= 120; k++) {
      const th = (k / 120) * TAU,
        r =
          R2 *
          sc *
          (1 +
            0.07 * Math.sin(3 * th + t * 1.4) +
            0.05 * Math.sin(5 * th - t * 1.9) +
            (0.025 + l * 0.09) * Math.sin(6 * th + t * 2.6));
      const x = ox + Math.cos(th) * r * (1 + sq),
        y = oy + Math.sin(th) * r * (1 - sq);
      k ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.closePath();
    g.strokeStyle = S(j ? 0.2 : 0.95);
    g.lineWidth = j ? 1 : 1.6;
    g.stroke();
  });
  const look = Math.sin(t * 0.7) * px(3),
    blink = (t * 0.23) % 1 > 0.965;
  g.fillStyle = S(0.95);
  [-1, 1].forEach((s) => {
    g.beginPath();
    g.ellipse(
      ox + s * R2 * 0.28 + look,
      oy - R2 * 0.12,
      R2 * 0.07,
      blink ? px(1) : R2 * 0.07,
      0,
      0,
      TAU,
    );
    g.fill();
  });
  g.strokeStyle = S(0.95);
  g.lineWidth = 1.6;
  g.beginPath();
  g.arc(
    ox + look * 0.5,
    oy + R2 * 0.1,
    R2 * (0.16 + l * 0.1),
    0.18 * Math.PI,
    0.82 * Math.PI,
  );
  g.stroke();
};
