import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { recipes } from '../../src/audio/recipes';
import type { ModuleId } from '../../src/content/types';
import { traceRecipe } from './recipe-trace';
const baseline = JSON.parse(
  readFileSync('tests/fixtures/t8-recipe-traces.json', 'utf8'),
) as {
  revision: string;
  traces: Record<ModuleId, string>;
};
// Sleep was replaced by v10 (T15) and its old entry removed from the T8 file; its frozen event
// trace is tests/fixtures/sleep-v10-trace.json, checked in the browser (sleep.spec.ts) because
// the v10 recipe builds real audio nodes. 晨钟 (2026-11-29) postdates T8 and plays recordings.
for (const id of (Object.keys(recipes) as ModuleId[]).filter(
  (id) => id !== 'sleep' && id !== 'temple',
))
  it(`${id}: matches every frozen T8 voice event at seed 427 in afternoon`, () => {
    expect(baseline.revision).toBe('2129b23');
    expect(traceRecipe(recipes[id], id, 427)).toEqual(
      JSON.parse(baseline.traces[id]),
    );
  });
