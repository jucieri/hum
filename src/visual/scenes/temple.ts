import type { DrawScene } from '../types';
/* 晨钟: a bell tower seen from the courtyard at dawn. Upturned eaves, a bronze bell hung from the
   tie beam, the striking log on its ropes, far ridges and a few birds. The bell's striking seat sits
   exactly at the stage centre, where the recipe's strike ripple is drawn (recipes/temple.ts). */
export const temple: DrawScene = (v, t, cx, cy, R, l) => {
  const { g, W, color: S, circle, px } = v;
  g.lineCap = 'round';
  g.lineJoin = 'round';

  // Far ridges, two layers, very faint.
  g.lineWidth = 1;
  [
    [0.78, 0.22, 0.9, 0.0],
    [0.9, 0.13, 1.7, 2.1],
  ].forEach(([y0, a, f, p]) => {
    g.strokeStyle = S(a!);
    g.beginPath();
    for (let x = 0; x <= W; x += Math.max(px(5), W / 100)) {
      const u = (x - cx) / R;
      const y =
        cy +
        R * y0! -
        R * 0.09 * Math.max(0, Math.cos(u * 0.9 * f! + p!)) -
        R * 0.03 * Math.sin(u * 2.3 + p!);
      x ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  });

  // A few birds crossing slowly between the eaves and the ridges.
  for (let i = 0; i < 3; i++) {
    const speed = 0.012 + i * 0.004,
      x = (((((t * speed + i * 0.37) % 1.3) + 1.3) % 1.3) - 0.15) * W,
      y = cy + R * (0.48 + i * 0.09) + Math.sin(t * 0.6 + i * 2) * px(4),
      flap = Math.sin(t * (3.2 + i * 0.7) + i) * 0.5 + 0.5,
      w = px(5 + i),
      d = px(1 + 2.5 * flap);
    if (Math.abs(x - cx) < R * 0.5) continue; // never across the bell
    g.strokeStyle = S(0.45);
    g.beginPath();
    g.moveTo(x - w, y - d);
    g.quadraticCurveTo(x - w * 0.4, y - d * 0.2, x, y);
    g.quadraticCurveTo(x + w * 0.4, y - d * 0.2, x + w, y - d);
    g.stroke();
  }

  // Eaves: an upturned roof edge with a second, fainter line above it.
  const eave = (dy: number, alpha: number, width: number) => {
    const y = cy - R * 0.98 + dy;
    g.strokeStyle = S(alpha);
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(cx - R * 1.38, y - R * 0.16);
    g.quadraticCurveTo(cx - R * 1.02, y, cx - R * 0.68, y);
    g.lineTo(cx + R * 0.68, y);
    g.quadraticCurveTo(cx + R * 1.02, y, cx + R * 1.38, y - R * 0.16);
    g.stroke();
  };
  eave(0, 0.9, 1.5);
  eave(-R * 0.07, 0.4, 1);
  // Tie beam under the eaves.
  g.strokeStyle = S(0.55);
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(cx - R * 1.12, cy - R * 0.86);
  g.lineTo(cx + R * 1.12, cy - R * 0.86);
  g.stroke();

  // Striking log on two ropes, to the right; it drifts a little.
  const sway = Math.sin(t * 0.5) * px(1.5),
    lx0 = cx + R * 0.47 + sway,
    lx1 = cx + R * 1.22 + sway,
    lh = R * 0.045;
  g.strokeStyle = S(0.5);
  g.beginPath();
  [0.64, 1.05].forEach((k) => {
    g.moveTo(cx + R * k, cy - R * 0.86);
    g.lineTo(cx + R * k + sway, cy - lh);
  });
  g.stroke();
  g.strokeStyle = S(0.8);
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(lx0 + lh, cy - lh);
  g.lineTo(lx1 - lh, cy - lh);
  g.arc(lx1 - lh, cy, lh, -Math.PI / 2, Math.PI / 2);
  g.lineTo(lx0 + lh, cy + lh);
  g.arc(lx0 + lh, cy, lh, Math.PI / 2, (Math.PI * 3) / 2);
  g.stroke();

  // The bell, hanging from the beam; it sways a hair more while it rings.
  const top = cy - R * 0.86;
  g.save();
  g.translate(cx, top);
  g.rotate(Math.sin(t * 0.35) * 0.006 * (1 + l * 3));
  g.translate(-cx, -top);
  const y0 = cy - R * 0.6,
    y1 = cy + R * 0.34,
    hw0 = R * 0.3,
    hw1 = R * 0.37;
  // Hanging rod and crown loop.
  g.strokeStyle = S(0.7);
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(cx, top);
  g.lineTo(cx, y0 - R * 0.1);
  g.stroke();
  g.strokeStyle = S(0.92);
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(cx, y0 - R * 0.02, R * 0.08, Math.PI, 0);
  g.stroke();
  // Body: rounded shoulder, sides that flare slightly to a straight lip.
  g.beginPath();
  g.moveTo(cx - hw0, y0 + R * 0.2);
  g.quadraticCurveTo(cx - hw0, y0, cx - hw0 + R * 0.2, y0);
  g.lineTo(cx + hw0 - R * 0.2, y0);
  g.quadraticCurveTo(cx + hw0, y0, cx + hw0, y0 + R * 0.2);
  g.bezierCurveTo(
    cx + hw0,
    y0 + R * 0.5,
    cx + hw0 + R * 0.01,
    y1 - R * 0.12,
    cx + hw1,
    y1,
  );
  g.lineTo(cx - hw1, y1);
  g.bezierCurveTo(
    cx - hw0 - R * 0.01,
    y1 - R * 0.12,
    cx - hw0,
    y0 + R * 0.5,
    cx - hw0,
    y0 + R * 0.2,
  );
  g.closePath();
  g.stroke();
  // Bands: upper rim, the double middle band, the lip band; panels above the middle band.
  g.lineWidth = 1;
  const band = (y: number, alpha: number) => {
    const k = (y - y0) / (y1 - y0),
      hw = hw0 + (hw1 - hw0) * Math.pow(Math.max(0, k), 3) - px(1);
    g.strokeStyle = S(alpha);
    g.beginPath();
    g.moveTo(cx - hw, y);
    g.lineTo(cx + hw, y);
    g.stroke();
  };
  band(y0 + R * 0.24, 0.45);
  band(cy - R * 0.22, 0.6);
  band(cy - R * 0.18, 0.6);
  band(y1 - R * 0.08, 0.5);
  g.strokeStyle = S(0.35);
  g.beginPath();
  [-1, 1].forEach((side) => {
    g.moveTo(cx + side * R * 0.11, y0 + R * 0.24);
    g.lineTo(cx + side * R * 0.11, cy - R * 0.22);
  });
  g.stroke();
  // Striking seat (撞座): a lotus disc at the stage centre.
  g.strokeStyle = S(0.85);
  circle(cx, cy, R * 0.075);
  g.stroke();
  g.fillStyle = S(0.5 + l * 0.5);
  circle(cx, cy, R * 0.022);
  g.fill();
  g.restore();

  // While the bell rings, faint rings hold around it.
  for (let k = 1; k <= 3; k++) {
    g.strokeStyle = S((l * 0.22) / k);
    circle(cx, cy - R * 0.13, R * (0.62 + k * 0.13));
    g.stroke();
  }
};
