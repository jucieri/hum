import type { Layer, ModuleId, PhaseId } from '../content/types';
import type { Bias } from './bias';
export type NoiseKind = 'white' | 'pink' | 'brown';
export type Quality = 'standard' | 'lite';
export interface Ripple {
  at: number;
  x: number;
  y: number;
  s: number;
}
export interface Current {
  id: ModuleId;
  seed: number;
  key: string;
  bpm: number;
}
export interface StartOptions {
  phaseOverride?: PhaseId;
  crossfade?: number;
  bias?: Bias;
  mix?: Partial<Record<Layer, number>>;
  /** DEV only: start this many seconds into the session (`?age=`, DESIGN §8.11). */
  age?: number;
  /** Tests: collect the recipe's event trace. */
  trace?: Record<string, unknown>[];
  /** Tests: only these parts sound. */
  parts?: readonly string[];
}
export interface VoiceOptions {
  layer: Layer;
  type?: OscillatorType;
  level?: number;
  wet?: number;
  cutoff?: number;
  pan?: number;
  decay?: number;
  vib?: number;
  vibRate?: number;
  harm?: number;
  ratio?: number;
  ripple?: boolean;
  ry?: number;
  rs?: number;
}
export interface PadOptions {
  layer: Layer;
  level?: number;
  attack?: number;
  release?: number;
  type?: OscillatorType;
  cutoff?: number;
  wet?: number;
  detune?: number;
}
export interface NoiseOptions {
  from?: number;
  until?: number;
  layer: Layer;
  level?: number;
  type?: BiquadFilterType;
  freq?: number;
  q?: number;
  lfoRate?: number;
  lfoDepth?: number;
  gainLfoRate?: number;
  gainLfoDepth?: number;
  wet?: number;
}
export interface DroneOptions {
  layer: Layer;
  type?: OscillatorType;
  level?: number;
  p?: number;
  cutoff?: number;
  wet?: number;
}
export interface BoingOptions {
  layer: 'bass';
  level?: number;
  dur?: number;
  wet?: number;
}
/** Sleep v10: the decoded sea and wind recordings (DESIGN §8.12). */
export interface SleepRecordings {
  sea: AudioBuffer;
  wind: AudioBuffer;
}
