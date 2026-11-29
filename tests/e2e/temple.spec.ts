import { expect, test } from '@playwright/test';
import type {} from './fixtures/temple';

/* 晨钟 (DESIGN §8.15): offline renders with the six recordings injected. */
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (error) => {
    throw error;
  });
  await page.goto('/tests/e2e/fixtures/temple.html');
  await page.waitForFunction(() => Boolean(window.templeTests));
});

test('temple: offline output is finite, audible and reproducible', async ({
  page,
}) => {
  const r = await page.evaluate(() => window.templeTests.short());
  expect(r.first.finite).toBe(true);
  expect(r.first.peak).toBeLessThanOrEqual(0.89);
  expect(r.first.rms).toBeGreaterThanOrEqual(0.003);
  expect(r.difference).toBeLessThanOrEqual(1e-6);
  expect(r.events[0]).toEqual(r.events[1]);
});

test('temple: bell, call bell and 早课 keep their order and levels', async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  const r = await page.evaluate(() => window.templeTests.cycle());
  await info.attach('temple-cycle', {
    body: JSON.stringify(r, null, 2),
    contentType: 'application/json',
  });
  // the first bell at 10 s, the call 22 s before the 早课, then nothing until it has ended
  expect(r.events.slice(0, 2)).toEqual([10, 38]);
  expect(r.events.filter((t) => t > 39 && t < 225)).toEqual([]);
  // the 早课 sits with the other modules (about −23 LUFS); the birds stay below it
  expect(r.service).toBeGreaterThan(-25);
  expect(r.service).toBeLessThan(-21);
  expect(r.birds).toBeLessThan(r.service - 4);
  expect(r.peak).toBeLessThanOrEqual(0.89);
});

test('temple: a full strike stays under −1 dBFS at full volume', async ({
  page,
}) => {
  const r = await page.evaluate(() => window.templeTests.loud());
  expect(r.finite).toBe(true);
  expect(r.peak).toBeLessThanOrEqual(0.89);
});

test('temple: 不要 and the distance act on a running 早课', async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  const r = await page.evaluate(() => window.templeTests.live());
  await info.attach('temple-live', {
    body: JSON.stringify(r, null, 2),
    contentType: 'application/json',
  });
  expect(r.offAfter).toBeLessThan(r.offBefore - 6);
  expect(r.nearAfter).toBeGreaterThan(r.nearBefore + 3);
});

test('temple: with the 早课 off the bell keeps its own rhythm', async ({
  page,
}) => {
  const r = await page.evaluate(() => window.templeTests.none());
  expect(r.events[0]).toBe(10);
  expect(r.events.some((t) => t > 40 && t < 100)).toBe(true);
});
