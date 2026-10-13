import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';
import { readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

test.beforeEach(async ({ page }) => {
  // Font availability must not make the empty-shell checks network-dependent.
  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ contentType: 'text/css', body: '' }),
  );
});

test('serves a black, empty, accessible shell without application errors', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/');
  await expect(page).toHaveTitle('hum 声景');
  await expect(page.locator('#app')).toBeEmpty();
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(0, 0, 0)',
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(
    (await new AxeBuilder({ page }).analyze()).violations.filter(
      (violation) =>
        violation.impact === 'serious' || violation.impact === 'critical',
    ),
  ).toEqual([]);
  await page.screenshot({
    path: `tests/e2e/__screenshots__/t1-${testInfo.project.name}.png`,
  });
  expect(errors).toEqual([]);
});

test('single-file output opens directly from disk', async ({ page }) => {
  const output = resolve('dist-single');
  expect(readdirSync(output)).toEqual(['index.html']);
  const html = readFileSync(resolve(output, 'index.html'), 'utf8');
  expect(html).not.toMatch(/<script[^>]+src=/);
  expect(html).not.toMatch(/(?:src|href)=["'][^"']*\/assets\//);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(pathToFileURL(resolve(output, 'index.html')).href);
  await expect(page.locator('#app')).toBeEmpty();
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(0, 0, 0)',
  );
  expect(errors).toEqual([]);
});
