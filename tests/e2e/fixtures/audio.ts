import { createEngine } from '../../../src/audio/engine';
import { getBuffers } from '../../../src/audio/buffers';
import type { ModuleId } from '../../../src/content/types';
import { compare, cradleDensity } from './offline';
import { metrics } from './audio-metrics';

async function controls() {
  const context = new OfflineAudioContext(2, 48000 * 8, 48000);
  const engine = createEngine({ context });
  engine.start('deep', 427, { phaseOverride: 'afternoon' });
  // Schedule incrementally so changes use the real offline audio clock.
  const operations = [
    { at: 1, run: () => engine.setVolume(1) },
    { at: 2, run: () => engine.setMix('harm', 0) },
    {
      at: 3,
      run: () =>
        engine.start('wobble', 427, {
          phaseOverride: 'afternoon',
          crossfade: 0.2,
        }),
    },
    {
      at: 3.01,
      run: () => engine.start('relax', 427, { phaseOverride: 'afternoon' }),
    },
    {
      at: 3.02,
      run: () => engine.start('cradle', 427, { phaseOverride: 'afternoon' }),
    },
    { at: 4, run: () => engine.pause(8) },
    { at: 4.5, run: () => engine.resume() },
    { at: 5, run: () => engine.setMix('bass', 1.5) },
    { at: 6, run: () => engine.setQuality('lite') },
    { at: 7, run: () => engine.setVolume(0) },
  ];
  const pending = operations.map(({ at, run }, index) =>
    context.suspend(at).then(() => {
      run();
      engine.prepareOffline(operations[index + 1]?.at ?? 8);
      void context.resume();
    }),
  );
  engine.prepareOffline(1);
  const buffer = await context.startRendering();
  await Promise.all(pending);
  engine.dispose();
  return metrics(buffer);
}

async function lifecycle() {
  const context = new AudioContext();
  let active = 0;
  const unstopped = new Set<OscillatorNode>();
  const original = context.createOscillator.bind(context);
  context.createOscillator = () => {
    const node = original();
    active++;
    unstopped.add(node);
    const stop = node.stop.bind(node);
    node.stop = (when = 0) => {
      if (when <= context.currentTime) unstopped.delete(node);
      stop(when);
    };
    node.addEventListener(
      'ended',
      () => {
        active--;
        unstopped.delete(node);
      },
      { once: true },
    );
    return node;
  };
  const engine = createEngine({ context });
  const ids: ModuleId[] = [
    'focus',
    'deep',
    'relax',
    'sleep',
    'recovery',
    'cradle',
    'wobble',
  ];
  for (let i = 0; i < 50; i++)
    engine.start(ids[i % ids.length]!, 427, { crossfade: 0.01 });
  await new Promise((resolve) => setTimeout(resolve, 800));
  const before = { active, debug: engine.debug?.() };
  engine.dispose();
  await new Promise((resolve) => setTimeout(resolve, 100));
  return { before, after: unstopped.size, state: context.state };
}

function cachedBuffers() {
  const context = new OfflineAudioContext(2, 48000, 48000);
  return getBuffers(context) === getBuffers(context);
}
export const audioTests = {
  compare,
  cradleDensity,
  controls,
  lifecycle,
  cachedBuffers,
};
declare global {
  interface Window {
    audioTests: typeof audioTests;
    lifecycleResult?: ReturnType<typeof lifecycle>;
  }
}
window.audioTests = audioTests;
document.querySelector('#run')?.addEventListener('click', () => {
  window.lifecycleResult = lifecycle();
});
