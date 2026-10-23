/**
 * A fixed high-pass with the Web Audio biquad formula (Q in dB), built as an IIRFilterNode.
 * Chrome renders a low-cutoff BiquadFilterNode high-pass a little differently from run to run:
 * in sleep v10 (28 Hz output, 80 Hz pad, 120 Hz hall) two renders differed by up to 5e-5, which
 * breaks the offline determinism rule (AGENTS §6). The IIR node has the same response (within
 * 0.01 dB) and gives the same samples every time. Used for the fixed high-passes of sleep v10.
 */
export function highpass(
  ctx: BaseAudioContext,
  frequency: number,
  qDb: number,
): IIRFilterNode {
  const w = (2 * Math.PI * frequency) / ctx.sampleRate,
    c = Math.cos(w),
    a = Math.sin(w) / (2 * Math.pow(10, qDb / 20));
  return ctx.createIIRFilter(
    [(1 + c) / 2, -(1 + c), (1 + c) / 2],
    [1 + a, -2 * c, 1 - a],
  );
}
