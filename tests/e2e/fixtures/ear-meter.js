class EarMeter extends AudioWorkletProcessor {
  frames = 0;
  peak = [0, 0];
  tail = [0, 0];
  recording = false;
  constructor() {
    super();
    this.port.onmessage = () => {
      this.frames = 0;
      this.peak = [0, 0];
      this.tail = [0, 0];
      this.recording = true;
    };
  }
  process(inputs) {
    if (!this.recording) return true;
    for (let channel = 0; channel < 2; channel++) {
      for (const sample of inputs[0]?.[channel] ?? []) {
        this.peak[channel] = Math.max(this.peak[channel], Math.abs(sample));
        if (this.frames > sampleRate)
          this.tail[channel] = Math.max(this.tail[channel], Math.abs(sample));
      }
    }
    this.frames += 128;
    if (this.frames >= sampleRate * 1.2) {
      this.recording = false;
      this.port.postMessage({ peak: this.peak, tail: this.tail });
    }
    return true;
  }
}
registerProcessor('ear-meter', EarMeter);
