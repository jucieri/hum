import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { brand } from '../src/ui/icons.ts';
const tokens = readFileSync('src/styles/tokens.css', 'utf8');
const fg = tokens.match(/--fg:\s*([^;]+)/)[1];
const bg = tokens.match(/--bg:\s*([^;]+)/)[1];
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage();
  mkdirSync('public/icons', { recursive: true });
  for (const size of [192, 512]) {
    const data = await page.evaluate(
      async ({ svg, size, fg, bg }) => {
        const image = new Image();
        image.src = `data:image/svg+xml,${encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replaceAll('currentColor', fg))}`;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const g = canvas.getContext('2d');
        g.fillStyle = bg;
        g.fillRect(0, 0, size, size);
        g.drawImage(image, size / 8, size / 8, (size * 3) / 4, (size * 3) / 4);
        return canvas.toDataURL('image/png').split(',')[1];
      },
      { svg: brand(), size, fg, bg },
    );
    writeFileSync(`public/icons/icon-${size}.png`, Buffer.from(data, 'base64'));
  }
} finally {
  await browser.close();
}
