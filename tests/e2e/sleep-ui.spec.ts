import { expect, test, type Page } from '@playwright/test';
import { defaults } from '../../src/app/store';
declare global {
  interface Window {
    sleepProbe: { recorded: number; energy: () => number };
  }
}
// Sleep v10 with the app (DESIGN §8.12): recordings are optional, the start waits at most 1.5 s.
async function setup(page: Page) {
  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ contentType: 'text/css', body: '' }),
  );
  const data = defaults();
  data.prefs.onboarded = true;
  await page.addInitScript((data) => {
    localStorage.setItem('hum:v1', JSON.stringify(data));
    sessionStorage.setItem('hum:splash', '1');
    const analysers: AnalyserNode[] = [];
    window.sleepProbe = {
      recorded: 0,
      energy: () =>
        Math.max(
          0,
          ...analysers.map((node) => {
            const wave = new Float32Array(node.fftSize);
            node.getFloatTimeDomainData(wave);
            return Math.sqrt(wave.reduce((n, v) => n + v * v, 0) / wave.length);
          }),
        ),
    };
    // The sleep recordings are 118 s and 160 s long; every synthetic buffer is shorter.
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if ((this.buffer?.duration ?? 0) > 100) window.sleepProbe.recorded++;
      return start.apply(this, args);
    };
    const analyser = BaseAudioContext.prototype.createAnalyser;
    BaseAudioContext.prototype.createAnalyser = function () {
      const node = analyser.call(this);
      analysers.push(node);
      return node;
    };
  }, data);
}
test('sleep plays its synthetic beds when the recordings cannot load', async ({
  page,
}) => {
  await setup(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/audio/sleep-*.mp3', (route) => route.abort());
  await page.goto('/');
  await page.locator('.dial[data-id="sleep"]').click();
  await expect
    .poll(() => page.evaluate(() => window.sleepProbe.energy()), {
      timeout: 15000,
    })
    .toBeGreaterThan(0.003);
  await expect(page.locator('#pPlay')).toHaveAttribute('aria-label', '暂停');
  expect(await page.evaluate(() => window.sleepProbe.recorded)).toBe(0);
  await expect(page.locator('.toast.show')).toHaveCount(0);
  expect(errors).toEqual([]);
});
test('a late decode keeps this session synthetic and the next one uses the recordings', async ({
  page,
}) => {
  test.setTimeout(60000);
  await setup(page);
  await page.route('**/audio/sleep-*.mp3', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    await route.continue();
  });
  await page.goto('/');
  await page.locator('.dial[data-id="sleep"]').click();
  await expect
    .poll(() => page.evaluate(() => window.sleepProbe.energy()), {
      timeout: 15000,
    })
    .toBeGreaterThan(0.003);
  expect(await page.evaluate(() => window.sleepProbe.recorded)).toBe(0);
  // Let the slow recordings arrive and decode, then start another sleep (a new variation).
  await page.waitForTimeout(6000);
  await page.keyboard.press('r');
  await expect
    .poll(() => page.evaluate(() => window.sleepProbe.recorded), {
      timeout: 15000,
    })
    .toBeGreaterThan(0);
});
test('sleep v10 keeps main-thread work below fifteen percent (T8 method)', async ({
  page,
  context,
}, info) => {
  await setup(page);
  await page.goto('/');
  await page.locator('.dial[data-id="sleep"]').click();
  await expect
    .poll(() => page.evaluate(() => window.sleepProbe.recorded), {
      timeout: 15000,
    })
    .toBeGreaterThan(0);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  const start = await cdp.send('Performance.getMetrics');
  await page.waitForTimeout(10000);
  const end = await cdp.send('Performance.getMetrics');
  const metric = (data: typeof start, name: string) =>
    data.metrics.find((item) => item.name === name)!.value;
  const busy = metric(end, 'TaskDuration') - metric(start, 'TaskDuration'),
    duration = metric(end, 'Timestamp') - metric(start, 'Timestamp');
  await info.attach('sleep-main-thread', {
    body: JSON.stringify({ busy, duration, percent: (busy / duration) * 100 }),
    contentType: 'application/json',
  });
  expect(busy / duration).toBeLessThan(0.15);
});
test('sleep uses the recordings when they arrive within 1.5 s', async ({
  page,
}) => {
  await setup(page);
  await page.goto('/');
  await page.locator('.dial[data-id="sleep"]').click();
  await expect
    .poll(() => page.evaluate(() => window.sleepProbe.recorded), {
      timeout: 15000,
    })
    .toBeGreaterThan(0);
  await expect
    .poll(() => page.evaluate(() => window.sleepProbe.energy()), {
      timeout: 15000,
    })
    .toBeGreaterThan(0.003);
});
