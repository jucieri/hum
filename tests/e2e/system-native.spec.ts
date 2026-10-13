import { expect, test } from '@playwright/test';
declare global {
  interface Window {
    nativeLock?: WakeLockSentinel;
    lockError?: string;
  }
}
test('Chrome supplies a real wake lock and releases it for sleep', async ({
  page,
}, info) => {
  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ contentType: 'text/css', body: '' }),
  );
  await page.addInitScript(() => {
    localStorage.setItem(
      'hum:v1',
      JSON.stringify({ v: 1, prefs: { onboarded: true, motion: 'on' } }),
    );
    sessionStorage.setItem('hum:splash', '1');
    const request = navigator.wakeLock.request.bind(navigator.wakeLock);
    navigator.wakeLock.request = async (type) => {
      try {
        const lock = await request(type);
        window.nativeLock = lock;
        return lock;
      } catch (error) {
        window.lockError = String(error);
        throw error;
      }
    };
  });
  await page.goto('/');
  await page.locator('.dial[data-id="focus"]').click();
  await page.waitForFunction(() =>
    Boolean(window.nativeLock || window.lockError),
  );
  expect(await page.evaluate(() => window.lockError)).toBeUndefined();
  expect(await page.evaluate(() => window.nativeLock?.released)).toBe(false);
  await page.waitForFunction(() =>
    Boolean(navigator.mediaSession.metadata?.artwork.length),
  );
  await page.locator('.c-item[data-id="sleep"]').click();
  await page.waitForFunction(() => window.nativeLock?.released === true);
  await info.attach('native-chrome-system', {
    body: await page.evaluate(() =>
      JSON.stringify({
        title: navigator.mediaSession.metadata?.title,
        playbackState: navigator.mediaSession.playbackState,
        wakeLockReleased: window.nativeLock?.released,
      }),
    ),
    contentType: 'application/json',
  });
});
