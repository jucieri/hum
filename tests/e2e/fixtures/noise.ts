import { ModuleCtx } from '../../../src/audio/module';
import { createGraph } from '../../../src/audio/graph';
import { recipes } from '../../../src/audio/recipes';
import { phaseById } from '../../../src/audio/phase';
import { defaultBias } from '../../../src/audio/bias';
import type { ModuleId } from '../../../src/content/types';
import { waveCorrelation } from '../helpers/wave-correlation';
import { analyse } from '../helpers/audio-metrics';
import { noiseBuffer } from '../../../src/audio/buffers';

async function sixSecondLoop() {
  const context = new OfflineAudioContext(2, 24000 * 150, 24000);
  const noise = noiseBuffer(context, 'brown');
  const buffer = context.createBuffer(2, 24000 * 6, 24000);
  for (let channel = 0; channel < 2; channel++)
    buffer.copyToChannel(
      noise.getChannelData(channel).subarray(0, buffer.length),
      channel,
    );
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(context.destination);
  source.start();
  const output = await context.startRendering();
  source.disconnect();
  return [0, 1].map((channel) =>
    waveCorrelation(output.getChannelData(channel).subarray(40 * 24000), 24000),
  );
}

async function noiseOnly(id: ModuleId, stall: boolean, disableLfo = false) {
  const context = new OfflineAudioContext(2, 24000 * 150, 24000);
  const graph = createGraph(context, 'standard');
  const { master, reverb, buffers } = graph;
  master.gain.value = 1.6;
  const phase = phaseById('afternoon'),
    bias = defaultBias();
  const module = new ModuleCtx(id, 427, {
    context,
    master,
    reverb,
    buffers,
    phase,
    bias,
    quality: () => 'standard',
    events: [],
    // Sleep v10 builds its own voices: only its synthetic beds (sea, wind, far surf, air) sound.
    ...(id === 'sleep' ? { hall: graph.hall(), parts: ['noise', 'env'] } : {}),
  });
  module.pad = () => {};
  module.pluck = () => {};
  module.boing = () => {};
  module.drone = () => context.createOscillator();
  if (disableLfo) {
    const original = module.noise;
    module.noise = (kind, options) =>
      original(kind, {
        ...options,
        lfoDepth: 0,
        gainLfoDepth: 0,
      });
  }
  recipes[id](module, phase, bias);
  module.fadeIn(0.3);
  module.pump(stall ? 70 : 150);
  const buffer = await context.startRendering();
  module.dispose();
  graph.dispose();
  const levels: number[] = [];
  for (let second = 90; second < 150; second += 10) {
    let power = 0;
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      for (let i = second * 24000; i < (second + 10) * 24000; i++)
        power += data[i]! ** 2;
    }
    levels.push(10 * Math.log10(power / (2 * 10 * 24000)));
  }
  const correlation = stall
    ? []
    : [0, 1].map((channel) =>
        waveCorrelation(
          buffer.getChannelData(channel).subarray(40 * 24000),
          24000,
        ),
      );
  return {
    correlation,
    levels,
    spread: Math.max(...levels) - Math.min(...levels),
  };
}

async function boundedBed() {
  const context = new OfflineAudioContext(2, 24000 * 16, 24000);
  const graph = createGraph(context, 'standard');
  graph.master.gain.value = 1;
  const module = new ModuleCtx('focus', 427, {
    context,
    master: graph.master,
    reverb: graph.reverb,
    buffers: graph.buffers,
    phase: phaseById('afternoon'),
    bias: defaultBias(),
    quality: () => 'standard',
    events: [],
  });
  module.noise('pink', { layer: 'amb', from: 3, until: 12, wet: 0 });
  module.fadeIn(0.3);
  module.pump(16);
  const buffer = await context.startRendering();
  module.dispose();
  graph.dispose();
  const data = buffer.getChannelData(0);
  const rms = (from: number, until: number) => {
    let power = 0;
    for (let i = from * 24000; i < until * 24000; i++) power += data[i]! ** 2;
    return Math.sqrt(power / ((until - from) * 24000));
  };
  return { before: rms(0, 3), during: rms(5, 9), after: rms(13, 16) };
}

export const noiseTests = { noiseOnly, boundedBed, sixSecondLoop, analyse };
declare global {
  interface Window {
    noiseTests: typeof noiseTests;
  }
}
window.noiseTests = noiseTests;
