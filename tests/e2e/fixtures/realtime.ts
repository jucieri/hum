import { ModuleCtx } from '../../../src/audio/module';
import { getBuffers } from '../../../src/audio/buffers';
import { defaultBias } from '../../../src/audio/bias';
import { phaseById } from '../../../src/audio/phase';
import { rng } from '../../../src/audio/rng';

async function realtime() {
  const ctx = new AudioContext({ sampleRate: 48000 });
  await ctx.audioWorklet.addModule('/tests/e2e/fixtures/block-meter.js');
  const master = ctx.createGain();
  const module = new ModuleCtx('focus', 427, {
    context: ctx,
    master,
    reverb: ctx.createConvolver(),
    buffers: getBuffers(ctx),
    quality: () => 'standard',
    events: [],
    phase: phaseById('afternoon'),
    bias: defaultBias(),
  });
  const meter = new AudioWorkletNode(ctx, 'block-meter');
  const mute = ctx.createGain();
  mute.gain.value = 0;
  master.connect(meter).connect(mute).connect(ctx.destination);
  module.fadeIn(0.01);
  function voice(gain: number, duration?: number) {
    module.pool.group(() => {
      const osc = module.pool.source(ctx.createOscillator(), true);
      const level = module.pool.track(ctx.createGain());
      osc.frequency.value = 220;
      level.gain.value = gain;
      osc.connect(level);
      module.out(level, 0, 'amb');
      osc.start();
      if (duration !== undefined) osc.stop(ctx.currentTime + duration);
    });
  }
  voice(0.5);
  await ctx.resume();
  const random = rng(427);
  const started = performance.now();
  let added = 0;
  const interval = setInterval(() => {
    const expected = Math.floor(((performance.now() - started) / 1000) * 120);
    while (added < expected) {
      voice(0, random() * 0.4);
      added++;
    }
  }, 8);
  try {
    const result = await new Promise<{
      blocks: number;
      silent: number;
      missing: number;
    }>((resolve) => {
      meter.port.onmessage = (
        event: MessageEvent<{
          blocks: number;
          silent: number;
          missing: number;
        }>,
      ) => resolve(event.data);
    });
    return { ...result, added, seconds: (performance.now() - started) / 1000 };
  } finally {
    clearInterval(interval);
    module.dispose();
    await ctx.close();
  }
}
declare global {
  interface Window {
    realtimeResult?: ReturnType<typeof realtime>;
  }
}
document.querySelector('#run')!.addEventListener('click', () => {
  window.realtimeResult = realtime();
});
