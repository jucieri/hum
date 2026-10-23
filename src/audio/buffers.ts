import { rng, type Random } from './rng';
import type { NoiseKind } from './types';
export interface Buffers {
  white: AudioBuffer;
  pink: AudioBuffer;
  brown: AudioBuffer;
  impulse: AudioBuffer;
}
const cache = new WeakMap<BaseAudioContext, Buffers>();
export function noiseBuffer(
  ctx: BaseAudioContext,
  kind: NoiseKind,
  randomFactory = rng,
): AudioBuffer {
  const sampleRate = kind === 'white' ? ctx.sampleRate : 24000;
  const len = sampleRate * 13,
    overlap = 4096;
  const buffer = ctx.createBuffer(2, len, sampleRate);
  const seed = { white: 11, pink: 12, brown: 13 }[kind];
  for (let channel = 0; channel < 2; channel++) {
    // QUESTION(Q9): Channel seeds are base + 100 and base + 200.
    const random = randomFactory(seed + (channel + 1) * 100);
    const samples = new Float32Array(len + overlap);
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0,
      last = 0;
    for (let i = 0; i < samples.length; i++) {
      const white = random() * 2 - 1;
      if (kind === 'white') samples[i] = white * 0.5;
      else if (kind === 'pink') {
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        samples[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      } else {
        last = (last + 0.02 * white) / 1.02;
        samples[i] = last * 3.5;
      }
    }
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < len; i++)
      data[i] =
        i < overlap
          ? (samples[i] ?? 0) * (i / overlap) +
            (samples[len + i] ?? 0) * (1 - i / overlap)
          : (samples[i] ?? 0);
  }
  return buffer;
}
export function impulse(
  ctx: BaseAudioContext,
  random: Random = rng(4),
): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * 3.4),
    buffer = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < len; i++)
      data[i] = (random() * 2 - 1) * Math.pow(1 - i / len, 2.8);
  }
  return buffer;
}
// Sleep v10 hall: 6.5 s stereo noise, decay exponent 3.4, channel seeds 40 and 41
// (as dev/sleep-reference/sleep-engine.js).
const halls = new WeakMap<BaseAudioContext, AudioBuffer>();
export function hallImpulse(ctx: BaseAudioContext): AudioBuffer {
  const existing = halls.get(ctx);
  if (existing) return existing;
  const len = Math.floor(ctx.sampleRate * 6.5),
    buffer = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const random = rng(40 + channel),
      data = buffer.getChannelData(channel);
    for (let i = 0; i < len; i++)
      data[i] = (random() * 2 - 1) * Math.pow(1 - i / len, 3.4);
  }
  halls.set(ctx, buffer);
  return buffer;
}
export function getBuffers(ctx: BaseAudioContext): Buffers {
  const existing = cache.get(ctx);
  if (existing) return existing;
  const value = {
    white: noiseBuffer(ctx, 'white'),
    pink: noiseBuffer(ctx, 'pink'),
    brown: noiseBuffer(ctx, 'brown'),
    impulse: impulse(ctx),
  };
  cache.set(ctx, value);
  return value;
}
