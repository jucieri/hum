import { expect, test } from '@playwright/test';
import { AUDIO_REVIEW_COPY as COPY } from '../../src/content/audio-review-copy';
import { MODS } from '../../src/content/modules';

test('reference and migrated listening controls work from user gestures', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const engine of ['reference', 'migrated']) {
    await page.goto(`/dev/audio-review.html?engine=${engine}`);
    if (engine === 'reference')
      await expect(page.locator('[data-id="temple"]')).toHaveCount(0);
    for (const module of MODS) {
      if (engine === 'reference' && module.id === 'temple') continue;
      await page.getByRole('button', { name: module.zh, exact: true }).click();
      await expect(page.getByRole('status')).toHaveText(
        COPY.playing + module.zh,
      );
      await page.getByRole('button', { name: COPY.stop, exact: true }).click();
      await expect(page.getByRole('status')).toHaveText(COPY.stopped);
    }
    // Allow the longest disposal path to run and expose asynchronous errors.
    await page.waitForTimeout(700);
  }
  await page.screenshot({
    path: `tests/e2e/__screenshots__/t3-audio-review-${info.project.name}.png`,
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
