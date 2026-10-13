import { createEngine } from '../../../src/audio/engine';
import { getBuffers } from '../../../src/audio/buffers';
import type { ModuleId } from '../../../src/content/types';
import type { Quality } from '../../../src/audio/types';

export async function metrics(buffer: AudioBuffer) {
  let peak = 0,
    energy = 0,
    delta = 0,
    finite = true;
  const samples = new Float32Array(buffer.length * buffer.numberOfChannels);
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel);
    samples.set(data, channel * data.length);
    for (let i = 0; i < data.length; i++) {
      const value = data[i]!;
      finite &&= Number.isFinite(value);
      peak = Math.max(peak, Math.abs(value));
      energy += value * value;
      if (i) delta = Math.max(delta, Math.abs(value - data[i - 1]!));
    }
  }
  const digest = await crypto.subtle.digest('SHA-256', samples.buffer);
  const hash = [...new Uint8Array(digest)]
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('');
  return { peak, rms: Math.sqrt(energy / samples.length), delta, finite, hash };
}

async function render(id: ModuleId, quality: Quality = 'standard') {
  const context = new OfflineAudioContext(2, 48000 * 8, 48000);
  const engine = createEngine({ context });
  engine.setQuality(quality);
  engine.start(id, 427, { phaseOverride: 'afternoon' });
  engine.prepareOffline(8);
  const buffer = await context.startRendering();
  engine.dispose();
  return metrics(buffer);
}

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
    { at: 4, run: () => engine.pause(0.25) },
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
export const audioTests = { render, controls, lifecycle, cachedBuffers };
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
