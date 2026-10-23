import { createEngine } from '../../../src/audio/engine';
import { analyse } from '../helpers/audio-metrics';
import { kw } from '../helpers/metric-weighting';
import { recording } from '../../../src/audio/recording';
import { NodePool } from '../../../src/audio/node-pool';
import { rng } from '../../../src/audio/rng';
import { ModuleCtx } from '../../../src/audio/module';
import { createGraph } from '../../../src/audio/graph';
import { recipes } from '../../../src/audio/recipes';
import { phaseById } from '../../../src/audio/phase';
import { defaultBias } from '../../../src/audio/bias';
type Id = 'relax' | 'recovery';
const SR = 24000;
async function load(id: Id, context: BaseAudioContext) {
  const response = await fetch(
    id === 'relax' ? '/audio/sea-a.m4a' : '/audio/rain-a.m4a',
  );
  if (!response.ok) throw new Error('Missing recording');
  return context.decodeAudioData(await response.arrayBuffer());
}
// One-second K-weighted levels of a rendered buffer.
function seconds(buffer: AudioBuffer) {
  const weighted = [
    kw(buffer.getChannelData(0), SR),
    kw(buffer.getChannelData(1), SR),
  ];
  return Array.from({ length: Math.floor(buffer.length / SR) }, (_, second) => {
    let sum = 0;
    for (let i = second * SR; i < (second + 1) * SR; i++)
      sum += weighted[0]![i]! ** 2 + weighted[1]![i]! ** 2;
    return -0.691 + 10 * Math.log10(sum / SR + 1e-12);
  });
}
const energyMean = (a: number[]) =>
  10 * Math.log10(a.reduce((n, v) => n + 10 ** (v / 10), 0) / a.length);
// The quieter of the six-second windows before and after `at`, minus the lowest
// one-second level in the six seconds from `at` (the crossfade length).
function dipAt(levels: number[], at: number) {
  const baseline = Math.min(
    energyMean(levels.slice(at - 6, at)),
    energyMean(levels.slice(at + 6, at + 12)),
  );
  return Math.max(0, baseline - Math.min(...levels.slice(at, at + 6)));
}
async function render(id: Id, recorded: boolean) {
  const context = new OfflineAudioContext(2, 24000 * 180, 24000);
  const trace: { time: number; duration: number; offsets: number[] }[] = [];
  let sample: AudioBuffer | undefined;
  if (recorded) sample = await load(id, context);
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
  const levels = seconds(buffer);
  const dips = trace
    .slice(1)
    .filter((segment) => segment.time + 12 < 180)
    .map((segment) => dipAt(levels, Math.ceil(segment.time)));
  return { metrics: analyse(buffer, 0), trace, dips, buffer };
}
// Only the recording sounds: every synthetic bed is silenced and the music is stubbed out,
// so crossfade dips can be compared with the recording's own dips away from crossfades.
async function materialOnly(id: Id) {
  const context = new OfflineAudioContext(2, SR * 180, SR);
  const graph = createGraph(context, 'standard');
  graph.master.gain.value = 1.6;
  const sample = await load(id, context);
  const phase = phaseById('afternoon'),
    bias = defaultBias();
  const trace: number[] = [];
  const module = new ModuleCtx(id, 427, {
    context,
    master: graph.master,
    reverb: graph.reverb,
    buffers: graph.buffers,
    phase,
    bias,
    quality: () => 'standard',
    events: [],
    nature: {
      buffer: sample,
      ready: Promise.resolve(sample),
      release: () => {},
    },
    onSegment: (time) => trace.push(time),
  });
  module.pad = () => {};
  module.pluck = () => {};
  module.boing = () => {};
  module.drone = () => context.createOscillator();
  const noise = module.noise;
  module.noise = (kind, options) =>
    noise(kind, { ...options, level: 0, gainLfoDepth: 0 });
  recipes[id](module, phase, bias);
  module.loadNature();
  module.fadeIn(0.3);
  module.pump(180);
  const buffer = await context.startRendering();
  module.dispose();
  graph.dispose();
  const levels = seconds(buffer);
  const fades = trace.slice(1).map(Math.ceil);
  const crossfade = fades
    .filter((at) => at + 12 < 180)
    .map((at) => dipAt(levels, at));
  // The same statistic wherever its 18-second span stays clear of every crossfade.
  const elsewhere: number[] = [];
  for (let at = 14; at + 12 < 180; at++)
    if (fades.every((f) => at + 12 <= f - 1 || at - 6 >= f + 7))
      elsewhere.push(dipAt(levels, at));
  const sorted = [...elsewhere].sort((x, y) => x - y);
  return {
    fades,
    crossfade,
    elsewhereCount: elsewhere.length,
    elsewhere95: sorted[Math.floor(sorted.length * 0.95)] ?? 0,
    elsewhereMax: sorted.at(-1) ?? 0,
  };
}
// The crossfade law on stationary white noise: the level must not move during a crossfade.
async function stationaryCrossfade() {
  const context = new OfflineAudioContext(1, SR * 180, SR);
  const pool = new NodePool(true),
    input = context.createBuffer(1, SR * 120, SR),
    random = rng(1234);
  const data = input.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
  const fades: number[] = [];
  recording(context, pool, (node) => node.connect(context.destination), {
    buffer: input,
    random: rng(70427),
    layer: 'amb',
    level: 1,
    frequency: 11000,
    minimum: 30,
    maximum: 50,
    crossfade: 6,
    points: 48,
    onSegment: (time) => fades.push(time),
    schedule: (step, duration) => {
      let t = 0.15,
        i = 0;
      while (t < 180) {
        step(t, i++);
        t += duration(i);
      }
    },
  });
  const buffer = await context.startRendering();
  pool.dispose();
  const out = buffer.getChannelData(0);
  const level = (from: number) => {
    let sum = 0;
    for (let i = from * SR; i < (from + 1) * SR; i++) sum += out[i]! ** 2;
    return 10 * Math.log10(sum / SR);
  };
  const all = Array.from({ length: 172 }, (_, k) => level(k + 7));
  const reference = [...all].sort((x, y) => x - y)[Math.floor(all.length / 2)]!;
  const during = fades
    .slice(1)
    .filter((f) => f + 7 < 180)
    .flatMap((f) =>
      Array.from({ length: 6 }, (_, k) => level(Math.floor(f) + k) - reference),
    );
  return {
    fades: fades.length,
    worst: Math.max(...during.map(Math.abs)),
  };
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
    material: await materialOnly(id),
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
window.natureTests = { compare, pairedWindow, stationaryCrossfade };
declare global {
  interface Window {
    natureTests: {
      compare: typeof compare;
      pairedWindow: typeof pairedWindow;
      stationaryCrossfade: typeof stationaryCrossfade;
    };
  }
}
