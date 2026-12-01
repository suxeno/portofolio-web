import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { createSsrFixture } from './helpers/ssr-fixture.mjs';

let fixture, browser, url;

before(async () => {
  fixture = await createSsrFixture();
  url = fixture.url;
  const executablePath = process.env.CHROMIUM_PATH || ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find(existsSync);
  if (!executablePath) throw Error('Chromium/Chrome not found; set CHROMIUM_PATH');
  browser = await chromium.launch({ executablePath, args: ['--no-sandbox', '--disable-gpu'] });
});

after(async () => {
  try { await browser?.close(); } finally { await fixture?.dispose(); }
});

async function gotoHome(page) {
  await page.goto(url);
  const boot = page.locator('.boot');
  if (await boot.count()) {
    await page.keyboard.press('Escape');
    await boot.waitFor({ state: 'detached' });
  }
}

test('writing video defers playback when near-but-offscreen, wraps naturally in view, and pauses in margin', async () => {
  const page = await browser.newPage({ viewport: { width: 768, height: 844 } });
  const webmRequests = [];
  page.on('request', req => { if (req.url().includes('writing-loop.webm')) webmRequests.push(req.url()); });
  try {
    await gotoHome(page);
    await page.waitForTimeout(300);

    // At scrollY=0 on 768x844, #writing is beyond the 120px margin: source must be deferred.
    const farOffscreen = await page.locator('#writing .writing-art-frame').evaluate(frame => {
      const video = frame.querySelector('.writing-video');
      const rect = frame.getBoundingClientRect();
      return {
        top: rect.top,
        innerHeight: window.innerHeight,
        src: video.getAttribute('src'),
        paused: video.paused,
        currentTime: video.currentTime,
        ready: frame.dataset.ready ?? null,
      };
    });
    assert.ok(farOffscreen.top >= farOffscreen.innerHeight + 120, `expected #writing beyond 120px margin at scrollY=0, got top=${farOffscreen.top}`);
    assert.equal(farOffscreen.src, null, 'far-offscreen video must defer src');
    assert.equal(webmRequests.length, 0, 'far-offscreen should not request webm');

    // Scroll into the 120px near-viewport margin (wholly below fold, top ~904): src loads, playback stays paused.
    await page.evaluate(() => {
      const rect = document.querySelector('#writing .writing-art-frame').getBoundingClientRect();
      window.scrollBy(0, rect.top - window.innerHeight - 60);
    });
    await page.waitForFunction(() => document.querySelector('#writing .writing-video')?.getAttribute('src') === '/art/writing-loop.webm');
    await page.waitForTimeout(400);

    const nearOffscreen = await page.locator('#writing .writing-art-frame').evaluate(frame => {
      const video = frame.querySelector('.writing-video');
      const rect = frame.getBoundingClientRect();
      return {
        top: rect.top,
        innerHeight: window.innerHeight,
        src: video.getAttribute('src'),
        paused: video.paused,
        currentTime: video.currentTime,
        ready: frame.dataset.ready ?? null,
      };
    });
    assert.ok(nearOffscreen.top >= nearOffscreen.innerHeight, `expected #writing below fold, got top=${nearOffscreen.top}`);
    assert.ok(nearOffscreen.top < nearOffscreen.innerHeight + 120, `expected #writing within 120px margin, got top=${nearOffscreen.top}`);
    assert.equal(nearOffscreen.src, '/art/writing-loop.webm', 'near-viewport should preload video src');
    assert.equal(nearOffscreen.paused, true, 'near-but-offscreen video must remain paused');
    assert.equal(nearOffscreen.currentTime, 0, 'near-but-offscreen video must not advance currentTime');
    assert.notEqual(nearOffscreen.ready, 'true', 'near-but-offscreen video must keep static poster');
    assert.ok(webmRequests.length >= 1, 'expected near-viewport webm request');

    await page.waitForTimeout(500);
    const stillPaused = await page.locator('#writing .writing-video').evaluate(v => ({ paused: v.paused, currentTime: v.currentTime }));
    assert.equal(stillPaused.paused, true);
    assert.equal(stillPaused.currentTime, 0);

    // Scroll into true viewport: playback starts and naturally wraps across the 7.042s loop boundary.
    await page.locator('#writing .writing-art-frame').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const f = document.querySelector('#writing .writing-art-frame');
      const v = f?.querySelector('.writing-video');
      return f?.dataset.ready === 'true' && v && !v.paused && v.currentTime > 0.1;
    });

    let peakTime = 0;
    let wrapped = false;
    const deadline = Date.now() + 10_000;
    while (Date.now() < deadline) {
      const state = await page.locator('#writing .writing-video').evaluate(v => ({ t: v.currentTime, d: v.duration, paused: v.paused }));
      assert.equal(state.paused, false, 'video should stay playing while visible');
      if (state.t > peakTime) peakTime = state.t;
      if (peakTime > 6.0 && state.t < peakTime - 1.0 && state.t < 2.0) {
        wrapped = true;
        break;
      }
      await page.waitForTimeout(150);
    }
    assert.ok(wrapped, `expected natural loop wrap (peakTime=${peakTime})`);

    // Scroll back so #writing re-enters the 120px margin below viewport: playback must pause.
    await page.evaluate(() => {
      const rect = document.querySelector('#writing .writing-art-frame').getBoundingClientRect();
      window.scrollBy(0, rect.top - window.innerHeight - 60);
    });
    await page.waitForFunction(() => {
      const v = document.querySelector('#writing .writing-video');
      return v && v.paused;
    });
    const marginRect = await page.locator('#writing .writing-art-frame').evaluate(f => f.getBoundingClientRect().toJSON());
    assert.ok(marginRect.top >= 844 && marginRect.top < 844 + 120);
    const pausedAt = await page.locator('#writing .writing-video').evaluate(v => v.currentTime);
    await page.waitForTimeout(500);
    const afterMarginWait = await page.locator('#writing .writing-video').evaluate(v => ({ paused: v.paused, currentTime: v.currentTime }));
    assert.equal(afterMarginWait.paused, true);
    assert.equal(afterMarginWait.currentTime, pausedAt);
  } finally {
    await page.close();
  }
});

