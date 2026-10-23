import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type {} from './fixtures/sleep';
import type {} from './fixtures/sleep-stems';

// Sleep v10 (TASKS T15): reference parity, structure, metrics, stems and budgets.
const SEEDS = [427, 11, 222, 1234, 3333, 4567, 5555, 7001, 8080, 9999];
test.beforeEach(async ({ page }, info) => {
  test.skip(
    info.project.name !== 'mobile',
    'Offline DSP is independent of viewport.',
  );
  page.on('pageerror', (error) => {
    throw error;
  });
  await page.goto('/tests/e2e/fixtures/sleep.html');
  await page.waitForFunction(() =>
    Boolean(window.sleepTests && window.sleepStems),
  );
});

for (const seed of SEEDS)
  test(`seed ${seed}: same events as the reference and every structural check passes`, async ({
    page,
  }, info) => {
    test.setTimeout(180000);
    for (const [age, seconds] of [
      [0, 3000],
      [1500, 1500],
      [2700, 1500],
    ] as const) {
      const r = await page.evaluate(
        ([s, a, n]) => window.sleepTests.parity(s, a, n),
        [seed, age, seconds] as const,
      );
      await info.attach(`parity-${seed}-${age}`, {
        body: JSON.stringify(r),
        contentType: 'application/json',
      });
      expect(r.sameKey).toBe(true);
      expect(r.sameForeground).toBe(true);
      expect(r.same, `first difference at event ${r.firstDifference}`).toBe(
        true,
      );
      expect(r.checks.failures).toEqual([]);
    }
  });

test('the structural checks reject broken traces', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { trace, key } = await window.sleepTests.productTrace(427, 0, 1200);
    const fg = trace.filter((e) => e.k === 'fg');
    const withoutStar = trace.filter(
      (e) => !(e.k === 'star' && e.idx === 3 && e.pass === 2),
    );
    const crowded = trace.map((e) =>
      e === fg[2] ? { ...e, t: (fg[0]!.end as number) - 5 } : e,
    );
    const run = (t: typeof trace) =>
      window.sleepTests
        .checkTrace(t, t, key, 0, 1200)
        .failures.map((f) => f.rule);
    return { clean: run(trace), star: run(withoutStar), crowded: run(crowded) };
  });
  expect(result.clean).toEqual([]);
  expect(result.star).toContain('overture notes');
  expect(result.crowded).toContain('at most two foreground voices');
});

test('seed 427 still schedules the frozen v10 trace', async ({ page }) => {
  const frozen = JSON.parse(
    readFileSync('tests/fixtures/sleep-v10-trace.json', 'utf8'),
  ) as {
    seed: number;
    seconds: number;
    events: number;
    sha256: string;
  };
  const now = await page.evaluate(
    ([s, n]) => window.sleepTests.traceHash(s, n),
    [frozen.seed, frozen.seconds] as const,
  );
  expect(now).toEqual({ events: frozen.events, sha256: frozen.sha256 });
});

test('two renders are identical, with and without the recordings', async ({
  page,
}, info) => {
  test.setTimeout(300000);
  for (const real of [true, false]) {
    // AGENTS §6: 8 s, the same events, samples within 1e-6.
    const short = await page.evaluate(
      (x) => window.sleepTests.twice(427, x, 8),
      real,
    );
    // A whole minute as well. Under heavy CPU load Chrome now and then ends a filter's tail one
    // render quantum later (measured 6.1e-6 once in five loaded runs, otherwise <= 1.8e-7; Q22).
    const long = await page.evaluate(
      (x) => window.sleepTests.twice(427, x, 60),
      real,
    );
    await info.attach(`twice-${real ? 'recorded' : 'synthetic'}`, {
      body: JSON.stringify({ short, long }),
      contentType: 'application/json',
    });
    expect(short.sameTrace).toBe(true);
    expect(short.maxDifference).toBeLessThanOrEqual(1e-6);
    expect(long.sameTrace).toBe(true);
    expect(long.maxDifference).toBeLessThanOrEqual(1e-5);
  }
});

