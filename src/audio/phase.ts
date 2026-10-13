import { PHASE_DATA } from '../content/copy';
import type { PhaseId } from '../content/types';

export interface Phase {
  id: PhaseId;
  i: number;
  zh: string;
  line: string;
  greet: string;
  tempo: number;
  bright: number;
}
export function phaseById(id: PhaseId): Phase {
  return { ...PHASE_DATA[id] };
}
export function phaseOf(date = new Date()): Phase {
  const hour = date.getHours();
  if (hour >= 5 && hour < 11) return phaseById('morning');
  if (hour >= 11 && hour < 17) return phaseById('afternoon');
  if (hour >= 17 && hour < 22) return phaseById('evening');
  return phaseById('night');
}
