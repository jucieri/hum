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
export function scaleScene(run: SceneRun, minutes?: number): SceneRun {
  if (!minutes || !Number.isFinite(minutes) || minutes < 0) return run;
  const total = run.steps.reduce((sum, step) => sum + step.min, 0);
  const fixed = run.steps.reduce(
    (sum, step) => sum + (step.phaseOverride ? step.min : 0),
    0,
  );
  // QUESTION(Q13): Keep wake stages fixed unless the entire request is shorter.
  const proportional = minutes < fixed || fixed === total;
  const scale = proportional
    ? minutes / total
    : (minutes - fixed) / (total - fixed);
  const steps = run.steps.map((step) => ({
    ...step,
    min: !proportional && step.phaseOverride ? step.min : step.min * scale,
  }));
  return { ...run, steps, left: steps[0]!.min * 60 };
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
