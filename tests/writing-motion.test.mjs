import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createSsrFixture } from './helpers/ssr-fixture.mjs';

let fixture, browser;
before(async () => {
  fixture = await createSsrFixture();
  const executablePath = process.env.CHROMIUM_PATH || ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'].find(existsSync);
  browser = await chromium.launch({ executablePath, args: ['--no-sandbox', '--disable-gpu'] });
});
after(async () => { try { await browser?.close(); } finally { await fixture?.dispose(); } });

const state = page => page.locator('#writing').evaluate(section => {
  const content = section.lastElementChild, frame = section.querySelector('.writing-art-frame');
  return { hidden: content.inert, clip: getComputedStyle(content).clipPath, frame: frame.getBoundingClientRect().toJSON(), section: section.getBoundingClientRect().toJSON(), spacer: section.parentElement.classList.contains('pin-spacer'), scroll: scrollY };
});
const scroll = async (page, y) => { await page.evaluate(y => scrollTo(0, y), y); await page.waitForTimeout(700); };

test('writing plays once, permits early reversal, and returns to normal layout', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await page.goto(fixture.url); await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('.boot'));
    const start = await page.locator('#writing').evaluate(el => el.getBoundingClientRect().top + scrollY);
    await scroll(page, Math.max(0, start - 250));
    const approach = await state(page);
    assert.equal(approach.hidden, true, `content flashed on approach: ${JSON.stringify(approach)}`);
    assert.ok(approach.frame.width > 700, `art must start centered and enlarged: ${JSON.stringify(approach)}`);
    await scroll(page, start + 400);
    await scroll(page, start - 100);
    assert.equal((await state(page)).hidden, true, 'aborting must restore artwork-only state');
    await scroll(page, start + 400);
    await scroll(page, start + 1000);
    const completed = await state(page);
    assert.equal(completed.hidden, false);
    assert.equal(completed.spacer, false, `completion must remove pin spacer: ${JSON.stringify(completed)}`);
    await scroll(page, start - 200);
    const returned = await state(page);
    assert.equal(returned.hidden, false, `return must not hide content: ${JSON.stringify(returned)}`);
    assert.equal(returned.spacer, false);
    await scroll(page, start + 500);
    const again = await state(page);
    assert.equal(again.hidden, false);
    assert.equal(again.spacer, false);
  } finally { await page.close(); }
});

test('writing stays readable for reduced motion, compact viewports, no JS, and hash navigation', async () => {
  for (const options of [
    { viewport: { width: 390, height: 844 } },
    { viewport: { width: 1280, height: 600 } },
    { viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' },
    { viewport: { width: 1280, height: 800 }, javaScriptEnabled: false },
  ]) {
    const page = await browser.newPage(options);
    try {
      await page.goto(`${fixture.url}/#writing`);
      assert.equal((await state(page)).hidden, false, JSON.stringify(options));
    } finally { await page.close(); }
  }
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await page.goto(`${fixture.url}/#writing`); await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('.boot'));
    const result = await state(page);
    assert.equal(result.hidden, false, `hash navigation must expose content: ${JSON.stringify(result)}`);
    assert.equal(result.spacer, false);
  } finally { await page.close(); }
});

test('writing handles a fast skip, live hash navigation, and viewport changes', async () => {
  for (const action of ['skip', 'hash', 'resize']) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    try {
      await page.goto(fixture.url); await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.querySelector('.boot'));
      const start = await page.locator('#writing').evaluate(el => el.getBoundingClientRect().top + scrollY);
      if (action === 'skip') await scroll(page, start + 1600);
      if (action === 'hash') {
        await page.evaluate(() => { location.hash = '#writing'; });
        await page.waitForTimeout(700);
      }
      if (action === 'resize') {
        await scroll(page, start + 200);
        await page.setViewportSize({ width: 390, height: 800 });
        await page.waitForTimeout(700);
      }
      const result = await state(page);
      assert.equal(result.hidden, false, `${action}: ${JSON.stringify(result)}`);
      assert.equal(result.spacer, false, `${action}: ${JSON.stringify(result)}`);
      if (action !== 'resize') {
        await scroll(page, start - 100);
        assert.equal((await state(page)).hidden, false, `${action} replayed on return`);
      }
    } finally { await page.close(); }
  }
});

test('writing does not paint the text before the motion module, and fails open if it cannot load', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 60_000));
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/_astro/**', route => route.request().resourceType() === 'script' ? route.abort() : route.continue());
    await page.goto(fixture.url, { waitUntil: 'domcontentloaded' });
    const content = page.locator('#writing > div:last-child');
    const initial = await content.evaluate(el => ({ visibility: getComputedStyle(el).visibility, pending: document.documentElement.hasAttribute('data-writing-pending') }));
    assert.equal(initial.visibility, 'hidden', `first paint must not expose the text column: ${JSON.stringify({ initial, errors })}`);
    await page.clock.runFor(2600);
    assert.equal(await content.evaluate(el => getComputedStyle(el).visibility), 'visible');
    assert.equal((await state(page)).hidden, false);
  } finally { await page.close(); }
});
