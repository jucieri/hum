export function ramp(
  param: AudioParam,
  target: number,
  now: number,
  seconds: number,
): void {
  param.cancelAndHoldAtTime(now);
  param.linearRampToValueAtTime(target, now + Math.max(0.01, seconds));
}
