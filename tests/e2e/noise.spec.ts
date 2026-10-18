import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { ModuleId } from '../../src/content/types';
import type {} from './fixtures/noise';

test('a bounded noise bed is silent outside its requested window', async ({
  page,
}) => {
  await page.goto('/tests/e2e/fixtures/noise.html');
  await page.waitForFunction(() => Boolean(window.noiseTests));
  const result = await page.evaluate(() => window.noiseTests.boundedBed());
  expect(result.before).toBe(0);
  expect(result.during).toBeGreaterThan(0.001);
  expect(result.after).toBeLessThan(1e-7);
});

test('six noise beds have no fixed repetition and survive a stalled scheduler', async ({
  page,
}, info) => {
  test.setTimeout(240000);
  test.skip(
    info.project.name !== 'mobile',
    'Offline DSP is independent of viewport.',
  );
  await page.goto('/tests/e2e/fixtures/noise.html');
  await page.waitForFunction(() => Boolean(window.noiseTests));
  const results = [];
  for (const id of [
    'focus',
    'deep',
    'relax',
    'sleep',
    'recovery',
    'cradle',
  ] as ModuleId[]) {
    const continuous = await page.evaluate(
      (id) => window.noiseTests.noiseOnly(id, false),
      id,
    );
    const stalled = await page.evaluate(
      (id) => window.noiseTests.noiseOnly(id, true),
      id,
    );
    const pairedDifferences = continuous.levels.map((level, i) =>
      Math.abs(level - stalled.levels[i]!),
    );
    results.push({ id, continuous, stalled, pairedDifferences });
    await info.attach(id, {
      body: JSON.stringify(results.at(-1)),
      contentType: 'application/json',
    });
    for (const channel of continuous.correlation)
      expect.soft(channel.maximum, id).toBeLessThanOrEqual(0.2);
    // Q17 ruling: compare matching windows with the original LFO active in both.
    for (const difference of pairedDifferences)
      expect.soft(difference, id).toBeLessThanOrEqual(1);
    for (const level of stalled.levels) expect(level, id).toBeGreaterThan(-100);
  }
  const loop = await page.evaluate(() => window.noiseTests.sixSecondLoop());
  await info.attach('six-second-loop-self-check', {
    body: JSON.stringify(loop),
    contentType: 'application/json',
  });
  for (const channel of loop)
    expect(channel.maximum).toBeGreaterThanOrEqual(0.95);
  // Diagnostic only: never substitute this result for the unchanged recipe.
  for (const id of ['relax', 'cradle'] as ModuleId[]) {
    const withoutLfo = await page.evaluate(
      (id) => window.noiseTests.noiseOnly(id, true, true),
      id,
    );
    await info.attach(`${id}-without-lfo-diagnostic`, {
      body: JSON.stringify(withoutLfo),
      contentType: 'application/json',
    });
  }
});

test('ported metrics match the original on the same 240 second reference buffer', async ({
  page,
}, info) => {
  test.setTimeout(120000);
  test.skip(
    info.project.name !== 'mobile',
    'Offline DSP is independent of viewport.',
  );
  await page.goto('/dev/sleep-reference/harness.html');
  const source = readFileSync('dev/sleep-reference/metrics.js', 'utf8');
  await page.addScriptTag({
    content: source.replace(
      'window.runCase =',
      'window.referenceAnalyse = analyse; window.referenceRender = render; window.runCase =',
    ),
  });
  await page.addScriptTag({
    type: 'module',
    url: '/tests/e2e/fixtures/noise.ts',
  });
  await page.waitForFunction(() => Boolean(window.noiseTests));
  const result = await page.evaluate(async () => {
    const reference = window as unknown as {
      referenceRender: (
        which: string,
        seed: number,
        age: number,
        seconds: number,
      ) => Promise<{ buf: AudioBuffer; M: { state: { notes: number } } }>;
      referenceAnalyse: typeof window.noiseTests.analyse;
    };
    const { buf, M } = await reference.referenceRender('current', 427, 0, 240);
    return {
      original: reference.referenceAnalyse(buf, M.state.notes),
      port: window.noiseTests.analyse(buf, M.state.notes),
    };
  });
  await info.attach('metrics-parity', {
    body: JSON.stringify(result),
    contentType: 'application/json',
  });
  for (const key of Object.keys(
    result.original,
  ) as (keyof typeof result.original)[])
    expect(
      Math.abs(result.original[key] - result.port[key]),
      key,
    ).toBeLessThanOrEqual(0.01);
});
