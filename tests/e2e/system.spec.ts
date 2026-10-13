import { expect, test, type Page } from '@playwright/test';
import { defaults } from '../../src/app/store';
import type {} from './playback.spec';
declare global {
  interface Window {
    systemTest: {
      actions: Partial<
        Record<MediaSessionAction, MediaSessionActionHandler | null>
      >;
      requests: number;
      releases: number;
      vibrations: number[];
      context?: AudioContext;
    };
  }
}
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
    window.systemTest = {
      actions: {},
      requests: 0,
      releases: 0,
      vibrations: [],
    };
    const original = navigator.mediaSession.setActionHandler.bind(
      navigator.mediaSession,
    );
    navigator.mediaSession.setActionHandler = (name, action) => {
      window.systemTest.actions[name] = action;
      original(name, action);
    };
    Object.defineProperty(navigator, 'wakeLock', {
      value: {
        request: async () => {
          window.systemTest.requests++;
          const lock = new EventTarget();
          return Object.assign(lock, {
            released: false,
            release: async () => {
              window.systemTest.releases++;
              lock.dispatchEvent(new Event('release'));
            },
          });
        },
      },
    });
    Object.defineProperty(navigator, 'vibrate', {
      value: (value: number) => {
        window.systemTest.vibrations.push(value);
        return true;
      },
    });
    const Original = window.AudioContext;
    window.AudioContext = class extends Original {
      constructor(options?: AudioContextOptions) {
        super(options);
        window.systemTest.context = this;
      }
    };
  }, store);
  await page.goto('/');
});
async function media(page: Page, action: MediaSessionAction) {
  await page.evaluate((value) => {
    const button = document.createElement('button');
    button.id = 'media-command';
    button.onclick = () =>
      window.systemTest.actions[value]?.({ action: value });
    document.querySelector('#player .p-bar')!.append(button);
  }, action);
  await page.locator('#media-command').evaluate((el) => {
    el.textContent = 'Media';
  });
  await page.locator('#media-command').click();
  await page.locator('#media-command').evaluate((el) => el.remove());
}
test('native metadata and media actions, wake exemptions, interruption and haptics', async ({
  page,
}, info) => {
  await page.locator('.dial[data-id="focus"]').click();
  await page.waitForFunction(
    () => navigator.mediaSession.metadata?.artwork.length === 1,
  );
  expect(
    await page.evaluate(() => ({
      title: navigator.mediaSession.metadata?.title,
      artist: navigator.mediaSession.metadata?.artist,
      state: navigator.mediaSession.playbackState,
      size: navigator.mediaSession.metadata?.artwork[0]?.sizes,
    })),
  ).toEqual({
    title: '专注',
    artist: 'hum · 声景',
    state: 'playing',
    size: '512x512',
  });
  expect(await page.evaluate(() => window.systemTest.requests)).toBe(1);
  const originalSeed = await page.locator('#pMeta').innerText();
  await media(page, 'nexttrack');
  expect(await page.locator('#pMeta').innerText()).not.toBe(originalSeed);
  await media(page, 'pause');
  await expect(page.locator('#pPlay')).toHaveAttribute('aria-label', '播放');
  expect(await page.evaluate(() => window.systemTest.releases)).toBe(1);
  await media(page, 'play');
  await expect(page.locator('#pPlay')).toHaveAttribute('aria-label', '暂停');
  await page.locator('.c-item[data-id="sleep"]').click();
  expect(await page.evaluate(() => window.systemTest.releases)).toBe(2);
  const count = await page.evaluate(() => window.systemTest.requests);
  await page.locator('.c-item[data-id="cradle"]').click();
  expect(await page.evaluate(() => window.systemTest.requests)).toBe(count);
  await page.locator('.c-item[data-id="focus"]').click();
  await page.evaluate(() => {
    const ctx = window.systemTest.context!;
    Object.defineProperty(ctx, 'state', {
      value: 'interrupted',
      configurable: true,
    });
    ctx.dispatchEvent(new Event('statechange'));
  });
  await expect(page.locator('#pStatus')).toContainText('声音已中断');
  await expect(page.locator('#toast')).toContainText('点播放继续');
  await page.evaluate(() => {
    const ctx = window.systemTest.context!;
    Object.defineProperty(ctx, 'state', {
      value: 'running',
      configurable: true,
    });
    ctx.dispatchEvent(new Event('statechange'));
  });
  expect(await page.evaluate(() => window.humDebug.state().enginePlaying)).toBe(
    false,
  );
  await expect(page.locator('#pStatus')).toContainText('声音已中断');
  await page.evaluate(() => {
    Reflect.deleteProperty(window.systemTest.context!, 'state');
  });
  await media(page, 'play');
  expect(
    await page.evaluate(() =>
      window.systemTest.vibrations.every((n) => n === 8),
    ),
  ).toBe(true);
  await media(page, 'stop');
  await expect(page.locator('#pPlay')).toHaveAttribute('aria-label', '播放');
  await info.attach('system-metadata', {
    body: await page.evaluate(() =>
      JSON.stringify({
        title: navigator.mediaSession.metadata?.title,
        artwork: navigator.mediaSession.metadata?.artwork[0]?.src.slice(0, 30),
        requests: window.systemTest.requests,
        releases: window.systemTest.releases,
      }),
    ),
    contentType: 'application/json',
  });
});
test('touch swipes switch, drag headers close and scrolling content stays open', async ({
  page,
  context,
}, info) => {
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await page.locator('.dial[data-id="focus"]').click();
  async function drag(selector: string, dx: number, dy: number) {
    const box = await page.locator(selector).boundingBox();
    if (!box) throw new Error('Missing drag surface');
    const x = box.x + box.width * 0.5,
      y = box.y + Math.min(box.height * 0.5, 60);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y }],
    });
    for (let step = 1; step <= 6; step++)
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: x + (dx * step) / 6, y: y + (dy * step) / 6 }],
      });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
  }
  await drag('#stage', -90, 4);
  await expect(page.locator('#pTitle')).toHaveText('深度专注');
  await drag('#stage', 25, 4);
  await expect(page.locator('#pTitle')).toHaveText('深度专注');
  await page.locator('#cScn').click();
  await drag('#sheet .lead', 0, 120);
  await expect(page.locator('#sheetLayer')).toHaveClass('sheet-layer open');
  await drag('#sheet h2', 0, 100);
  await expect(page.locator('#sheetLayer')).not.toHaveClass('sheet-layer open');
  await drag('.p-head', 0, 150);
  await expect(page.locator('#player')).not.toHaveClass('player open');
  await page.screenshot({
    path: `tests/e2e/__screenshots__/t7-gestures-${info.project.name}.png`,
  });
});
