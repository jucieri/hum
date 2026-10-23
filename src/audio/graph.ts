import { highpass } from './highpass';
import { getBuffers, hallImpulse } from './buffers';
import type { Quality } from './types';
export function createGraph(ctx: BaseAudioContext, quality: Quality) {
  const master = ctx.createGain();
  master.gain.value = 0;
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -16;
  compressor.knee.value = 10;
  compressor.ratio.value = 3;
  compressor.attack.value = 0.01;
  compressor.release.value = 0.4;
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  master.connect(compressor);
  compressor.connect(analyser);
  analyser.connect(ctx.destination);
  const buffers = getBuffers(ctx),
    reverb = ctx.createConvolver();
  reverb.buffer = buffers.impulse;
  const damp = ctx.createBiquadFilter();
  damp.type = 'lowpass';
  damp.frequency.value = 4200;
  const verbGain = ctx.createGain();
  verbGain.gain.value = quality === 'lite' ? 0 : 0.75;
  reverb.connect(damp);
  damp.connect(verbGain);
  verbGain.connect(master);
  // Sleep v10 hall (DESIGN §8.13): built on first use, its 6.5 s impulse is large.
  let hallNodes: AudioNode[] | undefined;
  const hallGain = ctx.createGain();
  hallGain.gain.value = quality === 'lite' ? 0 : 0.7;
  function hall(): AudioNode {
    if (hallNodes) return hallNodes[0]!;
    const pre = ctx.createDelay(0.1);
    pre.delayTime.value = 0.03;
    const convolver = ctx.createConvolver();
    convolver.buffer = hallImpulse(ctx);
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 3200;
    const high = highpass(ctx, 120, 1);
    pre.connect(convolver);
    convolver.connect(low);
    low.connect(high);
    high.connect(hallGain);
    hallGain.connect(master);
    hallNodes = [pre, convolver, low, high];
    return pre;
  }
  return {
    ctx,
    master,
    analyser,
    reverb,
    verbGain,
    hall,
    hallGain,
    buffers,
    data: new Float32Array(1024),
    dispose: () =>
      // Both modules have been stopped before their shared graph is detached.
      [
        master,
        compressor,
        analyser,
        reverb,
        damp,
        verbGain,
        hallGain,
        ...(hallNodes ?? []),
      ].forEach((node) => node.disconnect()),
  };
}
export type AudioGraph = ReturnType<typeof createGraph>;
