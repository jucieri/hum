import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

// Cache the original Google stylesheet and its font URLs in output before use.
// The baseline is the unchanged index.html from the T9 single-file delivery.
const css = readFileSync('output/t10-google-fonts.css', 'utf8');
const browser = await chromium.launch({ channel: 'chrome' });
const results = [];
try {
  for (const [name, viewport] of [
    ['mobile', { width: 390, height: 844 }],
    ['desktop', { width: 1280, height: 800 }],
  ]) {
    const context = await browser.newContext({ viewport });
    await context.route('https://fonts.googleapis.com/**', (route) =>
      route.fulfill({ contentType: 'text/css', body: css }),
    );
    await context.route('https://fonts.gstatic.com/**', (route) =>
      route.fulfill({
        contentType: 'font/ttf',
        body: readFileSync(
          resolve(
            'output/t10-font-cache',
            basename(new URL(route.request().url()).pathname),
          ),
        ),
      }),
    );
    await context.addInitScript(() => {
      localStorage.setItem(
        'hum:v1',
        JSON.stringify({ v: 1, prefs: { onboarded: true, motion: 'on' } }),
      );
      sessionStorage.setItem('hum:splash', '1');
    });
    const before = await context.newPage(),
      after = await context.newPage();
    for (const page of [before, after])
      await page.clock.setFixedTime(new Date('2026-10-13T06:00:00Z'));
    for (const screen of [
      'home',
      'library',
      'favorites',
      'stats',
      'settings',
    ]) {
      const captures = [];
      for (const [page, file, version] of [
        [before, 'output/t9-font-baseline.html', 't9'],
        [after, 'dist-single/index.html', 't10'],
      ]) {
        await page.bringToFront();
        await page.goto(`${pathToFileURL(resolve(file)).href}#${screen}`);
        await page
          .locator(`[data-screen="${screen}"]`)
          .waitFor({ state: 'visible' });
        const loaded = await page.evaluate(async () => {
          for (const font of [
            '400 16px Figtree',
            '400 16px "IBM Plex Mono"',
            '400 16px "Noto Sans SC"',
          ]) {
            const faces = await document.fonts.load(font, 'hum 声景 427');
            if (!faces.length) throw new Error(`Font unavailable: ${font}`);
          }
          await document.fonts.ready;
          return [...document.fonts]
            .filter((f) => f.status === 'loaded')
            .map((f) => `${f.family}:${f.weight}`);
        });
        const screenshot = await page.screenshot({
          path: `tests/e2e/__screenshots__/t10-fonts-${version}-${screen}-${name}.png`,
          fullPage: true,
          animations: 'disabled',
        });
        captures.push({ screenshot, loaded });
      }
      assert.deepEqual(captures[1].loaded, captures[0].loaded);
      assert.ok(
        captures[1].screenshot.equals(captures[0].screenshot),
        `${name}/${screen}: screenshot differs`,
      );
      results.push({
        viewport: name,
        screen,
        identicalPng: true,
        loadedFonts: captures[1].loaded,
      });
    }
    await context.close();
  }
  writeFileSync(
    'output/t10-font-parity.json',
    JSON.stringify(results, null, 2),
  );
  process.stdout.write(
    JSON.stringify({ comparisons: results.length, identical: true }) + '\n',
  );
} finally {
  await browser.close();
}
