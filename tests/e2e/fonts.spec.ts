import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { defaults } from '../../src/app/store';

for (const [build, url] of [
  ['ordinary', 'http://127.0.0.1:4175/'],
  ['single', pathToFileURL(resolve('dist-single/index.html')).href],
]) {
  test(`${build} starts and plays while the font stylesheet never responds`, async ({
    page,
  }, info) => {
    let requests = 0;
    await page.route('https://fonts.googleapis.com/**', () => {
      requests++;
      return new Promise<void>(() => {});
    });
    const store = defaults();
    store.prefs.onboarded = true;
    store.prefs.motion = 'on';
    await page.addInitScript((data) => {
      localStorage.setItem('hum:v1', JSON.stringify(data));
      sessionStorage.setItem('hum:splash', '1');
    }, store);
    const html = readFileSync(
      build === 'single' ? 'dist-single/index.html' : 'dist/index.html',
      'utf8',
    );
    expect(html).not.toMatch(
      /<link[^>]+rel="stylesheet"[^>]+fonts\.googleapis/,
    );
    const started = Date.now();
    await page.goto(url!, { waitUntil: 'domcontentloaded', timeout: 2000 });
    await expect(page.locator('[data-screen="home"]')).toBeVisible({
      timeout: Math.max(1, 2000 - (Date.now() - started)),
    });
    const homeMs = Date.now() - started;
    expect(homeMs).toBeLessThan(2000);
    await expect.poll(() => requests).toBe(1);
    await page.locator('.dial[data-id="focus"]').click();
    await expect(page.locator('#pPlay')).toHaveAttribute('aria-label', '暂停');
    expect(
      await page.evaluate(
        () =>
          document.querySelector<HTMLLinkElement>(
            'link[href*="fonts.googleapis.com/css2"]',
          )?.sheet,
      ),
    ).toBeNull();
    if (build === 'ordinary') {
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    }
    await info.attach('font-hang-startup', {
      body: JSON.stringify({ build, homeMs, requests, played: true }),
      contentType: 'application/json',
    });
    await page.screenshot({
      path: `tests/e2e/__screenshots__/t10-font-hang-${build}-${info.project.name}.png`,
    });
  });
}
