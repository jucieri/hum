import { INTENT_RULES, SCENE_RULES } from '../content/copy';
import type { ModuleId, SceneId } from '../content/types';

export type Intent = (
  | { kind: 'module'; id: ModuleId }
  | { kind: 'scene'; id: SceneId }
  | { kind: 'fallback' }
) & { minutes?: number };
export function matchIntent(query: string): Intent {
  const q = query.trim();
  const match = q.match(/(\d+)\s*分钟/) ?? q.match(/(\d+)\s*小时/);
  const minutes = match
    ? Number(match[1]) * (match[0].includes('小时') ? 60 : 1)
    : /半\s*小时/.test(q)
      ? 30
      : /一\s*小时/.test(q)
        ? 60
        : undefined;
  const duration =
    minutes !== undefined && Number.isSafeInteger(minutes) && minutes > 0
      ? { minutes }
      : {};
  for (const [id, pattern] of SCENE_RULES)
    if (pattern.test(q)) return { kind: 'scene', id, ...duration };
  for (const [id, pattern] of INTENT_RULES)
    if (pattern.test(q)) return { kind: 'module', id, ...duration };
  return { kind: 'fallback', ...duration };
}
