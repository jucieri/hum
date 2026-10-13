import { expect, test } from '@playwright/test';
import type { ModuleId } from '../../src/content/types';
import type {} from './fixtures/audio';

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (error) => {
    throw error;
  });
  await page.goto('/tests/e2e/fixtures/audio.html');
  await page.waitForFunction(() => Boolean(window.audioTests));
});

const ids: ModuleId[] = [
  'focus',
  'deep',
  'relax',
  'sleep',
  'recovery',
  'cradle',
  'wobble',
];
for (const id of ids)
  test(`${id}: offline output is finite, audible and reproducible`, async ({
    page,
  }, info) => {
    const result = await page.evaluate(
      (id) => window.audioTests.compare(id),
      id,
    );
    const { first, second, lite } = result;
    await info.attach(`${id}-difference`, {
      body: JSON.stringify({ maxDifference: result.maxDifference }),
      contentType: 'application/json',
    });
    expect(result.firstTrace).toEqual(result.secondTrace);
    expect(result.firstEvents).toEqual(result.secondEvents);
    expect(result.maxDifference).toBeLessThanOrEqual(1e-6);
    expect(result.liteDifference).toBeLessThanOrEqual(1e-6);
    expect(result.liteTrace).toEqual(result.liteSecondTrace);
    for (const output of [first!, lite!]) {
      expect(output.finite).toBe(true);
      expect(output.peak).toBeLessThanOrEqual(0.89);
      expect(output.rms).toBeGreaterThanOrEqual(0.003);
      expect(output.delta).toBeLessThanOrEqual(0.25);
    }
    await info.attach(`${id}-metrics`, {
      body: JSON.stringify(
        {
          first,
          second,
          lite,
          maxDifference: result.maxDifference,
          liteDifference: result.liteDifference,
          voiceEvents: result.firstTrace.length,
        },
        null,
        2,
      ),
      contentType: 'application/json',
    });
  });

test('cradle feedback thins accompaniment without changing melody', async ({
  page,
}, info) => {
  const result = await page.evaluate(() => window.audioTests.cradleDensity());
  expect(result.after).toBeLessThan(result.before);
  expect(result.adjustedMelody).toEqual(result.melody);
  await info.attach('cradle-density', {
    body: JSON.stringify(result),
    contentType: 'application/json',
  });
});

test('transport, volume, mix and quality transitions are continuous', async ({
  page,
}, info) => {
  const result = await page.evaluate(() => window.audioTests.controls());
  expect(result.finite).toBe(true);
  expect(result.delta).toBeLessThanOrEqual(0.25);
  expect(result.peak).toBeLessThanOrEqual(0.89);
  expect(result.rms).toBeGreaterThanOrEqual(0.003);
  await info.attach('transition-metrics', {
    body: JSON.stringify(result),
    contentType: 'application/json',
  });
});

test('50 changes clean all older voices and intervals', async ({ page }) => {
  await page.locator('#run').click();
  const result = await page.evaluate(() => window.lifecycleResult!);
  expect(result.before.active).toBeLessThanOrEqual(64);
  expect(result.before.debug?.current?.intervals).toBe(1);
  expect(result.before.debug?.fading?.intervals).toBe(0);
  expect(result.after).toBe(0);
  expect(result.state).toBe('closed');
  expect(await page.evaluate(() => window.audioTests.cachedBuffers())).toBe(
    true,
  );
});
