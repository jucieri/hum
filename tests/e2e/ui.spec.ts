import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { defaults } from '../../src/app/store';
test.beforeEach(async ({ page }) => {
  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ contentType: 'text/css', body: '' }),
  );
  const store = defaults();
  store.prefs.onboarded = true;
  store.prefs.motion = 'on';
  await page.addInitScript((data) => {
    localStorage.setItem('hum:v1', JSON.stringify(data));
    sessionStorage.setItem('hum:splash', '1');
  }, store);
  await page.goto('/');
});
async function audit(page: Page) {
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
}
test('all screens and sheets render, focus returns and keyboard controls work', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const screen of ['home', 'library', 'favorites', 'stats', 'settings']) {
    await page.goto(`/#${screen}`);
    await expect(page.locator(`[data-screen="${screen}"]`)).toBeVisible();
    await audit(page);
    await page.screenshot({
      path: `tests/e2e/__screenshots__/t5-${screen}-${info.project.name}.png`,
      fullPage: true,
    });
  }
  await page.goto('/#home');
  const focus = page.locator('.dial[data-id="focus"]');
  await focus.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#player')).toHaveClass('player open');
  await expect(page.locator('#pClose')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#pTitle')).toHaveText('深度专注');
  await page.screenshot({
    path: `tests/e2e/__screenshots__/t5-player-${info.project.name}.png`,
  });
  await expect(page.locator('.keyboard-hints')).toBeVisible({
    visible: info.project.name === 'desktop',
  });
  for (const [name, trigger] of [
    ['timer', '#pTimer'],
    ['vol', '#pVol'],
    ['mix', '#cMix'],
    ['feedback', '#cFb'],
    ['scenes', '#cScn'],
  ]) {
    await page.locator(trigger!).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#sheetLayer')).toHaveClass('sheet-layer open');
    await audit(page);
    await page.screenshot({
      path: `tests/e2e/__screenshots__/t5-sheet-${name}-${info.project.name}.png`,
    });
    await page.keyboard.press('Escape');
    await expect(page.locator(trigger!)).toBeFocused();
  }
  await page.keyboard.press('t');
  await expect(page.locator('#sheet h2')).toHaveText('定时');
  await page.keyboard.press('Escape');
  await page.keyboard.press('m');
  await expect(page.locator('#sheet h2')).toContainText('混音');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(focus).toBeFocused();
  expect(errors).toEqual([]);
});
test('favorites undo, import validation and untrusted content', async ({
  page,
}) => {
  await page.locator('.dial[data-id="focus"]').click();
  await page.locator('#pHeart').click();
  await page.locator('#pClose').click();
  await page.locator('[data-to="favorites"]').click();
  await page.locator('[data-act="fav-tab"][data-v="clips"]').click();
  await page.locator('[data-act="fav-del"]').click();
  await expect(page.locator('[data-act="fav-play"]')).toHaveCount(0);
  await page.locator('#toast button').click();
  await expect(page.locator('[data-act="fav-play"]')).toHaveCount(1);
  await page.locator('[data-screen="favorites"] [data-to="home"]').click();
  await page.locator('[data-to="settings"]').click();
  await page.locator('[data-act="import-open"]').click();
  await page.locator('#import-data').fill('{');
  await page.locator('[data-act="import-submit"]').click();
  await expect(page.locator('.import-form [role="alert"]')).toContainText(
    '数据格式不正确',
  );
  const incoming = defaults();
  incoming.fav.songs.push({
    id: 'cradle',
    seed: 427,
    key: '<img src=x onerror=alert(1)>',
    bpm: 66,
    at: Date.now(),
  });
  incoming.stats['2026-10-13'] = { focus: 120 };
  await page.locator('#import-data').fill(JSON.stringify(incoming));
  await page.locator('[data-act="import-submit"]').click();
  await expect(page.locator('#toast')).toContainText('已合并');
  await page.locator('[data-screen="settings"] [data-to="home"]').click();
  await page.locator('[data-to="favorites"]').click();
  await page.locator('[data-act="fav-tab"][data-v="songs"]').click();
  await expect(page.locator('[data-screen="favorites"]')).toContainText(
    '<img src=x onerror=alert(1)>',
  );
  await expect(page.locator('[data-screen="favorites"] img')).toHaveCount(0);
});
