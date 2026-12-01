export {};

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(any-pointer: fine) and (any-hover: hover)');
const heroPanel = document.querySelector<HTMLElement>('.motion-panel');
const canvas = document.querySelector<HTMLCanvasElement>('.pointer-trail');
const ctx = canvas?.getContext('2d');
const step = 16, radius = 55, decay = 0.87, ramp = ' .:-=+*#%@';
const stops = ['#181818', '#2e2e2e', '#4a4a4a', '#6e6e6e', '#969696', '#bfbfbf', '#e6e6e6', '#ffffff'];
const blocked = [
  '.boot', '#mobile-menu', '.site-header', 'nav', 'footer', '.project-card', '.document',
  '.writing-art-frame', '.tool', '.tools-row', '.slider-controls', '.terminal-shell', '#command-form',
  'form', 'a', 'button', 'input', 'textarea', 'select', 'option', 'label', '[role="button"]',
  '[role="link"]', '[contenteditable="true"]', '.entry-date',
  'h1,h2,h3,h4,h5,h6,p,strong,em,time,img,canvas,svg,li,span,pre,code,blockquote',
].join(',');
let cols = 0, rows = 0;
let energy = new Float32Array(), next = new Float32Array(), vx = new Float32Array(), vy = new Float32Array();
let frame = 0, last = performance.now(), pointerX = -1000, pointerY = -1000, visible = false, active = true;
const waveLimit = 8;
const waves: {x: number; y: number; r: number; max: number}[] = [];
const allowed = () => active && !document.hidden && !reduced.matches && !document.body.classList.contains('title-paused');
const hasOverlay = () => Boolean(document.querySelector('.boot, #mobile-menu[open]'));
function clear() {
  cancelAnimationFrame(frame);
  frame = 0;
  energy.fill(0); next.fill(0); vx.fill(0); vy.fill(0); waves.length = 0;
  ctx?.clearRect(0, 0, canvas?.width ?? 0, canvas?.height ?? 0);
}
function resize() {
  if (!canvas || !ctx) return;
  const dpr = Math.min(devicePixelRatio || 1, 2), width = innerWidth, height = innerHeight;
  if (canvas.width === Math.floor(width * dpr) && canvas.height === Math.floor(height * dpr)) return;
  canvas.width = Math.floor(width * dpr); canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cols = Math.ceil(width / step); rows = Math.ceil(height / step);
  energy = new Float32Array(cols * rows); next = new Float32Array(cols * rows);
  vx = new Float32Array(cols * rows); vy = new Float32Array(cols * rows);
}
function inject(x: number, y: number, dx: number, dy: number, pressed: boolean) {
  const rad = radius, boost = (pressed ? 0.55 : 0.32) + Math.min(Math.hypot(dx, dy), 60) / 60 * 0.35;
  const c0 = Math.floor(x / step), r0 = Math.floor(y / step), reach = Math.ceil(rad / step);
  for (let r = Math.max(0, r0 - reach); r < Math.min(rows, r0 + reach + 1); r++) {
    for (let c = Math.max(0, c0 - reach); c < Math.min(cols, c0 + reach + 1); c++) {
      const d = Math.hypot(c * step + step / 2 - x, r * step + step / 2 - y);
      if (d >= rad) continue;
      const i = r * cols + c, n = 1 - d / rad, f = n * n * (3 - 2 * n);
      energy[i] = Math.min(1, energy[i] + f * boost);
      vx[i] += dx * 0.045 * f; vy[i] += dy * 0.045 * f;
    }
  }
}
function draw(now: number) {
  frame = 0;
  if (!ctx || !canvas || !allowed()) { clear(); return; }
  if (hasOverlay()) { clear(); return; }
  const dt = Math.min((now - last) / 1000, 0.05); last = now;
  for (let w = waves.length - 1; w >= 0; w--) {
    const wave = waves[w];
    wave.r += 520 * dt;
    if (wave.r >= wave.max) { waves.splice(w, 1); continue; }
    const outer = wave.r + radius * 0.55, inner = Math.max(0, wave.r - radius * 0.55);
    for (let r = Math.max(0, Math.floor((wave.y - outer) / step)); r < Math.min(rows, Math.ceil((wave.y + outer) / step)); r++) {
      for (let c = Math.max(0, Math.floor((wave.x - outer) / step)); c < Math.min(cols, Math.ceil((wave.x + outer) / step)); c++) {
        const i = r * cols + c, dx = c * step + step / 2 - wave.x, dy = r * step + step / 2 - wave.y, d = Math.hypot(dx, dy);
        if (d < inner || d > outer) continue;
        const life = 1 - wave.r / wave.max, force = (1 - Math.abs(d - wave.r) / (radius * 0.55)) * life;
        energy[i] = Math.min(1, energy[i] + force * 0.28);
        vx[i] += dx / (d || 1) * force * 0.65; vy[i] += dy / (d || 1) * force * 0.65;
      }
    }
  }
  let activeField = false;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = r * cols + c, x = Math.max(0, Math.min(cols - 1, Math.round(c - vx[i]))), y = Math.max(0, Math.min(rows - 1, Math.round(r - vy[i])));
    const adv = energy[y * cols + x];
    const avg = (energy[Math.max(0, r - 1) * cols + c] + energy[Math.min(rows - 1, r + 1) * cols + c]
      + energy[r * cols + Math.max(0, c - 1)] + energy[r * cols + Math.min(cols - 1, c + 1)]) * 0.25;
    next[i] = Math.max(0, (energy[i] * 0.88 + avg * 0.12) * decay);
    vx[i] *= 0.91; vy[i] *= 0.91;
    if (Math.abs(vx[i]) > 0.01 || Math.abs(vy[i]) > 0.01) next[i] = next[i] * 0.55 + adv * 0.45;
    if (next[i] > 0.015) activeField = true;
  }
  [energy, next] = [next, energy];
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  ctx.font = `600 ${Math.max(8, Math.floor(step * 1.08))}px JetBrainsMono, monospace`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const bins = Array.from({length: stops.length}, () => [] as [string, number, number][]);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const value = energy[r * cols + c];
    if (value <= 0.015) continue;
    const bin = Math.min(stops.length - 1, Math.floor(value * stops.length));
    bins[bin].push([ramp[Math.min(ramp.length - 1, Math.floor(value * ramp.length))], c * step + step / 2, r * step + step / 2]);
  }
  bins.forEach((bin, i) => {
    ctx!.fillStyle = stops[i];
    for (const [glyph, x, y] of bin) ctx!.fillText(glyph, x, y);
  });
  if (activeField || waves.length) frame = requestAnimationFrame(draw);
}
function sync() {
  heroPanel?.classList.toggle('is-paused', !(allowed() && visible));
  if (!allowed()) clear();
}
function isBackgroundTarget(target: EventTarget | null): target is Element {
  return target instanceof Element && !hasOverlay() && !target.closest(blocked);
}
function move(event: PointerEvent) {
  if (event.pointerType !== 'mouse' || !allowed() || !fine.matches || hasOverlay()) return;
  if (event.target instanceof Element && event.target.closest('.motion-panel')) { pointerX = pointerY = -1000; return; }
  if (isBackgroundTarget(event.target)) {
    const dx = pointerX < 0 ? 0 : event.clientX - pointerX, dy = pointerY < 0 ? 0 : event.clientY - pointerY;
    resize(); inject(event.clientX, event.clientY, dx, dy, false);
    pointerX = event.clientX; pointerY = event.clientY;
    if (!frame) frame = requestAnimationFrame(draw);
  } else pointerX = pointerY = -1000;
}
let pending: {id: number; x: number; y: number; sx: number; sy: number} | undefined;
window.addEventListener('pointerdown', event => {
  if (!allowed() || !event.isPrimary || event.button !== 0 || !isBackgroundTarget(event.target)) { pending = undefined; return; }
  pending = {id: event.pointerId, x: event.clientX, y: event.clientY, sx: scrollX, sy: scrollY};
}, {passive: true});
window.addEventListener('pointerup', event => {
  const start = pending; pending = undefined;
  if (!start || start.id !== event.pointerId || !allowed() || !event.isPrimary || event.button !== 0
    || !isBackgroundTarget(event.target) || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8
    || Math.abs(scrollX - start.sx) > 2 || Math.abs(scrollY - start.sy) > 2) return;
  resize(); inject(event.clientX, event.clientY, 0, 0, true);
  while (waves.length >= waveLimit) waves.shift();
  waves.push({x: event.clientX, y: event.clientY, r: 8, max: Math.max(innerWidth, innerHeight) * 0.55});
  if (!frame) frame = requestAnimationFrame(draw);
}, {passive: true});
window.addEventListener('pointercancel', event => { if (pending?.id === event.pointerId) pending = undefined; }, {passive: true});
if (heroPanel) {
  heroPanel.classList.add('is-animated');
  if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }, {threshold: 0.05}).observe(heroPanel);
  else visible = true;
}
new MutationObserver(sync).observe(document.body, {attributes: true, attributeFilter: ['class', 'open'], childList: true, subtree: true});
reduced.addEventListener('change', sync);
fine.addEventListener('change', sync);
document.addEventListener('visibilitychange', sync);
window.addEventListener('pointermove', move, {passive: true});
window.addEventListener('pointerout', event => { if (!event.relatedTarget) pointerX = pointerY = -1000; });
window.addEventListener('resize', () => { resize(); clear(); }, {passive: true});
window.addEventListener('pagehide', () => { active = false; sync(); }, {passive: true});
window.addEventListener('pageshow', () => { active = true; resize(); sync(); }, {passive: true});
resize();
sync();
