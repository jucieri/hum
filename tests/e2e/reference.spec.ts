import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { rng } from '../../src/audio/rng';

test('prototype rng runs in the browser and matches the migrated sequence', async ({
  page,
}) => {
  const source = readFileSync('prototype/hum.html', 'utf8');
  const declaration = source.match(/function rng\(seed\).*?\n/)?.[0];
  if (!declaration) throw new Error('Prototype rng not found');
  // The pure RNG comparison needs a browser, not the app's remote font load.
  await page.goto('about:blank');
  const browserValues = await page.evaluate((text) => {
    const createRandom = new Function(`${text}; return rng;`)() as (
      seed: number,
    ) => () => number;
    const random = createRandom(427);
    return Array.from({ length: 5 }, random);
  }, declaration);
  const random = rng(427);
  expect(browserValues).toEqual(Array.from({ length: 5 }, random));
});
