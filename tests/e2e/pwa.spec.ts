import { expect, test } from '@playwright/test';
test('ordinary build installs its shell, reloads offline and plays', async ({
  page,
  context,
}, info) => {
  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ contentType: 'text/css', body: '' }),
  );
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('http://127.0.0.1:4175/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await expect(page.locator('#splash')).toBeHidden();
  await page.locator('[data-act="ob-done"]').click();
  await page.waitForTimeout(500);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  await page.locator('.dial[data-id="focus"]').click();
  await expect(page.locator('#pPlay')).toHaveAttribute('aria-label', '暂停');
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => 'humDebug' in window)).toBe(false);
  await page.screenshot({
    path: `tests/e2e/__screenshots__/t8-offline-${info.project.name}.png`,
  });
});
