import type { Layer } from '../content/types';
import type { Bias } from './bias';
import type { Buffers } from './buffers';
import type { Phase } from './phase';
import type { SampleId, SampleLease } from './samples';
import type { Quality, Ripple, SleepRecordings, TempleSettings } from './types';

export interface ModuleOptions {
  context: BaseAudioContext;
  master: GainNode;
  reverb: ConvolverNode;
  /** Input of the sleep hall reverb (pre-delay); only used by sleep. */
  hall?: AudioNode;
  buffers: Buffers;
  quality: () => Quality;
  events: Ripple[];
  phase: Phase;
  bias: Bias;
  mix?: Partial<Record<Layer, number>>;
  nature?: SampleLease;
  onSegment?: (time: number, duration: number, offsets: number[]) => void;
  /** Sleep v10: decoded sea and wind recordings; without them the recipe uses its synthetic beds. */
  recordings?: SleepRecordings;
  /** 晨钟: fetches its recordings (the 早课 only shortly before it starts) and its two switches. */
  temple?: {
    // undefined when recordings are off (the single-file build has none)
    acquire: (id: SampleId) => SampleLease | undefined;
    settings: TempleSettings;
  };
  /** Leases held while this module plays (released when it stops). */
  leases?: SampleLease[];
  /** DEV and tests: start from this many seconds into the session (DESIGN §8.11 `?age=`). */
  ageOffset?: number;
  /** Tests: collects the recipe's event trace (sleep v10, see dev/sleep-reference/README.md). */
  trace?: Record<string, unknown>[];
  /** Tests: only these parts sound; muted parts are still scheduled. */
  parts?: readonly string[];
}
