import { expect, test } from '@playwright/test';
import type {} from './fixtures/realtime';

test('realtime voice churn never silences the first continuous voice', async ({
  page,
}, info) => {
  test.setTimeout(45000);
  await page.goto('/tests/e2e/fixtures/realtime.html');
  await page.locator('#run').click();
  const result = await page.evaluate(() => window.realtimeResult!);
  await info.attach('realtime-blocks', {
    body: JSON.stringify(result),
    contentType: 'application/json',
  });
  expect(result.added).toBeGreaterThan(2200);
  expect(result.blocks).toBe(7500);
  expect(result.silent).toBe(0);
  expect(result.missing).toBe(0);
});
