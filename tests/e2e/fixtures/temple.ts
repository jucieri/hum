import { createEngine } from '../../../src/audio/engine';
import type { SampleBuffers, SampleId } from '../../../src/audio/samples';
import type { TempleSettings } from '../../../src/audio/types';
import { kw } from '../helpers/metric-weighting';
import { metrics } from './audio-metrics';

/* 晨钟 (DESIGN §8.15) rendered offline with its six recordings from public/audio. */
const SR = 24000;
const IDS: SampleId[] = [
  'temple-birds',
  'temple-birds-b',
  'temple-eave',
  'temple-bell',
  'temple-xinjing',
  'temple-nianfo',
];
async function recordings(context: BaseAudioContext): Promise<SampleBuffers> {
  const out: SampleBuffers = {};
  for (const id of IDS) {
    const response = await fetch(`/audio/${id}.m4a`);
    if (!response.ok) throw new Error(`Missing recording ${id}`);
    out[id] = await context.decodeAudioData(await response.arrayBuffer());
  }
  return out;
}
/** One-second K-weighted levels (LUFS-like, ungated). */
function levels(buffer: AudioBuffer): number[] {
  const rate = buffer.sampleRate,
    w = [
      kw(buffer.getChannelData(0), rate),
      kw(buffer.getChannelData(1), rate),
    ];
  return Array.from({ length: Math.floor(buffer.length / rate) }, (_, s) => {
    let sum = 0;
    for (let i = s * rate; i < (s + 1) * rate; i++)
      sum += w[0]![i]! ** 2 + w[1]![i]! ** 2;
    return -0.691 + 10 * Math.log10(sum / rate + 1e-12);
  });
}
/** Energy mean of the one-second levels from `a` to `b` (seconds). */
function mean(values: number[], a: number, b: number): number {
  const part = values.slice(a, b);
  return (
    10 * Math.log10(part.reduce((n, v) => n + 10 ** (v / 10), 0) / part.length)
  );
}
interface Control {
  at: number;
  name: 'distance' | 'service';
  value: string;
}
async function render(
  seconds: number,
  settings: TempleSettings,
  controls: Control[] = [],
  volume = 0.8,
  rate = SR,
) {
  const context = new OfflineAudioContext(2, rate * seconds, rate);
  const engine = createEngine({
    context,
    recordings: await recordings(context),
  });
  engine.setVolume(volume);
  engine.start('temple', 427, { phaseOverride: 'afternoon', temple: settings });
  // Controls run on the offline clock; the scheduler only looks ahead to the next one.
  controls.forEach(({ at, name, value }, index) =>
    context.suspend(at).then(() => {
      engine.control(name, value);
      engine.prepareOffline(controls[index + 1]?.at ?? seconds);
      void context.resume();
    }),
  );
  engine.prepareOffline(controls[0]?.at ?? seconds);
  const buffer = await context.startRendering();
  const events = engine.events.map((event) => +event.at.toFixed(3));
  engine.dispose();
  return {
    buffer,
    events,
    levels: levels(buffer),
    metrics: await metrics(buffer),
  };
}
const farther: TempleSettings = { distance: 'farther', service: 'often' };
declare global {
  interface Window {
    templeTests: typeof templeTests;
  }
}
const templeTests = {
  /** The usual 8 s check, twice, at the engine's own rate. */
  async short() {
    const a = await render(8, farther, [], 0.8, 48000),
      b = await render(8, farther, [], 0.8, 48000);
    let difference = 0;
    for (let c = 0; c < 2; c++) {
      const x = a.buffer.getChannelData(c),
        y = b.buffer.getChannelData(c);
      for (let i = 0; i < x.length; i++)
        difference = Math.max(difference, Math.abs(x[i]! - y[i]!));
    }
    return { first: a.metrics, difference, events: [a.events, b.events] };
  },
  /** The opening: bell, call bell, the 早课 at 60 s; levels of each part. */
  async cycle() {
    const r = await render(230, farther);
    return {
      events: r.events,
      birds: mean(r.levels, 1, 9),
      service: mean(r.levels, 70, 200),
      peak: r.metrics.peak,
    };
  },
  /** A full strike at full volume. */
  async loud() {
    const r = await render(45, farther, [], 1);
    return { peak: r.metrics.peak, finite: r.metrics.finite };
  },
  /** 不要 in the middle of the 早课, and a distance change in the middle of another. */
  async live() {
    const off = await render(115, farther, [
      { at: 90, name: 'service', value: 'off' },
    ]);
    const near = await render(115, farther, [
      { at: 90, name: 'distance', value: 'yard' },
    ]);
    return {
      offBefore: mean(off.levels, 75, 89),
      offAfter: mean(off.levels, 97, 112),
      nearBefore: mean(near.levels, 75, 89),
      nearAfter: mean(near.levels, 92, 112),
    };
  },
  /** 早课 off from the start: the bell keeps its own rhythm. */
  async none() {
    const r = await render(120, { distance: 'farther', service: 'off' });
    return { events: r.events };
  },
};
window.templeTests = templeTests;
