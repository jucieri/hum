import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const ids = [
  'focus',
  'deep',
  'relax',
  'sleep',
  'recovery',
  'temple',
  'cradle',
  'wobble',
];
test.beforeEach(async ({ page }) => {
  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ contentType: 'text/css', body: '' }),
  );
  await page.goto('/');
  await expect(page.locator('#splash')).toBeHidden();
});
test('required delivery smoke from onboarding through clearing local data', async ({
  page,
}) => {
  await page.locator('[data-act="goal"][data-id="focus"]').click();
  await page.locator('[data-act="ob-next"]').click();
  expect(
    (await new AxeBuilder({ page }).analyze()).violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical',
    ),
  ).toEqual([]);
  await page.locator('[data-act="ear"][data-p="-1"]').click();
  await page.locator('[data-act="ear"][data-p="1"]').click();
  await page.locator('[data-act="ob-next"]').click();
  expect(
    (await new AxeBuilder({ page }).analyze()).violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical',
    ),
  ).toEqual([]);
  await page.locator('[data-act="ob-next"]').click();
  await page.locator('.dial[data-id="focus"]').click();
  await page.locator('#pRegen').click();
  await page.locator('#pHeart').click();
  await page.locator('#pTimer').click();
  await page.locator('[data-act="timer"][data-min="10"]').click();
  await page.keyboard.press('Escape');
  await page.locator('#cMix').click();
  await expect(page.locator('#mix-amb')).toHaveCount(0);
  await page.locator('#mix-harm').fill('65');
  await expect(page.locator('#mxo-harm')).toHaveText('65%');
  await page.keyboard.press('Escape');
  await page.locator('#pClose').click();
  await page.locator('[data-to="favorites"]').click();
  await page.locator('[data-act="fav-tab"][data-v="clips"]').click();
  await expect(page.locator('[data-act="fav-play"]')).toHaveCount(1);
  await page.locator('[data-screen="favorites"] [data-to="home"]').click();
  await page.locator('#mine [data-to="stats"]').click();
  await expect(page.locator('[data-screen="stats"]')).toBeVisible();
  await page.locator('[data-screen="stats"] [data-to="settings"]').click();
  await page.locator('[data-act="clear-ask"]').click();
  await page.locator('[data-act="clear-yes"]').click();
  await expect(page.locator('[data-screen="onboard"]')).toBeVisible();
});
test('all eight live player views pass accessibility and fit the screen', async ({
  page,
}, info) => {
  await page.locator('[data-act="ob-done"]').click();
  await page.locator('.dial[data-id="focus"]').click();
  for (const id of ids) {
    await page.locator(`.c-item[data-id="${id}"]`).click();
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
    await page.screenshot({
      path: `tests/e2e/__screenshots__/t8-player-${id}-${info.project.name}.png`,
    });
    if (id === 'temple') {
      // 晨钟's own panel (DESIGN §8.15) also passes and fits.
      await page.locator('#cTemple').click();
      await expect(page.locator('#sheet .tp-track')).toBeVisible();
      expect(
        (await new AxeBuilder({ page }).analyze()).violations.filter(
          (v) => v.impact === 'serious' || v.impact === 'critical',
        ),
      ).toEqual([]);
      await page.screenshot({
        path: `tests/e2e/__screenshots__/t17-temple-sheet-${info.project.name}.png`,
      });
      await page.keyboard.press('Escape');
    }
  }
});
test('real Chrome main-thread work remains below fifteen percent while playing', async ({
  page,
  context,
}, info) => {
  await page.locator('[data-act="ob-done"]').click();
  await page.locator('.dial[data-id="focus"]').click();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  const start = await cdp.send('Performance.getMetrics');
  await page.waitForTimeout(5000);
  const end = await cdp.send('Performance.getMetrics');
  const metric = (data: typeof start, name: string) =>
    data.metrics.find((item) => item.name === name)!.value;
  const busy = metric(end, 'TaskDuration') - metric(start, 'TaskDuration'),
    duration = metric(end, 'Timestamp') - metric(start, 'Timestamp');
  expect(busy / duration).toBeLessThan(0.15);
  await info.attach('main-thread-usage', {
    body: JSON.stringify({
      taskSeconds: busy,
      elapsedSeconds: duration,
      percent: (busy / duration) * 100,
    }),
    contentType: 'application/json',
  });
});
