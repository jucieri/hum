import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

async function openSplash(page: Page, reduced: boolean) {
  await page.emulateMedia({
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  });
  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ contentType: 'text/css', body: '' }),
  );
  const time = new Date('2026-10-14T00:00:00Z');
  await page.clock.install({ time });
  await page.clock.pauseAt(new Date(time.getTime() + 1000));
  await page.goto('/');
  await expect(page.locator('#splash')).toBeVisible();
}

test('splash ripples at 0.8 seconds, keeps its deadline and stops when hidden', async ({
  page,
}, info) => {
  await openSplash(page, false);
  const splash = page.locator('#splash');
  const animation = await splash.evaluate((element) => {
    const animations = element.getAnimations({ subtree: true });
    for (const item of animations) {
      item.pause();
      item.currentTime = 800;
    }
    return animations.map((item) => {
      const effect = item.effect as KeyframeEffect;
      const timing = effect.getTiming();
      const target = effect.target!;
      return {
        duration: timing.duration,
        delay: timing.delay,
        opacity: Number(getComputedStyle(target).opacity),
        scale: new DOMMatrix(getComputedStyle(target).transform).a,
        properties: Object.keys(effect.getKeyframes()[0]!).filter(
          (key) =>
            !['offset', 'easing', 'composite', 'computedOffset'].includes(key),
        ),
      };
    });
  });
  expect(animation).toHaveLength(4);
  expect(animation.slice(0, 3).map((item) => item.delay)).toEqual([
    0, 400, 800,
  ]);
  for (const item of animation) {
    expect(item.duration).toBe(1600);
    expect(item.properties.sort()).toEqual(['opacity', 'transform']);
  }
  for (const ripple of animation.slice(0, 2)) {
    expect(ripple.scale).toBeGreaterThan(0.6);
    expect(ripple.scale).toBeLessThan(1);
    expect(ripple.opacity).toBeGreaterThan(0);
  }
  expect(animation[2]!.scale).toBeCloseTo(0.6);
  expect(animation[2]!.opacity).toBe(0);
  await page.clock.runFor(800);
  await page.screenshot({
    path: `tests/e2e/__screenshots__/t13-splash-800ms-${info.project.name}.png`,
    animations: 'allow',
  });
  await page.clock.runFor(799);
  await expect(splash).not.toHaveClass(/out/);
  await page.clock.runFor(1);
  await expect(splash).toHaveClass(/out/);
  await page.clock.runFor(650);
  await expect(splash).toBeHidden();
  expect(
    await splash.evaluate((el) => el.getAnimations({ subtree: true }).length),
  ).toBe(0);
  await info.attach('splash-motion', {
    body: JSON.stringify({
      atMs: 800,
      animation,
      fadeAtMs: 1600,
      hiddenAtMs: 2250,
    }),
    contentType: 'application/json',
  });
});

test('reduced-motion splash matches the static T10 screenshot and responds to system changes', async ({
  page,
}, info) => {
  await openSplash(page, true);
  await page.clock.runFor(800);
  const splash = page.locator('#splash');
  await expect(page.locator('html')).toHaveClass(/rm/);
  expect(
    await splash.evaluate((el) => el.getAnimations({ subtree: true }).length),
  ).toBe(0);
  const screenshot = await page.screenshot({
    path: `tests/e2e/__screenshots__/t13-splash-reduced-${info.project.name}.png`,
  });
  expect(
    screenshot.equals(
      readFileSync(
        `tests/e2e/__screenshots__/t13-reference-splash-${info.project.name}.png`,
      ),
    ),
  ).toBe(true);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('html')).not.toHaveClass(/rm/);
  expect(
    await splash.evaluate((el) => el.getAnimations({ subtree: true }).length),
  ).toBe(4);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('html')).toHaveClass(/rm/);
  expect(
    await splash.evaluate((el) => el.getAnimations({ subtree: true }).length),
  ).toBe(0);
});

test('splash runs without layout shifts and fades on the real clock', async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ contentType: 'text/css', body: '' }),
  );
  await page.addInitScript(() => {
    const metrics = { cls: 0, started: 0, faded: 0, hidden: 0 };
    Object.assign(window, { splashMetrics: metrics });
    const observer = new PerformanceObserver((list) => {
      for (const item of list.getEntries()) {
        const entry = item as PerformanceEntry & {
          value: number;
          hadRecentInput: boolean;
        };
        if (!entry.hadRecentInput) metrics.cls += entry.value;
      }
    });
    observer.observe({ type: 'layout-shift', buffered: true });
    new MutationObserver(() => {
      const splash = document.querySelector<HTMLElement>('#splash');
      if (!splash) return;
      if (!metrics.started) metrics.started = performance.now();
      if (splash.classList.contains('out') && !metrics.faded)
        metrics.faded = performance.now() - metrics.started;
      if (splash.hidden && !metrics.hidden) {
        metrics.hidden = performance.now() - metrics.started;
        observer.disconnect();
      }
    }).observe(document, { subtree: true, childList: true, attributes: true });
  });
  await page.goto('/');
  await expect(page.locator('#splash')).toHaveAttribute('hidden', '');
  const metrics = await page.evaluate(
    () =>
      (
        window as typeof window & {
          splashMetrics: { cls: number; faded: number; hidden: number };
        }
      ).splashMetrics,
  );
  expect(metrics.cls).toBe(0);
  expect(metrics.faded).toBeGreaterThanOrEqual(1590);
  expect(metrics.faded).toBeLessThan(1900);
  expect(metrics.hidden).toBeGreaterThanOrEqual(2240);
  expect(metrics.hidden).toBeLessThan(2600);
  await info.attach('splash-layout-and-timing', {
    body: JSON.stringify(metrics),
    contentType: 'application/json',
  });
});