test('writing video respects motion controls, visibility, error fallback, no-JS, and geometry', async () => {
  for (const width of [320, 390, 495, 600, 601, 768, 1280, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
    try {
      await gotoHome(page);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `overflow at ${width}`);
      const layout = await page.locator('#writing').evaluate(section => {
        const art = section.querySelector('.art-column');
        const frame = section.querySelector('.writing-art-frame');
        return {
          artDisplay: getComputedStyle(art).display,
          art: art.getBoundingClientRect().toJSON(),
          box: frame.getBoundingClientRect().toJSON(),
          heading: section.querySelector('h2').getBoundingClientRect().toJSON(),
          links: [...section.querySelectorAll('.writing-link, .writing-more a')].map(link => link.getClientRects().length > 0),
        };
      });
      if (width <= 600) {
        assert.equal(layout.artDisplay, 'none', `writing art should be hidden at ${width}px`);
        assert.equal(layout.art.width, 0);
        assert.equal(layout.art.height, 0);
        assert.equal(layout.box.width, 0);
        assert.equal(layout.box.height, 0);
        assert.ok(layout.heading.height > 0);
        assert.ok(layout.links.length > 0, 'article/archive links should remain');
        assert.ok(layout.links.every(Boolean), 'article/archive links should remain visible');
        assert.equal(await page.locator('#achievements .achievement-static').isVisible(), true, 'Achievements art should remain visible');
      } else if (width < 900) {
        assert.notEqual(layout.artDisplay, 'none');
        assert.ok(layout.box.width > 0);
        assert.ok(Math.abs(layout.box.width / layout.box.height - 1206 / 682) < .05);
      } else {
        const more = await page.locator('#writing .writing-more a').boundingBox();
        assert.ok(Math.abs(layout.box.y - layout.heading.y) < 1);
        assert.ok(Math.abs(layout.box.y + layout.box.height - more.y - more.height) < 1);
      }
    } finally {
      await page.close();
    }
  }

  const page = await browser.newPage({ viewport: { width: 1280, height: 844 } });
  try {
    await gotoHome(page);
    await page.locator('#writing .writing-art-frame').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const v = document.querySelector('#writing .writing-video');
      return v && !v.paused && v.currentTime > 0.1;
    });

    // Global animation pause/resume toggle
    await page.getByRole('button', { name: 'Pause animations' }).click();
    assert.equal(await page.locator('#writing .writing-video').evaluate(v => v.paused), true);
    await page.getByRole('button', { name: 'Resume animations' }).click();
    await page.locator('#writing .writing-art-frame').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => !document.querySelector('#writing .writing-video').paused);

    // Reduced motion
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => document.querySelector('#writing .writing-art-frame').dataset.reduced === 'true');
    assert.equal(await page.locator('#writing .writing-video').evaluate(v => v.paused), true);
    assert.equal(await page.locator('#writing .writing-poster').isVisible(), true);
    assert.equal(await page.locator('#writing .writing-video').isVisible(), false);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForFunction(() => !document.querySelector('#writing .writing-video').paused);

    // Document hidden
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    assert.equal(await page.locator('#writing .writing-video').evaluate(v => v.paused), true);

    // Error fallback
    await page.evaluate(() => {
      document.querySelector('#writing .writing-video').dispatchEvent(new Event('error'));
    });
    assert.equal(await page.locator('#writing .writing-art-frame').getAttribute('data-error'), 'true');
    assert.equal(await page.locator('#writing .writing-poster').isVisible(), true);
    assert.equal(await page.locator('#writing .writing-video').isVisible(), false);
  } finally {
    await page.close();
  }

  const noJsPage = await browser.newPage({ viewport: { width: 1280, height: 844 }, javaScriptEnabled: false });
  const noJsWebm = [];
  noJsPage.on('request', req => { if (req.url().includes('writing-loop.webm')) noJsWebm.push(req.url()); });
  try {
    await noJsPage.goto(url);
    await noJsPage.locator('#writing .writing-poster').scrollIntoViewIfNeeded();
    await noJsPage.waitForFunction(() => document.querySelector('#writing .writing-poster').naturalWidth > 0);
    assert.equal(await noJsPage.locator('#writing .writing-poster').isVisible(), true);
    assert.equal(await noJsPage.locator('#writing .writing-video').isVisible(), false);
    assert.equal(noJsWebm.length, 0);
    await noJsPage.setViewportSize({ width: 390, height: 844 });
    assert.equal(await noJsPage.locator('#writing .art-column').evaluate(el => getComputedStyle(el).display), 'none');
    assert.equal(await noJsPage.locator('#writing h2').isVisible(), true);
    assert.equal(await noJsPage.locator('#writing .writing-more a').isVisible(), true);
  } finally {
    await noJsPage.close();
  }
});
test('phone view omits unused writing media through 600px and resumes it after resize', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const mediaRequests = [];
  page.on('request', req => {
    if (req.url().includes('writing-poster.webp') || req.url().includes('writing-loop.webm')) mediaRequests.push(req.url());
  });
  try {
    await gotoHome(page);
    await page.locator('#writing h2').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const phone = await page.locator('#writing').evaluate(section => {
      const art = section.querySelector('.art-column');
      const video = section.querySelector('.writing-video');
      const links = [...section.querySelectorAll('.writing-link, .writing-more a')];
      return {
        artDisplay: getComputedStyle(art).display,
        headingVisible: section.querySelector('h2').getClientRects().length > 0,
        links: links.map(link => link.getClientRects().length > 0),
        videoSrc: video.getAttribute('src'),
        paused: video.paused,
      };
    });
    assert.equal(phone.artDisplay, 'none');
    assert.equal(phone.headingVisible, true);
    assert.ok(phone.links.length > 0);
    assert.ok(phone.links.every(Boolean));
    assert.equal(phone.videoSrc, null);
    assert.equal(phone.paused, true);
    assert.deepEqual(mediaRequests, [], 'hidden phone artwork should not request poster or video');

    await page.setViewportSize({ width: 600, height: 844 });
    assert.equal(await page.locator('#writing .art-column').evaluate(el => getComputedStyle(el).display), 'none');
    await page.setViewportSize({ width: 601, height: 844 });
    await page.locator('#writing .writing-art-frame').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const video = document.querySelector('#writing .writing-video');
      return video && !video.paused && video.currentTime > 0.1;
    });
    assert.ok(mediaRequests.some(url => url.includes('writing-loop.webm')));

    await page.setViewportSize({ width: 600, height: 844 });
    await page.waitForFunction(() => {
      const art = document.querySelector('#writing .art-column');
      const video = document.querySelector('#writing .writing-video');
      return getComputedStyle(art).display === 'none' && video.paused;
    });
  } finally {
    await page.close();
  }
});
