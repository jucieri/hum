import { expect, test } from '@playwright/test';
import { env } from 'node:process';
import type {} from './fixtures/pads';

// T14 measures only: six modules × five seeds, pads alone and the whole mix (AUDIO_REVIEW.md).
const IDS = ['focus', 'deep', 'relax', 'recovery', 'cradle', 'wobble'] as const;
for (const id of IDS)
  test(`${id}: pad beating, pads alone and whole mix`, async ({
    page,
  }, info) => {
    test.setTimeout(1800000);
    test.skip(
      info.project.name !== 'mobile',
      'Offline DSP is independent of viewport.',
    );
    // A one-off measurement (about 40 CPU minutes): run with T14=1 npm run e2e.
    test.skip(!env.T14, 'T14 measurement runs only with T14=1.');
    await page.goto('/tests/e2e/fixtures/pads.html');
    await page.waitForFunction(() => Boolean(window.padTests));
    const rows = [];
    for (const seed of [427, 11, 222, 1234, 3333])
      for (const padOnly of [true, false])
        rows.push(
          await page.evaluate(([i, s, p]) => window.padTests.measure(i, s, p), [
            id,
            seed,
            padOnly,
          ] as const),
        );
    await info.attach(`${id}-pads`, {
      body: JSON.stringify(rows),
      contentType: 'application/json',
    });
    expect(rows).toHaveLength(10);
    for (const row of rows) expect(Number.isFinite(row.periodProm)).toBe(true);
  });
