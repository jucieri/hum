// Sleep v10 test rendering: the product recipe in an offline context, and the reference engine.
import { ModuleCtx, type SleepRecordings } from '../../../src/audio/module';
import { createGraph } from '../../../src/audio/graph';
import { recipes } from '../../../src/audio/recipes';
import { phaseById } from '../../../src/audio/phase';
import { defaultBias } from '../../../src/audio/bias';
import type { Quality } from '../../../src/audio/types';
import type { SleepEvent } from '../helpers/sleep-checks';

export type Trace = SleepEvent[];
export interface Reference {
  createGraph: (
    ctx: BaseAudioContext,
  ) => Record<string, unknown> & { master: GainNode; rec?: unknown };
  makeModule: (
    G: unknown,
    which: string,
    seed: number,
    opts: Record<string, unknown>,
  ) => {
    pump: (until: number) => void;
    fadeIn: (s: number) => void;
    key: string;
    state: { notes: number };
  };
}
export const reference = () =>
  (window as unknown as { HumSleep: Reference }).HumSleep;
export const SR = 24000;
let decoded: Promise<SleepRecordings> | undefined;
/** The two sleep recordings, decoded once (from the product's public/audio copies). */
export function recordings(): Promise<SleepRecordings> {
  decoded ??= (async () => {
    const context = new OfflineAudioContext(2, 1, 44100);
    const get = async (name: string) =>
      context.decodeAudioData(
        await (await fetch(`/audio/${name}.mp3`)).arrayBuffer(),
      );
    return { sea: await get('sleep-sea'), wind: await get('sleep-wind') };
  })();
  return decoded;
}
export interface Options {
  ageOffset?: number;
  seconds: number;
  real?: boolean;
  quality?: Quality;
  parts?: string[];
  trim?: number;
  render?: boolean;
  ticks?: boolean;
}
/** Builds the product sleep module in an offline context (nothing sounds unless rendered). */
export async function product(seed: number, o: Options) {
  const length = o.render ? Math.round(o.seconds * SR) : 128;
  const context = new OfflineAudioContext(2, length, SR);
  const graph = createGraph(context, o.quality ?? 'standard');
  graph.master.gain.value = 1.6; // volume 80 %
  const trace: Trace = [];
  const phase = phaseById('night'),
    bias = defaultBias();
  const module = new ModuleCtx('sleep', seed, {
    context,
    master: graph.master,
    reverb: graph.reverb,
    hall: graph.hall(),
    buffers: graph.buffers,
    phase,
    bias,
    quality: () => o.quality ?? 'standard',
    events: [],
    trace: trace as Record<string, unknown>[],
    ...(o.ageOffset ? { ageOffset: o.ageOffset } : {}),
    ...(o.parts ? { parts: o.parts } : {}),
    ...(o.real ? { recordings: await recordings() } : {}),
  });
  recipes.sleep(module, phase, bias);
  if (o.trim !== undefined && module.trim) module.trim.gain.value = o.trim;
  module.fadeIn(0.3);
  if (o.ticks) for (let now = 0; now < o.seconds; now += 0.12) module.pump(now);
  else module.pump(o.seconds);
  return { context, graph, module, trace };
}
