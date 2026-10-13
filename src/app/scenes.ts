import { SCN } from '../content/scenes';
import type { ModuleId, SceneId, PhaseId } from '../content/types';
export interface SceneStep {
  id: ModuleId;
  min: number;
  phaseOverride?: PhaseId;
  round?: number;
}
export interface SceneRun {
  id: SceneId;
  index: number;
  left: number;
  steps: SceneStep[];
}
export function sceneSteps(id: SceneId, repeat = false): SceneStep[] {
  if (id === 'pomo' && repeat)
    return Array.from({ length: 4 }, (_, i): SceneStep[] => [
      { id: 'deep', min: 25, round: i + 1 },
      { id: 'relax', min: i === 3 ? 15 : 5, round: i + 1 },
    ]).flat();
  return SCN.find((scene) => scene.id === id)!.steps.map((step, i) => ({
    ...step,
    ...(id === 'nap' && i === 1 ? { phaseOverride: 'morning' as const } : {}),
  }));
}
export function createScene(id: SceneId, repeat = false): SceneRun {
  const steps = sceneSteps(id, repeat);
  return { id, index: 0, left: steps[0]!.min * 60, steps };
}
export function sceneRemaining(run: SceneRun): number {
  return (
    run.left +
    run.steps.slice(run.index + 1).reduce((sum, step) => sum + step.min * 60, 0)
  );
}
export function advanceScene(
  run: SceneRun,
  seconds: number,
  playing: boolean,
): { run: SceneRun | null; steps: SceneStep[]; ended: boolean } {
  const next = { ...run },
    crossed: SceneStep[] = [];
  if (!playing || seconds <= 0)
    return { run: next, steps: crossed, ended: false };
  next.left -= seconds;
  while (next.left <= 0) {
    const step = next.steps[++next.index];
    if (!step) return { run: null, steps: crossed, ended: true };
    next.left += step.min * 60;
    crossed.push(step);
  }
  return { run: next, steps: crossed, ended: false };
}
