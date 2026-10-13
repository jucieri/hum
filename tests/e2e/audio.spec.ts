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
    const [first, second, lite] = await page.evaluate(
      async (id) => [
        await window.audioTests.render(id),
        await window.audioTests.render(id),
        await window.audioTests.render(id, 'lite'),
      ],
      id,
    );
    expect(first!.hash).toBe(second!.hash);
    for (const output of [first!, lite!]) {
      expect(output.finite).toBe(true);
      expect(output.peak).toBeLessThanOrEqual(0.89);
      expect(output.rms).toBeGreaterThanOrEqual(0.003);
      expect(output.delta).toBeLessThanOrEqual(0.25);
    }
    await info.attach(`${id}-metrics`, {
      body: JSON.stringify({ first, second, lite }, null, 2),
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