test('loudness, jumps and swell of ten seeds at the start and later in the night', async ({
  page,
}, info) => {
  test.setTimeout(3600000);
  const rows = [];
  for (const seed of SEEDS) {
    const row = await page.evaluate(async (s) => {
      const t = window.sleepTests;
      return {
        seed: s,
        real: await t.metrics(s, { seconds: 240, real: true }),
        synthetic: await t.metrics(s, { seconds: 240 }),
        mid: await t.metrics(s, { seconds: 150, ageOffset: 1500, real: true }),
        late: await t.metrics(s, { seconds: 200, ageOffset: 2700, real: true }),
        old: (await t.oldSleep(s)).lufs,
      };
    }, seed);
    rows.push(row);
    for (const m of [row.real, row.synthetic, row.mid, row.late]) {
      expect(m.nan).toBe(0);
      expect(m.peak).toBeLessThanOrEqual(0.89);
    }
    for (const m of [row.real, row.mid, row.late]) {
      expect.soft(m.maxJump1s, `${seed} jump`).toBeLessThanOrEqual(5.5);
      expect.soft(m.periodProm, `${seed} swell`).toBeLessThanOrEqual(0.8);
    }
    expect
      .soft(row.synthetic.maxJump1s, `${seed} synthetic jump`)
      .toBeLessThanOrEqual(3);
    expect
      .soft(row.synthetic.periodProm, `${seed} synthetic swell`)
      .toBeLessThanOrEqual(0.25);
    for (const lufs of [row.real.lufs, row.synthetic.lufs])
      expect
        .soft(Math.abs(lufs - row.old), `${seed} loudness`)
        .toBeLessThanOrEqual(1);
    const mid = row.real.lufs - row.mid.lufs,
      late = row.real.lufs - row.late.lufs;
    expect.soft(mid, `${seed} 25 min`).toBeGreaterThanOrEqual(1.5);
    expect.soft(mid, `${seed} 25 min`).toBeLessThanOrEqual(4);
    expect.soft(late, `${seed} 45 min`).toBeGreaterThanOrEqual(3);
    expect.soft(late, `${seed} 45 min`).toBeLessThanOrEqual(5);
  }
  await info.attach('sleep-metrics', {
    body: JSON.stringify(rows, null, 2),
    contentType: 'application/json',
  });
  const mean = (values: number[]) =>
    values.reduce((a, b) => a + b, 0) / values.length;
  const old = mean(rows.map((r) => r.old));
  expect(
    Math.abs(mean(rows.map((r) => r.real.lufs)) - old),
  ).toBeLessThanOrEqual(0.5);
  expect(
    Math.abs(mean(rows.map((r) => r.synthetic.lufs)) - old),
  ).toBeLessThanOrEqual(0.5);
});

test('the pad never drops out, follows the real sea and stays under it', async ({
  page,
}, info) => {
  test.setTimeout(1800000);
  for (const seed of [427, 1234, 3333]) {
    const r = await page.evaluate(
      async (s) => ({
        flutter: await window.sleepStems.flutter(s),
        reference: await window.sleepStems.flutter(s, 'reference'),
        follow: await window.sleepStems.follow(s),
      }),
      seed,
    );
    await info.attach(`stems-${seed}`, {
      body: JSON.stringify(r),
      contentType: 'application/json',
    });
    // The pad breathes with the waves; a dropout like the old sleep's would read 1.65 / -4.0 dB.
    expect(r.flutter.sd).toBeLessThanOrEqual(0.6);
    expect(r.flutter.deepest).toBeGreaterThanOrEqual(-2);
    expect(Math.abs(r.flutter.sd - r.reference.sd)).toBeLessThanOrEqual(0.05);
    expect(
      Math.abs(r.flutter.deepest - r.reference.deepest),
    ).toBeLessThanOrEqual(0.1);
    expect(r.follow.byLag[2]).toBeGreaterThanOrEqual(0.6);
    expect(r.follow.padMinusSea).toBeGreaterThanOrEqual(-8);
    expect(r.follow.padMinusSea).toBeLessThanOrEqual(-4);
  }
});

test('oscillator and source budgets over a whole night, and power-save loudness', async ({
  page,
}, info) => {
  test.setTimeout(1800000);
  for (const seed of [427, 1234, 3333]) {
    const r = await page.evaluate(
      async (s) => ({
        standard: await window.sleepStems.budget(s, 'standard'),
        lite: await window.sleepStems.budget(s, 'lite'),
      }),
      seed,
    );
    await info.attach(`budget-${seed}`, {
      body: JSON.stringify(r),
      contentType: 'application/json',
    });
    expect(r.standard.oscillators).toBeLessThanOrEqual(110);
    expect(r.lite.oscillators).toBeLessThanOrEqual(64);
    expect(r.standard.sources).toBeLessThanOrEqual(10);
  }
  const loudness = await page.evaluate(() => window.sleepStems.lite(427));
  expect(Math.abs(loudness.lite - loudness.standard)).toBeLessThanOrEqual(1);
});

test('from silence the sleep module fades in over 5 s', async ({ page }) => {
  const gain = await page.evaluate(() => window.sleepStems.fadeIn());
  expect(gain[1]).toBeCloseTo(0.2, 1);
  expect(gain[2.5]).toBeCloseTo(0.5, 1);
  expect(gain[4.9]).toBeGreaterThan(0.95);
  expect(gain[6]).toBe(1);
});
