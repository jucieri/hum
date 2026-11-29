import '../../../src/styles/tokens.css';
import './visual.css';
import prototype from '../../../prototype/hum.html?raw';
import { createRenderer, FG } from '../../../src/visual/renderer';
import { rng } from '../../../src/audio/rng';
import { clamp } from '../../../src/audio/theory';
import type { ModuleId } from '../../../src/content/types';
import type { Ripple } from '../../../src/audio/types';

const actual = document.querySelector<HTMLCanvasElement>('#actual')!;
let points = 0;
const drawing = actual.getContext('2d')!;
for (const [method, weight] of Object.entries({
  moveTo: 1,
  lineTo: 1,
  arc: 1,
  ellipse: 1,
  bezierCurveTo: 3,
  quadraticCurveTo: 2,
  strokeRect: 4,
})) {
  const original: unknown = Reflect.get(drawing, method);
  if (typeof original === 'function')
    Reflect.set(drawing, method, (...args: unknown[]) => {
      points += weight;
      return Reflect.apply(original, drawing, args);
    });
}
const expected = document.querySelector<HTMLCanvasElement>('#reference')!;
const audio = { level: () => 0.2, now: () => 3, events: [] as Ripple[] };
const renderer = createRenderer(audio, rng(71));
renderer.mount(actual);
const block = prototype.slice(
  prototype.indexOf('const stars ='),
  prototype.indexOf('function drawRipples()'),
);
const color = (a: number) => `rgba(${FG},${clamp(a, 0, 1)})`;
type OriginalDraw = (
  time: number,
  x: number,
  y: number,
  radius: number,
  level: number,
) => void;

function compare(id: ModuleId, reduced = false) {
  points = 0;
  renderer.stop();
  renderer.setScene(id);
  renderer.setReducedMotion(reduced);
  renderer.preview?.(3000, 0.2);
  const width = actual.width,
    height = actual.height;
  expected.width = width;
  expected.height = height;
  const g = expected.getContext('2d')!;
  const math = Object.create(Math) as Math;
  math.random = rng(71);
  const draw = new Function(
    'g',
    'W',
    'H',
    'S',
    'Math',
    'TAU',
    `${block}; return DRAW;`,
  )(g, width, height, color, math, Math.PI * 2) as Record<
    ModuleId,
    OriginalDraw
  >;
  const R = Math.min(width, height) * 0.4,
    x = width / 2,
    y = height / 2;
  const glow = g.createRadialGradient(x, y, 0, x, y, R * 1.5);
  glow.addColorStop(0, color(0.07 + 0.2 * 0.16));
  glow.addColorStop(1, color(0));
  g.fillStyle = glow;
  g.fillRect(0, 0, width, height);
  draw[id](3 * (reduced ? 0.3 : 1), x, y, R, 0.2);
  const a = actual.getContext('2d')!.getImageData(0, 0, width, height).data;
  const b = g.getImageData(0, 0, width, height).data;
  let pixels = 0;
  for (let i = 0; i < a.length; i += 4)
    if (
      a[i] !== b[i] ||
      a[i + 1] !== b[i + 1] ||
      a[i + 2] !== b[i + 2] ||
      a[i + 3] !== b[i + 3]
    )
      pixels++;
  return {
    pixels,
    fraction: pixels / (width * height),
    width,
    height,
    motion: renderer.debug?.().motion,
    points,
  };
}

/** A scene that has no prototype reference (晨钟): only the product's drawing. */
function scene(id: ModuleId, reduced = false) {
  points = 0;
  renderer.stop();
  renderer.setScene(id);
  renderer.setReducedMotion(reduced);
  renderer.preview?.(3000, 0.2);
  const a = actual
    .getContext('2d')!
    .getImageData(0, 0, actual.width, actual.height).data;
  let drawn = 0;
  for (let i = 3; i < a.length; i += 4) if (a[i]! > 80) drawn++;
  return {
    drawn: drawn / (actual.width * actual.height),
    motion: renderer.debug?.().motion,
    points,
  };
}

const visualTests = {
  compare,
  scene,
  renderer,
  actual,
  audio,
  points: () => points,
  resetPoints: () => {
    points = 0;
  },
};
declare global {
  interface Window {
    visualTests: typeof visualTests;
  }
}
window.visualTests = visualTests;
