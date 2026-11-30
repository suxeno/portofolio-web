import { chromium } from 'playwright-core';
import { createSsrFixture } from './tests/helpers/ssr-fixture.mjs';

const fixture = await createSsrFixture();
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--disable-gpu'] });
for (const width of [320, 390, 768, 1280, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce', deviceScaleFactor: 1 });
  await page.goto(fixture.url);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `/tmp/opencode/shot-${width}.png`, fullPage: true });
  await page.screenshot({ path: `/tmp/opencode/hero-${width}.png`, clip: { x: 0, y: 0, width, height: Math.min(900, 900) } });
  await page.close();
}
await browser.close();
await fixture.dispose();
console.log('done');
