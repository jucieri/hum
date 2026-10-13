import { expect, test } from '@playwright/test';
import { defaults } from '../../src/app/store';
import type { createPlayback } from '../../src/app/playback';
import type {} from './fixtures/feedback';
declare global {
  interface Window {
    humDebug: {
      state: NonNullable<ReturnType<typeof createPlayback>['debug']>;
      tick(): void;
    };
    toastHistory: string[];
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
    window.toastHistory = [];
    document.addEventListener('DOMContentLoaded', () => {
      const toast = document.querySelector('#toast');
      if (toast)
        new MutationObserver(() => {
          if (toast.textContent) window.toastHistory.push(toast.textContent);
        }).observe(toast, {
          childList: true,
          subtree: true,
          characterData: true,
        });
    });
  }, store);
});
for (const [id, names] of [
  ['nap', ['恢复', '专注']],
  ['pomo', ['深度专注', '放松']],
  ['baby', ['摇篮曲', '睡眠']],
] as const) {
  test(`${id} runs to fading with ordered toasts`, async ({ page }, info) => {
    await page.goto('/?speed=600');
    await page.locator(`.scn[data-id="${id}"]`).click();
    await expect(page.locator('#pTitle')).toHaveText(names[0]);
    await page.waitForFunction(
      () => window.humDebug.state().playback === 'fading',
    );
    await expect(page.locator('#pTitle')).toHaveText(names[1]);
    await expect(page.locator('#pStatus')).toContainText('正在淡出');
    const messages = await page.evaluate(() => window.toastHistory);
    expect(messages.some((t) => t.includes('开始「'))).toBe(true);
    expect(messages.some((t) => t.includes(`换到「${names[1]}」`))).toBe(true);
    expect(messages.at(-1)).toContain('结束了');
    await info.attach('toast-order', {
      body: JSON.stringify(messages),
      contentType: 'application/json',
    });
    await page.screenshot({
      path: `tests/e2e/__screenshots__/t6-${id}-${info.project.name}.png`,
    });
    await page.locator('#pPlay').click();
    await expect(page.locator('#pPlay')).toHaveAttribute('aria-label', '暂停');
    await page.waitForTimeout(350);
    expect(await page.evaluate(() => window.humDebug.state().playback)).toBe(
      'playing',
    );
  });
}
test('repeat control, pause compensation, manual exit and feedback persistence', async ({
  page,
}) => {
  await page.goto('/?speed=60');
  await page.locator('[data-act="open-player"]').click();
  await page.locator('#cScn').click();
  await page.locator('[data-act="repeat-pomo"]').click();
  await page.locator('#sheet [data-id="pomo"]').click();
  await expect(page.locator('#pStatus')).toContainText('第 1/4 轮');
  await page.locator('#pPlay').click();
  const before = await page.evaluate(() => window.humDebug.state().scene?.left);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.humDebug.state().scene?.left)).toBe(
    before,
  );
  await page.keyboard.press('ArrowRight');
  expect(await page.evaluate(() => window.humDebug.state().scene)).toBeNull();
  await page.locator('#cFb').click();
  await page.locator('[data-act="fb-kind"][data-k="dislike"]').click();
  await page.locator('[data-act="fb-reason"][data-k="busy"]').click();
  await page.locator('[data-act="fb-submit"]').click();
  const seed = (await page.locator('#pMeta').innerText()).match(/#(\d+)/)?.[1];
  await page.locator('#pRegen').click();
  expect(await page.locator('#pMeta').innerText()).not.toContain(`#${seed}`);
  await page.locator('#cFb').click();
  await expect(page.locator('#sheet .lead')).toContainText(
    '已根据你之前的反馈调整过',
  );
});
test('three busy reports reduce actual offline note events by at least fifteen percent', async ({
  page,
}, info) => {
  await page.goto('/tests/e2e/fixtures/feedback.html');
  await page.waitForFunction(() => Boolean(window.feedbackDensity));
  const baseline = await page.evaluate(() => window.feedbackDensity(false)),
    adjusted = await page.evaluate(() => window.feedbackDensity(true));
  expect(adjusted.events).toBeLessThanOrEqual(baseline.events * 0.85);
  expect(adjusted.finite).toBe(true);
  expect(adjusted.rms).toBeGreaterThanOrEqual(0.003);
  await info.attach('feedback-note-density', {
    body: JSON.stringify({
      baseline,
      adjusted,
      reduction: 1 - adjusted.events / baseline.events,
    }),
    contentType: 'application/json',
  });
});
