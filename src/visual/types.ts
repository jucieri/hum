import type { Ripple } from '../audio/types';
export interface Star {
  x: number;
  y: number;
  s: number;
  p: number;
  big: boolean;
}
export interface RainDrop {
  x: number;
  v: number;
  l: number;
  o: number;
}
export interface DrawContext {
  g: CanvasRenderingContext2D;
  W: number;
  H: number;
  R: number;
  stars: Star[];
  rain: RainDrop[];
  color: (alpha: number) => string;
  circle: (x: number, y: number, radius: number) => void;
  drawStars: (time: number, count: number) => void;
  px: (pixels: number) => number;
}
export interface AudioView {
  level(): number;
  now(): number;
  events: Ripple[];
}
export type DrawScene = (
  context: DrawContext,
  time: number,
  x: number,
  y: number,
  radius: number,
  level: number,
) => void;
