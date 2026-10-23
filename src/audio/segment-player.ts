import type { NodePool } from './node-pool';
import type { Random } from './rng';

export type Schedule = (
  step: (time: number, index: number) => void,
  duration: (index: number) => number,
) => void;

export interface SegmentOptions {
  context: BaseAudioContext;
  pool: NodePool;
  buffer: AudioBuffer;
  destination: AudioNode;
  random: Random;
  schedule: Schedule;
  minimum: number;
  maximum: number;
  crossfade: number;
  initialFade?: number;
  points?: number;
  wrapOffsets?: boolean;
  from?: number;
  until?: number;
  pair?: boolean;
  tap?: AudioNode;
  onSegment?: (time: number, duration: number, offsets: number[]) => void;
}

// A segment keeps looping until its replacement is actually scheduled.
// This preserves sound when background throttling suspends the scheduler.
export function playSegments(o: SegmentOptions): void {
  const up = Float32Array.from({ length: o.points ?? 32 }, (_, i) =>
    Math.sin((i / ((o.points ?? 32) - 1)) * Math.PI * 0.5),
  );
  const down = Float32Array.from(up, (_, i) => up[up.length - 1 - i]!);
  const origin = o.context.currentTime;
  const from = origin + (o.from ?? 0);
  const until = origin + (o.until ?? Infinity);
  let next = o.minimum;
  let current: { sources: AudioBufferSourceNode[]; gain: GainNode } | undefined;
  o.schedule(
    (time) => {
      if (time < from) {
        next = from - time;
        return;
      }
      if (time >= until) {
        current?.sources.forEach((source) => source.stop(time));
        current = undefined;
        next = 1e9;
        return;
      }
      next = Math.min(
        o.minimum + o.random() * (o.maximum - o.minimum),
        until - time,
      );
      const room = o.wrapOffsets
        ? o.buffer.duration
        : Math.max(0, o.buffer.duration - next - o.crossfade - 1.2);
      const offsets = Array.from(
        { length: o.pair ? 2 : 1 },
        () =>
          (o.wrapOffsets ? 0 : 0.1) +
          o.random() * Math.max(0, room - (o.wrapOffsets ? 0 : 0.1)),
      );
      o.onSegment?.(time, next, offsets);
      const replacement = o.pool.group(() => {
        const gain = o.pool.track(o.context.createGain());
        gain.gain.value = 0;
        const fade = Math.min(o.crossfade, (until - time) / 2);
        gain.gain.setValueCurveAtTime(
          up,
          time,
          current ? fade : Math.min(o.initialFade ?? fade, fade),
        );
        gain.connect(o.destination);
        if (o.tap) gain.connect(o.tap);
        // Whole sample frames for both the start time and the read offset: a fractional
        // difference makes the source interpolate between samples, which quietly low-passes
        // each segment by a different amount (up to −3 dB at a quarter of the sample rate).
        const at =
          Math.round(time * o.context.sampleRate) / o.context.sampleRate;
        const sources = offsets.map((offset) => {
          const source = o.pool.source(o.context.createBufferSource());
          source.buffer = o.buffer;
          source.loop = true;
          if (o.pair) {
            const level = o.pool.track(o.context.createGain());
            level.gain.value = Math.SQRT1_2;
            source.connect(level);
            level.connect(gain);
          } else source.connect(gain);
          source.start(
            at,
            Math.round(offset * o.buffer.sampleRate) / o.buffer.sampleRate,
          );
          if (Number.isFinite(until)) source.stop(until);
          return source;
        });
        if (Number.isFinite(until)) {
          gain.gain.setValueCurveAtTime(down, until - fade, fade);
        }
        return { sources, gain };
      });
      if (current) {
        current.gain.gain.cancelScheduledValues(time);
        current.gain.gain.setValueCurveAtTime(
          down,
          time,
          Math.min(o.crossfade, until - time),
        );
        current.sources.forEach((source) =>
          source.stop(Math.min(until, time + o.crossfade + 0.05)),
        );
      }
      current = replacement;
    },
    () => next,
  );
}
