export interface Timer {
  total: number;
  left: number;
  wakeStarted: boolean;
  wakeCancelled: boolean;
}
export const createTimer = (minutes = 0): Timer => ({
  total: minutes * 60,
  left: minutes * 60,
  wakeStarted: false,
  wakeCancelled: false,
});
export function timerBoundary(timer: Timer, wake: boolean): number {
  if (timer.left <= 0) return Infinity;
  if (
    wake &&
    timer.total >= 300 &&
    !timer.wakeStarted &&
    !timer.wakeCancelled &&
    timer.left > 120
  )
    return timer.left - 120;
  return timer.left;
}
export function advanceTimer(
  timer: Timer,
  seconds: number,
  playing: boolean,
  wake: boolean,
): { timer: Timer; wake: boolean; ended: boolean } {
  const next = { ...timer };
  if (!playing || seconds <= 0 || next.left <= 0)
    return { timer: next, wake: false, ended: false };
  next.left = Math.max(0, next.left - seconds);
  const shouldWake =
    wake &&
    next.total >= 300 &&
    next.left <= 120 &&
    next.left > 0 &&
    !next.wakeStarted &&
    !next.wakeCancelled;
  if (shouldWake) next.wakeStarted = true;
  const ended = next.left === 0;
  if (ended) next.total = 0;
  return { timer: next, wake: shouldWake, ended };
}
export const cancelWake = (timer: Timer): Timer => ({
  ...timer,
  wakeCancelled: true,
});
export function createClock(initial: number) {
  let last = initial;
  return {
    take(now: number, playing: boolean, speed = 1): number {
      const delta = Math.max(0, now - last);
      last = now;
      return playing ? (delta / 1000) * speed : 0;
    },
  };
}
