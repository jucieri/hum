import type { ModuleId } from '../content/types';
import { clamp } from '../audio/theory';
import { createFields, drawContext } from './helpers';
import { drawRipples } from './ripples';
import { scenes } from './scenes';
import type { AudioView } from './types';

// Canvas FG must equal the --fg token (#f3f3f1); all drawing shares this color.
export const FG = '243,243,241';
const color = (alpha: number) => `rgba(${FG},${clamp(alpha, 0, 1)})`;

export function createRenderer(audio: AudioView, random = Math.random) {
  const fields = createFields(random);
  let canvas: HTMLCanvasElement | undefined;
  let context: CanvasRenderingContext2D | undefined;
  let observer: ResizeObserver | undefined;
  let width = 0,
    height = 0,
    raf = 0,
    opened = false,
    reduced = false,
    level = 0;
  let id: ModuleId = 'focus';
  let frames = 0,
    lastTime = 0;
  const durations: number[] = [],
    intervals: number[] = [];
  function resize() {
    if (!canvas || !context) return;
    const rect = canvas.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function paint(milliseconds: number, exactLevel?: number) {
    if (!context || !width || !height) return;
    level = exactLevel ?? level + (audio.level() - level) * 0.12;
    const v = drawContext(context, width, height, color, fields);
    const { g, R } = v,
      x = width / 2,
      y = height / 2;
    g.clearRect(0, 0, width, height);
    const glow = g.createRadialGradient(x, y, 0, x, y, R * 1.5);
    glow.addColorStop(0, color(0.07 + level * 0.16));
    glow.addColorStop(1, color(0));
    g.fillStyle = glow;
    g.fillRect(0, 0, width, height);
    scenes[id](v, (milliseconds / 1000) * (reduced ? 0.3 : 1), x, y, R, level);
    drawRipples(v, audio.events, audio.now());
  }
  function frame(milliseconds: number) {
    raf = 0;
    if (!opened || document.hidden) return;
    const started = performance.now();
    paint(milliseconds);
    if (import.meta.env.DEV) {
      frames++;
      durations.push(performance.now() - started);
      if (lastTime) intervals.push(milliseconds - lastTime);
      lastTime = milliseconds;
      if (durations.length > 180) durations.shift();
      if (intervals.length > 180) intervals.shift();
    }
    raf = requestAnimationFrame(frame);
  }
  function syncVisibility() {
    if (!opened || document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
      lastTime = 0;
    } else if (!raf) {
      resize();
      raf = requestAnimationFrame(frame);
    }
  }
  function stop() {
    opened = false;
    syncVisibility();
  }
  function unmount() {
    stop();
    observer?.disconnect();
    document.removeEventListener('visibilitychange', syncVisibility);
    canvas = undefined;
    context = undefined;
  }
  return {
    mount(element: HTMLCanvasElement) {
      unmount();
      canvas = element;
      context = element.getContext('2d') ?? undefined;
      observer = new ResizeObserver(resize);
      observer.observe(element);
      resize();
      document.addEventListener('visibilitychange', syncVisibility);
    },
    unmount,
    stop,
    start() {
      opened = true;
      syncVisibility();
    },
    setScene(value: ModuleId) {
      id = value;
    },
    setReducedMotion(value: boolean) {
      reduced = value;
    },
    ...(import.meta.env.DEV
      ? {
          preview(milliseconds: number, exactLevel = 0.2) {
            resize();
            paint(milliseconds, exactLevel);
          },
          debug: () => ({
            frames,
            running: Boolean(raf),
            durations: [...durations],
            intervals: [...intervals],
            motion: reduced ? 0.3 : 1,
          }),
        }
      : {}),
  };
}
