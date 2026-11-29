import { expect, test, type Page } from '@playwright/test';
import { defaults } from '../../src/app/store';
import { readFileSync } from 'node:fs';
const exceptions = JSON.parse(
  readFileSync('tests/unit/style-exceptions.json', 'utf8'),
) as { selector: string; property: string; after: string }[];
async function measures(page: Page, selectors: string[]) {
  return page.evaluate(
    (queries) =>
      queries.flatMap((selector) =>
        [...document.querySelectorAll(selector)]
          .filter((el) => el.getClientRects().length)
          .map((el, index) => {
            const r = el.getBoundingClientRect(),
              css = getComputedStyle(el);
            return {
              key: `${selector}:${index}`,
              x: r.x,
              y: r.y + scrollY,
              width: r.width,
              height: r.height,
              color: css.color,
              fontSize: css.fontSize,
            };
          }),
      ),
    selectors,
  );
}
test('matches the prototype layout after documented hard-rule substitutions', async ({
  page,
  context,
}, info) => {
  const reference = await context.newPage();
  const store = defaults();
  store.prefs.onboarded = true;
  store.prefs.motion = 'on';
  for (const p of [page, reference]) {
    await p.route('https://fonts.googleapis.com/**', (route) =>
      route.fulfill({ contentType: 'text/css', body: '' }),
    );
    await p.addInitScript((data) => {
      localStorage.setItem('hum:v1', JSON.stringify(data));
      sessionStorage.setItem('hum:splash', '1');
    }, store);
  }
  const results: { view: string; maxDelta: number }[] = [];
  async function compare(view: string, selectors: string[]) {
    if (view.startsWith('sheet-')) {
      for (const p of [page, reference])
        await expect(p.locator('#sheet')).toHaveCSS('transform', 'none');
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await reference.evaluate(() => window.scrollTo(0, 0));
    const actual = await measures(page, selectors),
      expected = await measures(reference, selectors);
    expect(actual.map((item) => item.key)).toEqual(
      expected.map((item) => item.key),
    );
    let maxDelta = 0;
    for (const [i, item] of actual.entries()) {
      const before = expected[i]!;
      for (const key of ['x', 'y', 'width', 'height'] as const) {
        const delta = Math.abs(item[key] - before[key]);
        maxDelta = Math.max(maxDelta, delta);
        expect(delta, `${view}:${item.key}:${key}`).toBeLessThanOrEqual(4);
      }
      expect(item.color, `${view}:${item.key}:color`).toBe(before.color);
      expect(item.fontSize, `${view}:${item.key}:font`).toBe(before.fontSize);
    }
    results.push({ view, maxDelta });
    await reference.screenshot({
      path: `tests/e2e/__screenshots__/t5-reference-${view}-${info.project.name}.png`,
      fullPage: true,
    });
  }
  for (const screen of ['home', 'library', 'favorites', 'stats', 'settings']) {
    await page.goto(`/#${screen}`);
    await reference.goto(`/prototype/hum.html#${screen}`);
    // The original remains immutable; this in-memory view applies Q1-Q3 only.
    await reference.addStyleTag({
      content: exceptions
        .map((e) => `${e.selector}{${e.property}:${e.after}}`)
        .join('\n'),
    });
    await expect(page.locator(`[data-screen="${screen}"]`)).toBeVisible();
    const root = `[data-screen="${screen}"]`;
    if (screen === 'library')
      // 晨钟 (2026-11-29) adds one soundscape row after 恢复.
      await reference
        .locator(`${root} .list .row`)
        .nth(4)
        .evaluate((row) => row.after(row.cloneNode(true)));
    await compare(
      screen,
      screen === 'home'
        ? [
            '.top',
            '.hello',
            '.ask',
            '.hints',
            '.dials',
            '.special',
            '.scns',
            '#mine',
          ]
        : screen === 'settings'
          ? [
              `${root} .sub-top`,
              `${root} .group:nth-child(2)`,
              `${root} .group:nth-child(3)`,
            ]
          : [
              `${root} .sub-top`,
              `${root} .seg`,
              `${root} .list`,
              `${root} .empty`,
              `${root} .bars`,
              `${root} .stat-hero`,
            ],
    );
  }
  await page.goto('/#home');
  await reference.goto('/prototype/hum.html#home');
  await reference.addStyleTag({
    content: exceptions
      .map((e) => `${e.selector}{${e.property}:${e.after}}`)
      .join('\n'),
  });
  for (const p of [page, reference]) {
    await p.locator('[data-act="open-player"]').click();
    await expect(p.locator('#player')).toHaveClass('player open');
  }
  // The requested desktop keyboard hint intentionally reserves extra space.
  if (info.project.name === 'mobile')
    await compare('player', [
      '.p-bar',
      '.p-head',
      '.p-stage',
      '.carousel',
      '.p-chips',
      '.p-status',
      '.p-ctrl',
    ]);
  for (const [name, trigger] of [
    ['timer', '#pTimer'],
    ['vol', '#pVol'],
    ['mix', '#cMix'],
    ['feedback', '#cFb'],
    ['scenes', '#cScn'],
  ]) {
    for (const p of [page, reference]) await p.locator(trigger!).click();
    if (name === 'mix')
      // Focus has no ambient layer since 2026-11-11, so its mixer leaves that slider out.
      await reference
        .locator('#sheet .mix-row')
        .first()
        .evaluate((row) => row.remove());
    if (name === 'scenes') {
      // T6 adds an explicit repeat control under the pomodoro row.
      await reference
        .locator('#sheet .list .row')
        .nth(1)
        .evaluate((row) => {
          const extra = document.createElement('div');
          extra.className = 'set-row repeat-row';
          extra.innerHTML =
            '<div>循环 4 轮</div><button class="switch" role="switch" aria-label="循环 4 轮" aria-checked="false"></button>';
          row.after(extra);
        });
    }
    await compare(`sheet-${name}`, [
      '#sheet',
      '#sheet h2',
      '#sheet .lead',
      '#sheet .pills',
      '#sheet .mix-row',
      '#sheet .faces',
      '#sheet .list',
      '#sheet .vol-big',
    ]);
    for (const p of [page, reference]) await p.keyboard.press('Escape');
  }
  for (const p of [page, reference]) {
    await p.keyboard.press('Escape');
    await p.goto(p === page ? '/#settings' : '/prototype/hum.html#settings');
    await p.locator('[data-act="ob-again"]').click();
  }
  for (let step = 0; step < 3; step++) {
    // 晨钟 (2026-11-29) adds one goal after 运动后恢复.
    if (await reference.locator('.goal').count())
      await reference
        .locator('.goal')
        .nth(4)
        .evaluate((goal) => {
          const extra = goal.cloneNode(true) as HTMLElement;
          extra.querySelector('span')!.textContent = '听山寺的清晨';
          goal.after(extra);
        });
    await compare(`onboard-${step}`, ['.ob-top', '.ob-body', '.ob-foot']);
    await page.screenshot({
      path: `tests/e2e/__screenshots__/t5-onboard-${step}-${info.project.name}.png`,
      fullPage: true,
    });
    if (step < 2)
      for (const p of [page, reference])
        await p.locator('[data-act="ob-next"]').click();
  }
  await info.attach('layout-comparison', {
    body: JSON.stringify(results),
    contentType: 'application/json',
  });
});
