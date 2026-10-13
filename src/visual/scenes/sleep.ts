import type { DrawScene } from '../types';
const TAU = Math.PI * 2;
export const sleep: DrawScene = (v, t, cx, cy, R, l) => {
  const { g, W, H, color: S, circle, drawStars, rain, px } = v;

  drawStars(t, 70);
  g.strokeStyle = S(0.1 + l * 0.5);
  g.lineWidth = 1;
  circle(cx, cy, R * 1.12);
  g.stroke();
  const mr = R * 0.5,
    mx = cx,
    my = cy + Math.sin(t * 0.25) * px(4),
    ox = mx + mr * 0.42,
    oy = my - mr * 0.28,
    orr = mr * 0.86;
  g.lineWidth = 1.5;
  g.strokeStyle = S(0.92);
  g.save();
  g.beginPath();
  g.rect(0, 0, W, H);
  g.arc(ox, oy, orr, 0, TAU);
  g.clip('evenodd');
  circle(mx, my, mr);
  g.stroke();
  g.restore();
  g.save();
  circle(mx, my, mr);
  g.clip();
  circle(ox, oy, orr);
  g.stroke();
  g.restore();
};
