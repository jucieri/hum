import { ModuleCtx } from '../../../src/audio/module';
import type {
  BoingOptions,
  DroneOptions,
  NoiseKind,
  NoiseOptions,
  PadOptions,
  VoiceOptions,
} from '../../../src/audio/types';

export interface VoiceCall {
  voice: string;
  args: unknown[];
}
// Intercept actual engine voice creation, keeping the original audio implementation.
export function traceVoices(module: ModuleCtx, calls: VoiceCall[]): void {
  const { noise, drone, pad, pluck, boing } = module;
  module.noise = (kind: NoiseKind, options: NoiseOptions) => {
    calls.push({ voice: 'noise', args: [kind, options] });
    return noise(kind, options);
  };
  module.drone = (pitch: number, options: DroneOptions) => {
    calls.push({ voice: 'drone', args: [pitch, options] });
    return drone(pitch, options);
  };
  module.pad = (
    pitches: readonly number[],
    at: number,
    duration: number,
    options: PadOptions,
  ) => {
    calls.push({ voice: 'pad', args: [pitches, at, duration, options] });
    return pad(pitches, at, duration, options);
  };
  module.pluck = (pitch: number, at: number, options: VoiceOptions) => {
    calls.push({ voice: 'pluck', args: [pitch, at, options] });
    return pluck(pitch, at, options);
  };
  module.boing = (pitch: number, at: number, options: BoingOptions) => {
    calls.push({ voice: 'boing', args: [pitch, at, options] });
    return boing(pitch, at, options);
  };
}
