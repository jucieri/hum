class BlockMeter extends AudioWorkletProcessor {
  blocks = 0;
  silent = 0;
  missing = 0;
  frames = 0;
  reported = false;
  process(inputs, outputs) {
    const input = inputs[0]?.[0];
    const output = outputs[0][0];
    this.blocks++;
    this.frames += output.length;
    if (input) output.set(input);
    if (this.blocks > 200 && !this.reported) {
      let energy = 0;
      for (const sample of input ?? []) energy += sample * sample;
      if (!input) this.missing++;
      if (!input || Math.sqrt(energy / input.length) < 0.05) this.silent++;
    }
    if (this.frames >= sampleRate * 20 && !this.reported) {
      this.reported = true;
      this.port.postMessage({
        blocks: this.blocks,
        silent: this.silent,
        missing: this.missing,
      });
    }
    return true;
  }
}
registerProcessor('block-meter', BlockMeter);
