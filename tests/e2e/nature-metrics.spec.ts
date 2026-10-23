import { expect, test } from '@playwright/test';
import type {} from './fixtures/nature';
test('paired sources expose a raw tap, apply processing, and respect the requested window', async ({
  page,
}) => {
  await page.goto('/tests/e2e/fixtures/nature.html');
  await page.waitForFunction(() => Boolean(window.natureTests));
  const result = await page.evaluate(() => window.natureTests.pairedWindow());
  expect(result.trace).toHaveLength(1);
  expect(result.trace[0]!.time).toBe(2);
  expect(result.trace[0]!.offsets).toHaveLength(2);
  expect(result.trace[0]!.offsets[0]).not.toBe(result.trace[0]!.offsets[1]);
  expect(result.before).toBe(0);
  expect(result.after).toBe(0);
  expect(result.raw).toBeCloseTo(0.1 * Math.SQRT2, 5);
  expect(result.filtered).toBeLessThan(1e-5);
});
for (const id of ['recovery', 'relax'] as const) {
  test(`${id} recorded candidate preserves sequence and reports three-minute acceptance`, async ({
    page,
  }, info) => {
    test.setTimeout(180000);
    test.skip(
      info.project.name !== 'mobile',
      'Offline DSP is independent of viewport.',
    );
    await page.goto('/tests/e2e/fixtures/nature.html');
    await page.waitForFunction(() => Boolean(window.natureTests));
    const result = await page.evaluate(
      (id) => window.natureTests.compare(id),
      id,
    );
    await info.attach(`${id}-nature-metrics`, {
      body: JSON.stringify(result, null, 2),
      contentType: 'application/json',
    });
    expect(result.trace).toEqual(result.secondTrace);
    expect(result.difference).toBeLessThanOrEqual(1e-6);
    expect(result.after.nan).toBe(0);
    expect(result.after.peak).toBeLessThanOrEqual(0.89);
    for (const segment of result.trace) {
      expect(segment.duration).toBeGreaterThanOrEqual(30);
      expect(segment.duration).toBeLessThanOrEqual(50);
      for (const offset of segment.offsets) {
        expect(offset).toBeGreaterThanOrEqual(0.1);
        expect(offset + segment.duration + 6 + 1.2).toBeLessThanOrEqual(
          id === 'recovery' ? 100.1 : 120.1,
        );
      }
    }
    expect
      .soft(Math.abs(result.after.lufs - result.before.lufs))
      .toBeLessThanOrEqual(1);
    // QUESTION(Q19): Keep the strict full-mix acceptance even when the original also exceeds it.
    expect.soft(result.after.maxJump1s).toBeLessThanOrEqual(2);
    expect.soft(Math.max(...result.dips)).toBeLessThanOrEqual(1.5);
  });
}
