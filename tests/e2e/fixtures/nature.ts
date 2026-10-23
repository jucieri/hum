import { createEngine } from '../../../src/audio/engine';
import { analyse } from '../helpers/audio-metrics';
import { kw } from '../helpers/metric-weighting';
import { recording } from '../../../src/audio/recording';
import { NodePool } from '../../../src/audio/node-pool';
import { rng } from '../../../src/audio/rng';
type Id = 'relax' | 'recovery';
async function render(id: Id, recorded: boolean) {
  const context = new OfflineAudioContext(2, 24000 * 180, 24000);
  const trace: { time: number; duration: number; offsets: number[] }[] = [];
  let sample: AudioBuffer | undefined;
  if (recorded) {
    const response = await fetch(
      id === 'relax' ? '/assets-src/sea-a.m4a' : '/audio/rain-a.m4a',
    );
    if (!response.ok) throw new Error('Missing measurement candidate');
    sample = await context.decodeAudioData(await response.arrayBuffer());
  }
  const engine = createEngine({
    context,
    recorded,
    recordings: { [id === 'relax' ? 'sea-a' : 'rain-a']: sample },
    onSegment: (time, duration, offsets) =>
      trace.push({ time, duration, offsets }),
  });
  engine.start(id, 427, { phaseOverride: 'afternoon' });
  engine.prepareOffline(180);
  const buffer = await context.startRendering();
  engine.dispose();
  const weighted = [
    kw(buffer.getChannelData(0), 24000),
    kw(buffer.getChannelData(1), 24000),
  ];
  const levels = Array.from({ length: 180 }, (_, second) => {
    let sum = 0;
    for (let i = second * 24000; i < (second + 1) * 24000; i++)
      sum += weighted[0]![i]! ** 2 + weighted[1]![i]! ** 2;
    return -0.691 + 10 * Math.log10(sum / 24000 + 1e-12);
  });
  // Compare each crossfade window with the quieter of its adjacent six-second windows.
  const mean = (a: number[]) =>
    10 * Math.log10(a.reduce((n, v) => n + 10 ** (v / 10), 0) / a.length);
  const dips = trace
    .slice(1)
    .filter((s) => s.time + 12 < 180)
    .map((s) => {
      const at = Math.ceil(s.time);
      const baseline = Math.min(
        mean(levels.slice(at - 6, at)),
        mean(levels.slice(at + 6, at + 12)),
      );
      return Math.max(0, baseline - Math.min(...levels.slice(at, at + 6)));
    });
  return { metrics: analyse(buffer, 0), trace, dips, buffer };
}
async function compare(id: Id) {
  const before = await render(id, false),
    after = await render(id, true),
    again = await render(id, true);
  let difference = 0;
  for (let c = 0; c < 2; c++) {
    const a = after.buffer.getChannelData(c),
      b = again.buffer.getChannelData(c);
    for (let i = 0; i < a.length; i++)
      difference = Math.max(difference, Math.abs(a[i]! - b[i]!));
  }
  return {
    before: before.metrics,
    after: after.metrics,
    trace: after.trace,
    secondTrace: again.trace,
    difference,
    dips: after.dips,
  };
}
async function pairedWindow() {
  const context = new OfflineAudioContext(2, 24000 * 12, 24000);
  const pool = new NodePool(true),
    input = context.createBuffer(1, 24000 * 60, 24000);
  input.getChannelData(0).fill(0.1);
  const merger = context.createChannelMerger(2),
    tap = context.createGain();
  tap.connect(merger, 0, 0);
  merger.connect(context.destination);
  const trace: { time: number; offsets: number[] }[] = [];
  recording(context, pool, (node) => node.connect(merger, 0, 1), {
    buffer: input,
    random: rng(70427),
    pair: true,
    tap,
    from: 2,
    until: 9,
    layer: 'amb',
    level: 1,
    highpass: 40,
    frequency: 2400,
    compressor: {
      threshold: -40,
      knee: 10,
      ratio: 3.5,
      attack: 0.25,
      release: 1.5,
    },
    minimum: 30,
    maximum: 50,
    crossfade: 1,
    onSegment: (time, _duration, offsets) => trace.push({ time, offsets }),
    schedule: (step, duration) => {
      let t = 0.15,
        i = 0;
      while (t < 12) {
        step(t, i++);
        t += duration(i);
      }
    },
  });
  const buffer = await context.startRendering();
  pool.dispose();
  const rms = (channel: number, from: number, until: number) => {
    const data = buffer.getChannelData(channel);
    let sum = 0;
    for (let i = from * 24000; i < until * 24000; i++) sum += data[i]! ** 2;
    return Math.sqrt(sum / ((until - from) * 24000));
  };
  return {
    trace,
    before: rms(0, 0, 2),
    raw: rms(0, 4, 7),
    filtered: rms(1, 4, 7),
    after: rms(0, 10, 12),
  };
}
window.natureTests = { compare, pairedWindow };
declare global {
  interface Window {
    natureTests: { compare: typeof compare; pairedWindow: typeof pairedWindow };
  }
}
