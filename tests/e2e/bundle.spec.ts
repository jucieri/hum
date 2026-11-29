import { expect, test } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { ACTION_COPY } from '../../src/content/action-copy';
import { defaults } from '../../src/app/store';
test('production bundles meet compressed transfer budgets and isolate PWA assets', async ({
  page,
}, info) => {
  const assets = readdirSync('dist/assets').filter((name) =>
    /\.(?:css|js)$/.test(name),
  );
  const sizes = assets.map((name) => {
    const content = readFileSync(`dist/assets/${name}`);
    return { name, raw: content.length, gzip: gzipSync(content).length };
  });
  expect(
    sizes
      .filter((file) => file.name.endsWith('.js'))
      .reduce((n, file) => n + file.gzip, 0),
  ).toBeLessThanOrEqual(60000);
  expect(
    sizes
      .filter((file) => file.name.endsWith('.css'))
      .reduce((n, file) => n + file.gzip, 0),
  ).toBeLessThanOrEqual(15000);
  expect(readFileSync('dist/index.html', 'utf8')).toContain(
    'manifest.webmanifest',
  );
  const sw = readFileSync('dist/sw.js', 'utf8');
  expect(sw).not.toContain('__PRECACHE__');
  expect(sw).toContain('index.html');
  expect(readdirSync('dist-single')).toEqual(['index.html']);
  const single = readFileSync('dist-single/index.html', 'utf8');
  expect(single).not.toContain('serviceWorker.register');
  expect(single).not.toContain('manifest.webmanifest');
  expect(single).not.toContain('humDebug');
  await info.attach('bundle-sizes', {
    body: JSON.stringify(sizes),
    contentType: 'application/json',
  });
  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ contentType: 'text/css', body: '' }),
  );
  await page.goto('/');
  await expect(page.locator('#splash h1')).toHaveCSS('font-size', '46px');
  await page.screenshot({
    path: `tests/e2e/__screenshots__/t8-splash-${info.project.name}.png`,
  });
});

test.describe('WeChat distribution', () => {
  test.use({ userAgent: 'Mozilla/5.0 iPhone MicroMessenger/8.0' });

  test('the deployed files load Dawn Bell and save its settings without a service worker', async ({
    page,
  }) => {
    test.setTimeout(110_000);
    expect(readdirSync('dist-wechat').sort()).toEqual([
      'assets',
      'audio',
      'icons',
      'index.html',
      'manifest.webmanifest',
    ]);
    await page.route('https://fonts.googleapis.com/**', (route) =>
      route.abort(),
    );
    const playedAudio = new Set<string>();
    page.on('response', (response) => {
      const path = new URL(response.url()).pathname;
      if (response.ok() && path.startsWith('/audio/')) playedAudio.add(path);
    });
    const data = defaults();
    data.prefs.onboarded = true;
    await page.addInitScript((store) => {
      localStorage.setItem('hum:v1', localStorage.getItem('hum:v1') ?? store);
      sessionStorage.setItem('hum:splash', '1');
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        const duration = this.buffer?.duration ?? 0;
        // The two mono chant files are 151 s and 157 s (audio/LICENSES.md).
        if (
          this.buffer?.numberOfChannels === 1 &&
          duration > 150 &&
          duration < 158
        )
          document.documentElement.dataset.chantScheduled = 'yes';
        return start.apply(this, args);
      };
    }, JSON.stringify(data));
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto('http://127.0.0.1:4176/');
    await expect(page.locator('.dials .dial')).toHaveCount(8);
    expect(playedAudio.size).toBe(0);
    await page.locator('.dial[data-id="temple"]').click();
    await expect(page.locator('#pPlay')).toHaveAttribute('aria-label', '暂停');
    await expect(page.locator('#toast')).toHaveText(ACTION_COPY.wechat);
    await expect
      .poll(() => [...playedAudio].sort())
      .toEqual([
        '/audio/temple-bell.m4a',
        '/audio/temple-birds-b.m4a',
        '/audio/temple-birds.m4a',
        '/audio/temple-eave.m4a',
      ]);
    await page.locator('#cTemple').click();
    await expect(page.getByRole('button', { name: '更远' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.getByRole('button', { name: '院子对面' }).click();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            JSON.parse(localStorage.getItem('hum:v1') ?? '{}').prefs
              .templeDistance,
        ),
      )
      .toBe('yard');
    await expect(page.locator('html')).toHaveAttribute(
      'data-chant-scheduled',
      'yes',
      { timeout: 90_000 },
    );
    await page.keyboard.press('Escape');
    await page.locator('.c-item[data-id="sleep"]').click();
    await expect
      .poll(() =>
        [...playedAudio]
          .filter((url) => url.startsWith('/audio/sleep-'))
          .sort(),
      )
      .toEqual(['/audio/sleep-sea.mp3', '/audio/sleep-wind.mp3']);
    await page.goto('http://127.0.0.1:4176/#temple');
    await page.reload();
    await page.locator('#cTemple').click();
    await expect(
      page.getByRole('button', { name: '院子对面' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      await page.evaluate(
        async () => (await navigator.serviceWorker.getRegistrations()).length,
      ),
    ).toBe(0);
    expect(errors).toEqual([]);
  });
});
