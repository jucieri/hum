import { expect, test } from '@playwright/test';
import { defaults } from '../../src/app/store';
import { ACTION_COPY } from '../../src/content/action-copy';
import type {} from './playback.spec';

declare global {
  interface Window {
    fadeTest: { context?: AudioContext; fadeAt: number; suspendAt: number };
  }
}

test('ten real timer fades suspend without reporting a system interruption', async ({
  page,
}, info) => {
  test.setTimeout(160000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ contentType: 'text/css', body: '' }),
  );
  const store = defaults();
  store.prefs.onboarded = true;
  store.prefs.motion = 'on';
  await page.addInitScript(
    ({ data, done }) => {
      localStorage.setItem('hum:v1', JSON.stringify(data));
      sessionStorage.setItem('hum:splash', '1');
      window.toastHistory = [];
      window.fadeTest = { fadeAt: 0, suspendAt: 0 };
      const Original = window.AudioContext;
      window.AudioContext = class extends Original {
        constructor(options?: AudioContextOptions) {
          super(options);
          window.fadeTest.context = this;
          this.addEventListener('statechange', () => {
            if (this.state === 'suspended')
              window.fadeTest.suspendAt = performance.now();
          });
        }
      };
      document.addEventListener('DOMContentLoaded', () => {
        const toast = document.querySelector('#toast')!;
        new MutationObserver(() => {
          const message = toast.textContent;
          if (!message) return;
          window.toastHistory.push(message);
          if (message === done) window.fadeTest.fadeAt = performance.now();
        }).observe(toast, {
          childList: true,
          subtree: true,
          characterData: true,
        });
      });
    },
    { data: store, done: ACTION_COPY.timerDone },
  );
  const runs = [];
  for (let run = 1; run <= 10; run++) {
    await page.goto('/?speed=60');
    await page.locator('#ask').fill('专注 1 分钟');
    await page.locator('#ask').press('Enter');
    await page.waitForFunction(
      () => window.humDebug.state().playback === 'fading',
    );
    await expect(page.locator('#toast')).toHaveText(ACTION_COPY.timerDone);
    await page
      .waitForFunction(
        () => window.fadeTest.suspendAt > 0,
        {},
        { timeout: 12000 },
      )
      .catch(async (error: unknown) => {
        await info.attach('suspend-timeout', {
          contentType: 'application/json',
          body: JSON.stringify({
            run,
            errors,
            state: await page.evaluate(() => ({
              debug: window.humDebug.state(),
              context: window.fadeTest.context?.state,
              time: window.fadeTest.context?.currentTime,
              fadeAt: window.fadeTest.fadeAt,
              suspendAt: window.fadeTest.suspendAt,
              now: performance.now(),
              messages: window.toastHistory,
            })),
          }),
        });
        throw error;
      });
    await page.waitForFunction(
      () => window.humDebug.state().playback === 'paused',
    );
    const result = await page.evaluate(() => ({
      elapsed: window.fadeTest.suspendAt - window.fadeTest.fadeAt,
      messages: window.toastHistory,
      state: window.fadeTest.context!.state,
      enginePlaying: window.humDebug.state().enginePlaying,
    }));
    expect(result.elapsed).toBeGreaterThanOrEqual(8100);
    expect(result.state).toBe('suspended');
    expect(result.enginePlaying).toBe(false);
    expect(
      result.messages.filter((message) => message === ACTION_COPY.timerDone),
    ).toHaveLength(1);
    expect(result.messages).not.toContain(ACTION_COPY.audioFailed);
    runs.push({ run, ...result });
  }
  await info.attach('ten-real-fades', {
    body: JSON.stringify(runs),
    contentType: 'application/json',
  });
});
