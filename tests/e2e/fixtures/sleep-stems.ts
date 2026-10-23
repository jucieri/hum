// Sleep v10 stems and budgets: the pad has no dropouts, it follows the real sea, oscillator
// counts, power-save loudness and the 5 s fade-in from silence.
import { createEngine } from '../../../src/audio/engine';
import { analyse } from '../helpers/audio-metrics';
import { kw } from '../helpers/metric-weighting';
import { product, recordings, reference, SR } from './sleep-render';

async function render(
  seed: number,
  parts: string[],
  real: boolean,
  seconds = 231,
) {
  const { context, graph, module } = await product(seed, {
    seconds,
    parts,
    real,
    render: true,
  });
  const buffer = await context.startRendering();
  module.dispose();
  graph.dispose();
  return buffer;
}
/** The reference engine's pad alone with the synthetic sea, rendered the same way. */
async function referencePad(seed: number) {
  const context = new OfflineAudioContext(2, 231 * SR, SR);
  const G = reference().createGraph(context);
  G.master.gain.value = 1.6;
  const M = reference().makeModule(G, 'candidate', seed, {
    parts: ['pad'],
    real: false,
  });
  M.fadeIn(0.3);
  M.pump(233);
  return context.startRendering();
}
/** 50 ms level of the pad alone minus its ±1 s moving average, 20–230 s (synthetic sea). */
async function flutter(seed: number, of: 'product' | 'reference' = 'product') {
  const b =
      of === 'product'
        ? await render(seed, ['pad'], false)
        : await referencePad(seed),
    L = b.getChannelData(0),
    R = b.getChannelData(1),
    hop = SR / 20,
    env: number[] = [];
  for (let i = 20 * SR; i + hop <= 230 * SR; i += hop) {
    let m = 0;
    for (let j = i; j < i + hop; j++) m += L[j]! ** 2 + R[j]! ** 2;
    env.push(10 * Math.log10(m / hop + 1e-12));
  }
  const half = 20,
    res: number[] = [];
  for (let i = half; i < env.length - half; i++) {
    let a = 0;
    for (let j = i - half; j < i + half; j++) a += env[j]!;
    res.push(env[i]! - a / (2 * half));
  }
  const mean = res.reduce((x, v) => x + v, 0) / res.length;
  const sd = Math.sqrt(
    res.reduce((x, v) => x + (v - mean) ** 2, 0) / res.length,
  );
  return { sd, deepest: Math.min(...res) };
}
/** One-second K-weighted levels (dB) from 20 to 230 s. */
function seconds(b: AudioBuffer) {
  const l = kw(b.getChannelData(0), SR),
    r = kw(b.getChannelData(1), SR);
  return Array.from({ length: 210 }, (_, k) => {
    let m = 0;
    for (let i = (20 + k) * SR; i < (21 + k) * SR; i++)
      m += l[i]! ** 2 + r[i]! ** 2;
    return 10 * Math.log10(m / SR + 1e-12);
  });
}
/** Pad against the real sea: correlation of detrended levels by lag, and the level difference. */
async function follow(seed: number) {
  const sea = seconds(await render(seed, ['noise'], true)),
    pad = seconds(await render(seed, ['pad'], true));
  const detrend = (a: number[]) =>
    a.map((v, i) => {
      const w = a.slice(Math.max(0, i - 30), i + 31);
      return v - w.reduce((x, y) => x + y, 0) / w.length;
    });
  const s = detrend(sea),
    p = detrend(pad);
  const corr = (lag: number) => {
    const x = s.slice(0, s.length - lag),
      y = p.slice(lag);
    const mx = x.reduce((a, b) => a + b, 0) / x.length,
      my = y.reduce((a, b) => a + b, 0) / y.length;
    let n = 0,
      dx = 0,
      dy = 0;
    x.forEach((v, i) => {
      n += (v - mx) * (y[i]! - my);
      dx += (v - mx) ** 2;
      dy += (y[i]! - my) ** 2;
    });
    return n / Math.sqrt(dx * dy);
  };
  const energy = (a: number[]) =>
    10 * Math.log10(a.reduce((x, v) => x + 10 ** (v / 10), 0));
  return {
    byLag: [0, 1, 2, 3, 4].map(corr),
    padMinusSea: energy(pad) - energy(sea),
  };
}
/** Peak number of oscillators and buffer sources alive at once over a whole night. */
async function budget(seed: number, quality: 'standard' | 'lite') {
  const spans = {
    osc: [] as [number, number][],
    buf: [] as [number, number][],
  };
  const proto = OfflineAudioContext.prototype as unknown as Record<
    string,
    () => AudioScheduledSourceNode
  >;
  const originals = {
    osc: proto.createOscillator!,
    buf: proto.createBufferSource!,
  };
  const wrap = (kind: 'osc' | 'buf') =>
    function (this: BaseAudioContext) {
      const node = originals[kind].call(this) as AudioBufferSourceNode,
        span: [number, number] = [NaN, Infinity],
        start = node.start.bind(node),
        stop = node.stop.bind(node);
      spans[kind].push(span);
      node.start = (t = 0, offset?: number, duration?: number) => (
        (span[0] = t),
        start(t, offset, duration)
      );
      node.stop = (t = 0) => ((span[1] = Math.min(span[1], t)), stop(t));
      return node;
    };
  const peak = (list: [number, number][]) => {
    const events = list
      .filter(([a]) => !Number.isNaN(a))
      .flatMap(
        ([a, b]) =>
          [
            [a, 1],
            [Math.min(b, 3600), -1],
          ] as [number, number][],
      )
      .sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    let count = 0,
      most = 0;
    for (const [, d] of events) most = Math.max(most, (count += d));
    return most;
  };
  let result = { oscillators: 0, sources: 0 };
  proto.createOscillator = wrap('osc');
  proto.createBufferSource = wrap('buf');
  try {
    const { module, graph } = await product(seed, {
      seconds: 3600,
      real: true,
      quality,
    });
    // Count before disposing: disposal stops every source at time 0.
    result = { oscillators: peak(spans.osc), sources: peak(spans.buf) };
    module.dispose();
    graph.dispose();
  } finally {
    proto.createOscillator = originals.osc;
    proto.createBufferSource = originals.buf;
  }
  return result;
}
/** Integrated loudness of the first 240 s, standard against power-save (recordings). */
async function lite(seed: number) {
  const run = async (quality: 'standard' | 'lite') => {
    const { context, graph, module } = await product(seed, {
      seconds: 240,
      real: true,
      quality,
      render: true,
    });
    const b = await context.startRendering();
    module.dispose();
    graph.dispose();
    return analyse(b, 0).lufs;
  };
  return { standard: await run('standard'), lite: await run('lite') };
}
/** Module gain of a sleep started from silence by the engine, read while rendering. */
async function fadeIn() {
  const context = new OfflineAudioContext(2, SR * 8, SR);
  const { sea, wind } = await recordings();
  const engine = createEngine({
    context,
    recordings: { 'sleep-sea': sea, 'sleep-wind': wind },
  });
  engine.start('sleep', 427, { phaseOverride: 'night' });
  engine.prepareOffline(8);
  const read = () =>
    (
      engine as unknown as { debug: () => { current?: { gain: number } } }
    ).debug().current?.gain ?? NaN;
  const samples: Record<string, number> = {};
  for (const t of [1, 2.5, 4.9, 6])
    void context.suspend(t).then(() => {
      samples[t] = read();
      void context.resume();
    });
  await context.startRendering();
  engine.dispose();
  return samples;
}
window.sleepStems = { flutter, follow, budget, lite, fadeIn };
declare global {
  interface Window {
    sleepStems: {
      flutter: typeof flutter;
      follow: typeof follow;
      budget: typeof budget;
      lite: typeof lite;
      fadeIn: typeof fadeIn;
    };
  }
}
