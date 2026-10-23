// Sleep v10 in the browser: event traces against the reference, structure checks, metrics.
import { analyse } from '../helpers/audio-metrics';
import { checkSleep } from '../helpers/sleep-checks';
import {
  product,
  reference,
  SR,
  type Options,
  type Trace,
} from './sleep-render';

const cut = (trace: Trace, seconds: number) =>
  trace.filter((e) => (e.t as number) < seconds - 1.3);
/** Event trace of the product recipe (scheduling only). */
async function productTrace(
  seed: number,
  ageOffset: number,
  seconds: number,
  ticks = false,
  real = false,
) {
  const { module, trace, graph } = await product(seed, {
    ageOffset,
    seconds,
    ticks,
    real,
  });
  const key = module.key;
  module.dispose();
  graph.dispose();
  return { trace: cut(trace, seconds), key };
}
/** Event trace of the reference engine's `candidate` recipe (scheduling only). */
function referenceTrace(seed: number, ageOffset: number, seconds: number) {
  const context = new OfflineAudioContext(2, 128, SR);
  const G = reference().createGraph(context),
    trace: Trace = [];
  const M = reference().makeModule(G, 'candidate', seed, { ageOffset, trace });
  M.pump(seconds);
  return { trace: cut(trace, seconds), key: M.key };
}
const canon = (trace: Trace) =>
  JSON.stringify(
    trace.map((e) =>
      Object.fromEntries(
        Object.entries(e).map(([k, v]) => [
          k,
          typeof v === 'number' ? +v.toFixed(6) : v,
        ]),
      ),
    ),
  );
/** Product vs reference: identical events; and the structural checks on the product trace. */
async function parity(seed: number, ageOffset: number, seconds: number) {
  const mine = await productTrace(seed, ageOffset, seconds),
    ticks = await productTrace(seed, ageOffset, seconds, true),
    recorded = await productTrace(seed, ageOffset, seconds, false, true),
    theirs = referenceTrace(seed, ageOffset, seconds);
  // The foreground never depends on whether the recordings loaded (DESIGN §8.12).
  const foreground = (trace: Trace) =>
    canon(trace.filter((e) => ['fg', 'unote', 'star'].includes(e.k)));
  const a = canon(mine.trace),
    b = canon(theirs.trace);
  let firstDifference = -1;
  if (a !== b) {
    const x = JSON.parse(a) as unknown[],
      y = JSON.parse(b) as unknown[];
    firstDifference = x.findIndex(
      (e, i) => JSON.stringify(e) !== JSON.stringify(y[i]),
    );
    if (firstDifference < 0) firstDifference = Math.min(x.length, y.length);
  }
  const checks = checkSleep(mine.trace, ticks.trace, {
    key: mine.key,
    ageOffset,
    seconds,
  });
  return {
    same: a === b,
    sameKey: mine.key === theirs.key,
    sameForeground: foreground(mine.trace) === foreground(recorded.trace),
    events: mine.trace.length,
    firstDifference,
    mine:
      firstDifference >= 0
        ? mine.trace.slice(firstDifference, firstDifference + 2)
        : [],
    theirs:
      firstDifference >= 0
        ? theirs.trace.slice(firstDifference, firstDifference + 2)
        : [],
    checks,
  };
}
/** Renders the product sleep and returns the reference metrics of the buffer. */
async function metrics(seed: number, o: Options) {
  const { context, graph, module } = await product(seed, {
    ...o,
    render: true,
  });
  const buffer = await context.startRendering();
  module.dispose();
  graph.dispose();
  return analyse(buffer, 0);
}
/** Two renders of the same opening: the same events and the largest sample difference. */
async function twice(seed: number, real: boolean, seconds: number) {
  const run = async () => {
    const { context, graph, module, trace } = await product(seed, {
      seconds,
      real,
      render: true,
    });
    const buffer = await context.startRendering();
    module.dispose();
    graph.dispose();
    return { buffer, trace: canon(trace) };
  };
  const a = await run(),
    b = await run();
  let maxDifference = 0;
  for (let c = 0; c < 2; c++) {
    const x = a.buffer.getChannelData(c),
      y = b.buffer.getChannelData(c);
    for (let i = 0; i < x.length; i++)
      maxDifference = Math.max(maxDifference, Math.abs(x[i]! - y[i]!));
  }
  return { sameTrace: a.trace === b.trace, maxDifference };
}
/** The shipped sleep (the reference engine's `current`), rendered the same way, for the loudness baseline. */
async function oldSleep(seed: number) {
  const w = window as unknown as {
    __real?: boolean;
    runCase: (
      which: string,
      seed: number,
      age: number,
      seconds: number,
      trim: number,
    ) => Promise<{ lufs: number }>;
  };
  w.__real = false;
  return w.runCase('current', seed, 0, 240, 1);
}
/** The structural checks on any trace (the spec feeds broken traces to make sure they fail). */
const checkTrace = (
  trace: Trace,
  ticks: Trace,
  key: string,
  ageOffset: number,
  seconds: number,
) => checkSleep(trace, ticks, { key, ageOffset, seconds });
/** SHA-256 of the canonical event trace (numbers to six decimals). */
async function traceHash(seed: number, seconds: number) {
  const { trace } = await productTrace(seed, 0, seconds);
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(canon(trace)),
  );
  return {
    events: trace.length,
    sha256: [...new Uint8Array(digest)]
      .map((b) => b.toString(16).padStart(2, '0'))
      .join(''),
  };
}
window.sleepTests = {
  checkTrace,
  traceHash,
  twice,
  parity,
  productTrace,
  referenceTrace,
  metrics,
  oldSleep,
};
declare global {
  interface Window {
    sleepTests: {
      parity: typeof parity;
      productTrace: typeof productTrace;
      referenceTrace: typeof referenceTrace;
      metrics: typeof metrics;
      oldSleep: typeof oldSleep;
      checkTrace: typeof checkTrace;
      traceHash: typeof traceHash;
      twice: typeof twice;
    };
  }
}
