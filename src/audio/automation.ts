export function ramp(
  param: AudioParam,
  target: number,
  now: number,
  seconds: number,
): void {
  const current = param.value;
  // Q25: Match the prototype's compatible ramp on iPhone.
  param.cancelScheduledValues(now);
  param.setValueAtTime(current, now);
  param.linearRampToValueAtTime(target, now + Math.max(0.01, seconds));
}
