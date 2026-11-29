import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { defaults } from '../../src/app/store';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
declare global {
  interface Window {
    natureProbe: { recorded: number; synthetic: number; energy: () => number };
  }
}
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
    window.natureProbe = {
      recorded: 0,
      synthetic: 0,
      energy: () => {
        const values = analysers.map((node) => {
          const wave = new Float32Array(node.fftSize);
          node.getFloatTimeDomainData(wave);
          return Math.sqrt(wave.reduce((n, v) => n + v * v, 0) / wave.length);
        });
        return Math.max(0, ...values);
      },
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if ((this.buffer?.duration ?? 0) > 90) window.natureProbe.recorded++;
      else window.natureProbe.synthetic++;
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
test('credits expand inline, remain accessible and fit both viewports', async ({
  page,
}, info) => {
  await setup(page);
  await page.goto('/#settings');
  const summary = page.locator('.sound-credits summary');
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.credit-lines')).toBeVisible();
  await expect(page.locator('.credit-lines')).toContainText('Joseph SARDIN');
  // four for rain, the sea and sleep, four for 晨钟 (bell, birds, distant birds, eave bells)
  await expect(page.locator('.credit-lines > p')).toHaveCount(8);
  await expect(page.locator('.credit-lines')).toContainText('Luftrum');
  await expect(page.locator('.credit-lines')).toContainText('felix.blume');
  for (const author of ['Echograin', 'kvgarlic', 'xserra', 'abyssence'])
    await expect(page.locator('.credit-lines')).toContainText(author);
  await expect(
    page.getByRole('link', { name: '许可 · CC BY 4.0' }).first(),
  ).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/');
  await expect(page.locator('.credit-lines a').last()).toHaveAttribute(
    'href',
    'https://creativecommons.org/publicdomain/mark/1.0/',
  );
  expect(
    (await new AxeBuilder({ page }).analyze()).violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical',
    ),
  ).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await summary.scrollIntoViewIfNeeded();
  await page.screenshot({
    path: `tests/e2e/__screenshots__/t12-credits-${info.project.name}.png`,
  });
  await page
    .locator('.credit-lines')
    .evaluate((element) => element.scrollIntoView({ block: 'center' }));
  await page.locator('.credit-lines').screenshot({
    path: `tests/e2e/__screenshots__/t15-credits-${info.project.name}.png`,
  });
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.credit-lines')).toBeHidden();
});
test('no first-screen audio requests and blocked samples retain audible synthesis', async ({
  page,
}) => {
  await setup(page);
  const requests: string[] = [],
    errors: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/audio/') && /\.m4a/.test(request.url()))
      requests.push(request.url());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/audio/*.m4a', (route) => route.abort());
  await page.goto('/');
  await page.waitForTimeout(400);
  expect(requests).toEqual([]);
  for (const id of ['recovery', 'relax']) {
    if (await page.locator('#player.open').count())
      await page.locator('#pClose').click();
    await page.locator(`.dial[data-id="${id}"]`).click();
    await expect
      .poll(() => page.evaluate(() => window.natureProbe.energy()))
      .toBeGreaterThan(0.003);
    await expect(page.locator('#pPlay')).toHaveAttribute('aria-label', '暂停');
  }
  expect(requests).toHaveLength(2);
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => window.natureProbe.recorded)).toBe(0);
  await expect(page.locator('.toast.show')).toHaveCount(0);
});
test('ordinary build caches rain after use and replays the recording offline', async ({
  page,
  context,
}) => {
  await setup(page);
  await page.goto('http://127.0.0.1:4175/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await page.locator('.dial[data-id="recovery"]').click();
  await expect
    .poll(() => page.evaluate(() => window.natureProbe.recorded))
    .toBeGreaterThan(0);
  expect(
    await page.evaluate(async () =>
      Boolean(await caches.match('/audio/rain-a.m4a')),
    ),
  ).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.locator('.dial[data-id="recovery"]').click();
  await expect
    .poll(() => page.evaluate(() => window.natureProbe.recorded))
    .toBeGreaterThan(0);
  await expect
    .poll(() => page.evaluate(() => window.natureProbe.energy()))
    .toBeGreaterThan(0.003);
});
test('single file contains no recordings and plays the synthetic replacement', async ({
  page,
}) => {
  await setup(page);
  const requests: string[] = [];
  page.on('request', (r) => {
    if (/\.(m4a|mp3)(\?|$)/.test(r.url())) requests.push(r.url());
  });
  await page.goto(pathToFileURL(resolve('dist-single/index.html')).href);
  await page.locator('.dial[data-id="recovery"]').click();
  await expect
    .poll(() => page.evaluate(() => window.natureProbe.energy()))
    .toBeGreaterThan(0.003);
  expect(await page.evaluate(() => window.natureProbe.recorded)).toBe(0);
  expect(requests).toEqual([]);
  await page.locator('#pClose').click();
  await page.goto(
    `${pathToFileURL(resolve('dist-single/index.html')).href}#settings`,
  );
  await page.locator('.sound-credits summary').click();
  await expect(page.locator('.credit-lines')).toHaveText('本版本不含录音素材');
});
