import { getBuffers } from './buffers';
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
  return {
    ctx,
    master,
    analyser,
    reverb,
    verbGain,
    buffers,
    data: new Float32Array(1024),
    dispose: () =>
      // Both modules have been stopped before their shared graph is detached.
      [master, compressor, analyser, reverb, damp, verbGain].forEach((node) =>
        node.disconnect(),
      ),
  };
}
export type AudioGraph = ReturnType<typeof createGraph>;
