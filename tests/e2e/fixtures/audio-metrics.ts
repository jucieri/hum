export async function metrics(buffer: AudioBuffer) {
  let peak = 0,
    energy = 0,
    delta = 0,
    finite = true;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i++) {
      const value = data[i]!;
      finite &&= Number.isFinite(value);
      peak = Math.max(peak, Math.abs(value));
      energy += value * value;
      if (i) delta = Math.max(delta, Math.abs(value - data[i - 1]!));
    }
  }
  return {
    peak,
    rms: Math.sqrt(energy / (buffer.length * buffer.numberOfChannels)),
    delta,
    finite,
  };
}
