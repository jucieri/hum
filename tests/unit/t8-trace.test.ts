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
for (const id of Object.keys(recipes) as ModuleId[])
  it(`${id}: matches every frozen T8 voice event at seed 427 in afternoon`, () => {
    expect(baseline.revision).toBe('2129b23');
    expect(traceRecipe(recipes[id], id, 427)).toEqual(
      JSON.parse(baseline.traces[id]),
    );
  });
