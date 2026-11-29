import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { recipes } from '../../src/audio/recipes';
import { KEYS, SCALES, deg, clamp, mtof } from '../../src/audio/theory';
import type { ModuleId } from '../../src/content/types';
import { traceRecipe, type Recipe } from './recipe-trace';

const prototype = readFileSync('prototype/hum.html', 'utf8');
const declaration = prototype.slice(
  prototype.indexOf('const RECIPES ='),
  prototype.indexOf('/* ===', prototype.indexOf('const RECIPES =')),
);
const original = new Function(
  'KEYS',
  'SC',
  'deg',
  'clamp',
  'mtof',
  'E',
  `${declaration}; return RECIPES;`,
)(KEYS, SCALES, deg, clamp, mtof, { ctx: { currentTime: 0 } }) as Record<
  ModuleId,
  Recipe
>;

describe('audio recipe migration contract', () => {
  // Sleep was replaced by v10 (T15); its reference is dev/sleep-reference, compared in e2e (sleep.spec.ts).
  // 晨钟 is new since 2026-11-29 and has no prototype recipe (DESIGN §8.15).
  for (const id of (Object.keys(recipes) as ModuleId[]).filter(
    (id) => id !== 'sleep' && id !== 'temple',
  ))
    it(`${id}: preserves reference parameters and random calls for 120 seconds`, () => {
      const reference = traceRecipe(original[id], id, 427);
      const actual = traceRecipe(recipes[id], id, 427);
      if (id === 'cradle') {
        // Q8 only changes melody pitch and the ripple height derived from pitch.
        for (const trace of [reference, actual])
          for (const call of trace.calls) {
            if (call.voice === 'pluck' && call.options.layer === 'mel') {
              call.args[0] = 0;
              delete call.options.ry;
            }
          }
      }
      if (id === 'recovery') {
        // The rain is 2 dB under the prototype since 2026-10-21 (user); everything else is unchanged.
        const rain = actual.calls.find(
          (call) => call.voice === 'noise' && call.args[0] === 'white',
        )!;
        expect(rain.options).toMatchObject({
          level: 0.0175,
          gainLfoDepth: 0.0048,
        });
        Object.assign(rain.options, { level: 0.022, gainLfoDepth: 0.006 });
      }
      if (id === 'focus' || id === 'deep' || id === 'cradle') {
        // No noise bed since 2026-11-11 (user: the synthetic noise is heard as hiss). The noise
        // bed never drew random numbers, so every other call is unchanged.
        const noise = reference.calls.findIndex(
          (call) => call.voice === 'noise',
        );
        expect(noise).toBeGreaterThanOrEqual(0);
        reference.calls.splice(noise, 1);
        expect(actual.calls.some((call) => call.voice === 'noise')).toBe(false);
      }
      if (id === 'deep')
        // The deep pad is one sine per note since 2026-11-11 (detune 0).
        for (const call of actual.calls)
          if (call.voice === 'pad') {
            expect(call.options.detune).toBe(0);
            delete call.options.detune;
          }
      if (id === 'relax') {
        // The key label names the recorded sea since 2026-11-11.
        expect(actual.key).toMatch(/ 大调 · 海浪$/);
        actual.key = actual.key.replace(/海浪$/, '潮汐噪声');
      }
      expect(actual).toEqual(reference);
    });
  it('keeps all audio sources independent of the application and interface', () => {
    function files(dir: string): string[] {
      return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory()
          ? files(`${dir}/${entry.name}`)
          : [`${dir}/${entry.name}`],
      );
    }
    for (const file of files('src/audio')) {
      const source = readFileSync(file, 'utf8');
      expect(source, file).not.toMatch(/from\s+['"][^'"]*\/(app|ui)\//);
      if (file.includes('/recipes/'))
        expect(source, file).not.toContain('Math.random');
    }
  });
});
