import { chromium } from 'playwright-core';
import { createSsrFixture } from '/home/pi/.t3/worktrees/portofolio-web/t3-61adfd8c-46bf8f9af8af4581/tests/helpers/ssr-fixture.mjs';

const widths = [320, 360, 390, 414, 768, 900, 1024, 1280, 1440, 1920];
const fixture = await createSsrFixture();
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--disable-gpu'] });

const selectors = {
  heroTitle: '#hero-title',
  role: '.hero .role',
  intro: '.hero .intro',
  terminalLink: '.terminal-list a',
  prompt: '.command-prompt',
  input: '#command',
  commandHint: '.command-hint',
  sectionLabel: '.editorial .section-label',
  writingH2: '#writing-title',
  writingStrong: '#writing .writing-link strong',
  writingSpan: '#writing .writing-link span',
  writingTime: '#writing .writing-link time',
  projectsH2: '#projects-title',
  projectH3: '#projects .project-card h3',
  projectP: '#projects .project-card p',
  toolsH2: '#tools-title',
  toolItem: '#tools .tools-accessible .tool',
  expDate: '#experience .entry-date',
  expH3: '#experience .entry h3',
  expP: '#experience .entry p',
  achP: '#achievements .entry p',
  certH2: '#certificates-title',
  certH3: '#certificates .document h3',
  certP: '#certificates .document-copy p',
  certA: '#certificates .document-copy a',
  contactH2: '#contact-title',
  contactMail: '#contact .contact-links a[href^="mailto:"]',
  contactSocial: '#contact .social-highlight',
  footer: 'footer',
  wordmark: '.site-header .wordmark',
  navA: '.site-header nav a',
  menuTrigger: '.menu-trigger',
};

for (const width of widths) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(fixture.url);
  await page.waitForTimeout(400);
  const data = await page.evaluate((selectors) => {
    const out = { fonts: {}, boxes: {}, overflow: document.documentElement.scrollWidth > innerWidth, scrollWidth: document.documentElement.scrollWidth, innerWidth };
    for (const [key, sel] of Object.entries(selectors)) {
      const el = document.querySelector(sel);
      if (!el) { out.fonts[key] = null; continue; }
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      out.fonts[key] = { size: parseFloat(cs.fontSize), weight: cs.fontWeight, lh: cs.lineHeight, display: cs.display, visible: r.width > 0 && r.height > 0 };
      out.boxes[key] = { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom) };
    }
    const projects = document.querySelector('#projects');
    const h2 = projects.querySelector('h2');
    const controls = projects.querySelector('.slider-controls');
    const firstCard = projects.querySelector('.project-card');
    const art = projects.querySelector('.art-column');
    const artR = art?.getBoundingClientRect(), h2R = h2.getBoundingClientRect(), cR = controls.getBoundingClientRect(), cardR = firstCard.getBoundingClientRect();
    const overlaps = (a, b) => a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    out.projects = { headingBottom: Math.round(h2R.bottom), controls: { top: Math.round(cR.top), left: Math.round(cR.left), right: Math.round(cR.right), bottom: Math.round(cR.bottom) }, cardTop: Math.round(cardR.top), gap: Math.round(cardR.top - h2R.bottom), controlsOverlapHeading: overlaps(cR, h2R), artOverlapHeading: overlaps(artR, h2R) };
    // detect elements wider than viewport
    out.wide = [...document.querySelectorAll('body *')].filter(el => { const r = el.getBoundingClientRect(); return r.width > innerWidth + 1 && r.height > 0 && getComputedStyle(el).position !== 'fixed'; }).slice(0, 12).map(el => `${el.tagName.toLowerCase()}.${(el.className && typeof el.className === 'string') ? el.className.split(' ').slice(0,2).join('.') : ''} w=${Math.round(el.getBoundingClientRect().width)}`);
    return out;
  }, selectors);
  console.log(`\n=== ${width}px === overflow=${data.overflow} scrollWidth=${data.scrollWidth} wide=${JSON.stringify(data.wide)} errors=${JSON.stringify(errors)}`);
  const f = data.fonts;
  const row = (k) => f[k] ? `${k}=${f[k].size}${f[k].visible ? '' : '(hidden)'}` : `${k}=none`;
  console.log(Object.keys(selectors).map(row).join(' | '));
  console.log('projects', JSON.stringify(data.projects));
  await page.close();
}
await browser.close();
await fixture.dispose();
