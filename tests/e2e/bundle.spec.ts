import { expect, test } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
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
