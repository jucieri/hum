import type { AudioGraph } from './graph';
export function testTone(graph: AudioGraph, pan: number): void {
  for (const [index, frequency] of [523.25, 784].entries()) {
    const osc = graph.ctx.createOscillator(),
      gain = graph.ctx.createGain(),
      stereo = graph.ctx.createStereoPanner();
    const at = graph.ctx.currentTime + index * 0.18;
    osc.frequency.value = frequency;
    stereo.pan.value = pan;
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.18, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.7);
    osc.connect(gain).connect(stereo).connect(graph.master);
    osc.start(at);
    osc.stop(at + 0.75);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
      stereo.disconnect();
    };
  }
}
