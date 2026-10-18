import type { NodePool } from './node-pool';
import type { Random } from './rng';

export type Schedule = (
  step: (time: number, index: number) => void,
  duration: (index: number) => number,
) => void;

interface SegmentOptions {
  context: BaseAudioContext;
  pool: NodePool;
  buffer: AudioBuffer;
  destination: AudioNode;
  random: Random;
  schedule: Schedule;
  minimum: number;
  maximum: number;
  crossfade: number;
  points?: number;
  wrapOffsets?: boolean;
  from?: number;
  until?: number;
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
  let current: { source: AudioBufferSourceNode; gain: GainNode } | undefined;
  o.schedule(
    (time) => {
      if (time < from) {
        next = from - time;
        return;
      }
      if (time >= until) {
        current?.source.stop(time);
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
      const offset = (o.wrapOffsets ? 0 : 0.1) + o.random() * room;
      const replacement = o.pool.group(() => {
        const source = o.pool.source(o.context.createBufferSource());
        const gain = o.pool.track(o.context.createGain());
        source.buffer = o.buffer;
        source.loop = true;
        gain.gain.value = 0;
        const fade = Math.min(o.crossfade, (until - time) / 2);
        gain.gain.setValueCurveAtTime(up, time, fade);
        source.connect(gain);
        gain.connect(o.destination);
        source.start(time, offset);
        if (Number.isFinite(until)) {
          gain.gain.setValueCurveAtTime(down, until - fade, fade);
          source.stop(until);
        }
        return { source, gain };
      });
      if (current) {
        current.gain.gain.cancelScheduledValues(time);
        current.gain.gain.setValueCurveAtTime(
          down,
          time,
          Math.min(o.crossfade, until - time),
        );
        current.source.stop(Math.min(until, time + o.crossfade + 0.05));
      }
      current = replacement;
    },
    () => next,
  );
}
