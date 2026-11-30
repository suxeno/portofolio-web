import { chromium } from 'playwright-core';
import { createSsrFixture } from './tests/helpers/ssr-fixture.mjs';

const widths = [320, 360, 390, 414, 480, 600, 700, 768, 899, 900, 1024, 1280, 1440, 1920];
const fixture = await createSsrFixture();
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--disable-gpu'] });

for (const width of widths) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
  await page.goto(fixture.url);
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const out = { overflow: document.documentElement.scrollWidth - innerWidth };
    // clipped text containers
    const clipped = [];
    for (const el of document.querySelectorAll('h1,h2,h3,p,strong,span,a,time,small,button,input,li')) {
      const cs = getComputedStyle(el);
      if (cs.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0) {
        clipped.push(`${el.tagName.toLowerCase()}.${typeof el.className === 'string' ? el.className.split(' ')[0] : ''} ${el.clientWidth}/${el.scrollWidth}`);
      }
    }
    out.clipped = clipped.slice(0, 10);
    // interactive targets smaller than 44px tall that are not inline text links inside paragraphs
    const small = [];
    for (const el of document.querySelectorAll('a,button,input')) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.height < 44) small.push(`${el.tagName.toLowerCase()}.${typeof el.className === 'string' ? el.className.split(' ')[0] : ''} ${Math.round(rect.width)}x${Math.round(rect.height)}`);
    }
    out.smallTargets = small.slice(0, 14);
    // elements beyond viewport horizontally
    out.beyond = [...document.querySelectorAll('body *')].filter(el => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;
      const cs = getComputedStyle(el);
      return (rect.left < -1 || rect.right > innerWidth + 1) && cs.position !== 'fixed' && cs.visibility !== 'hidden';
    }).slice(0, 10).map(el => `${el.tagName.toLowerCase()}.${typeof el.className === 'string' ? el.className.split(' ').slice(0, 2).join('.') : ''} l=${Math.round(el.getBoundingClientRect().left)} r=${Math.round(el.getBoundingClientRect().right)}`);
    // heading line counts
    const lines = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const range = document.createRange(); range.selectNodeContents(el);
      return range.getClientRects().length;
    };
    out.lines = { role: lines('.hero .role'), intro: lines('.hero .intro'), writing: lines('#writing-title'), projects: lines('#projects-title'), tools: lines('#tools-title'), experience: lines('#experience-title'), achievements: lines('#achievements-title'), certificates: lines('#certificates-title'), contact: lines('#contact-title') };
    return out;
  });
  console.log(`${width}: overflow=${r.overflow} lines=${JSON.stringify(r.lines)} clipped=${JSON.stringify(r.clipped)} beyond=${JSON.stringify(r.beyond)} smallTargets=${JSON.stringify(r.smallTargets)}`);
  await page.close();
}

// secondary pages
for (const width of [320, 390, 768, 1440]) {
  for (const path of ['/writing/', '/writing/reliable-pipelines/']) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    await page.goto(fixture.url + path);
    const r = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      h1: parseFloat(getComputedStyle(document.querySelector('h1')).fontSize),
      body: parseFloat(getComputedStyle(document.querySelector('.article-page')).fontSize),
      p: document.querySelector('.article-page p') ? parseFloat(getComputedStyle(document.querySelector('.article-page p')).fontSize) : null,
    }));
    console.log(`page ${path} @${width}: ${JSON.stringify(r)}`);
    await page.close();
  }
}
await browser.close();
await fixture.dispose();
