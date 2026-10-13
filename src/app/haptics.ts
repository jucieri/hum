export function haptic(enabled: boolean): void {
  if (enabled && typeof navigator !== 'undefined') navigator.vibrate?.(8);
}
