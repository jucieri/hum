import { expect, test } from '@playwright/test';
import { MODS } from '../../src/content/modules';
import type {} from './fixtures/visual';

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/e2e/fixtures/visual.html');
  await page.waitForFunction(() => Boolean(window.visualTests));
});

// 晨钟 (2026-11-29) has no prototype drawing; it is checked on its own below.
for (const module of MODS.filter((m) => m.id !== 'temple'))
  test(`${module.id}: canvas matches reference at 3 seconds`, async ({
    page,
  }, info) => {
    const normal = await page.evaluate(
      (id) => window.visualTests.compare(id),
      module.id,
    );
    // Q10 clips the focus guide endpoints and adjusts cradle's small face stroke.
    expect(normal.fraction).toBeLessThan(
      module.id === 'cradle' ? 0.006 : 0.002,
    );
    expect(normal.motion).toBe(1);
    expect(normal.points).toBeLessThanOrEqual(1200);
    await page.screenshot({
      path: `tests/e2e/__screenshots__/t4-${module.id}-${info.project.name}.png`,
    });
    const reduced = await page.evaluate(
      (id) => window.visualTests.compare(id, true),
      module.id,
    );
    expect(reduced.fraction).toBeLessThan(
      module.id === 'cradle' ? 0.01 : 0.002,
    );
    expect(reduced.motion).toBe(0.3);
  });

test('temple: its own scene draws within the path budget at any aspect ratio', async ({
  page,
}, info) => {
  const normal = await page.evaluate(() => window.visualTests.scene('temple'));
  expect(normal.motion).toBe(1);
  expect(normal.points).toBeLessThanOrEqual(1200);
  expect(normal.drawn).toBeGreaterThan(0.005);
  await page.screenshot({
    path: `tests/e2e/__screenshots__/t4-temple-${info.project.name}.png`,
  });
  const reduced = await page.evaluate(() =>
    window.visualTests.scene('temple', true),
  );
  expect(reduced.motion).toBe(0.3);
  const wide = await page.evaluate(() => {
    const v = window.visualTests;
    v.actual.style.width = '1280px';
    v.actual.style.maxWidth = 'none';
    v.actual.style.height = '180px';
    v.audio.events = Array.from({ length: 80 }, (_, i) => ({
      at: 2.9,
      x: 0.5,
      y: 0.5,
      s: 1 + i / 40,
    }));
    return v.scene('temple');
  });
  expect(wide.points).toBeLessThanOrEqual(1200);
});

test('closed and hidden players stop animation; frame work stays under budget', async ({
  page,
}, info) => {
  const session = await page.context().newCDPSession(page);
  await session.send('Performance.enable');
  const metrics = await page.evaluate(async () => {
    const { renderer } = window.visualTests;
    renderer.setScene('wobble');
    renderer.start();
    await new Promise((resolve) => setTimeout(resolve, 2200));
    renderer.stop();
    const stopped = renderer.debug!();
    await new Promise((resolve) => setTimeout(resolve, 150));
    const stoppedAgain = renderer.debug!();
    renderer.start();
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event('visibilitychange'));
    await new Promise((resolve) => setTimeout(resolve, 150));
    const hidden = renderer.debug!();
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: false,
    });
    document.dispatchEvent(new Event('visibilitychange'));
    const visible = renderer.debug!();
    renderer.stop();
    return { stopped, stoppedAgain, hidden, visible };
  });
  expect(metrics.stopped.frames).toBeGreaterThan(30);
  expect(metrics.stoppedAgain.frames).toBe(metrics.stopped.frames);
  expect(metrics.stopped.running).toBe(false);
  expect(metrics.hidden.running).toBe(false);
  expect(metrics.visible.running).toBe(true);
  const durations = metrics.stopped.durations.sort((a, b) => a - b);
  expect(durations[Math.floor(durations.length * 0.95)]).toBeLessThan(4);
  const intervals = metrics.stopped.intervals.sort((a, b) => a - b);
  expect(intervals[Math.floor(intervals.length * 0.5)]).toBeLessThan(20);
  const performanceMetrics = await session.send('Performance.getMetrics');
  await info.attach('chrome-performance', {
    body: JSON.stringify(performanceMetrics),
    contentType: 'application/json',
  });
  await info.attach('canvas-performance', {
    body: JSON.stringify(metrics),
    contentType: 'application/json',
  });
});

test('DPR is capped and extreme aspect ratios stay within the path budget', async ({
  page,
}) => {
  const result = await page.evaluate(() => {
    const v = window.visualTests;
    Object.defineProperty(window, 'devicePixelRatio', {
      configurable: true,
      value: 3,
    });
    v.actual.style.width = '1280px';
    v.actual.style.maxWidth = 'none';
    v.actual.style.height = '180px';
    v.audio.events = Array.from({ length: 80 }, (_, i) => ({
      at: 2.9,
      x: i / 80,
      y: 0.5,
      s: 1,
    }));
    v.renderer.setScene('relax');
    v.resetPoints();
    v.renderer.preview?.(3000);
    return {
      width: v.actual.width,
      height: v.actual.height,
      points: v.points(),
    };
  });
  expect(result.width).toBe(2560);
  expect(result.height).toBe(360);
  expect(result.points).toBeLessThanOrEqual(1200);
});
