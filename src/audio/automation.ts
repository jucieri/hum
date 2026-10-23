export function ramp(
  param: AudioParam,
  target: number,
  now: number,
  seconds: number,
): void {
  const current = param.value;
  param.cancelAndHoldAtTime(now);
  // QUESTION(Q23): An expired ramp may remain the interpolation origin after cancelAndHold.
  // Anchor the unchanged current value now before scheduling the new gradual transition.
  param.linearRampToValueAtTime(current, now);
  param.linearRampToValueAtTime(target, now + Math.max(0.01, seconds));
}
