export {};

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(any-pointer: fine) and (any-hover: hover)');
const heroPanel = document.querySelector<HTMLElement>('.motion-panel');
const canvas = document.querySelector<HTMLCanvasElement>('.pointer-trail');
const ctx = canvas?.getContext('2d');
const cell = 20;
const glyphs = '.:-~=+*%#@';
const peakAlpha = 0.9;
const minAmp = 0.04;
const maxCellsPerFrame = 420;
const wakeFade = 420;
const wakeLimit = 28;
const wakeRadius = 2;
const pulseMaxRadius = 6.5;
const pulseDuration = 760;
const pulseEchoDelay = 150;
const pulseLimit = 8;
const blockedSelector = [
  '.boot', '#mobile-menu', '.site-header', 'nav', 'footer',
  '.project-card', '.document', '.writing-art-frame', '.tool', '.tools-row', '.slider-controls',
  '.terminal-shell', '#command-form', 'form', 'a', 'button', 'input',
  'textarea', 'select', 'option', 'label', '[role="button"]', '[role="link"]',
  '[contenteditable="true"]', '.entry-date',
  'h1, h2, h3, h4, h5, h6, p, strong, em, time, img, canvas, svg, li, span, pre, code, blockquote',
].join(',');
const wake: Array<{x: number; y: number; time: number}> = [];
const pulses: Array<{x: number; y: number; time: number}> = [];
let frame = 0;
let previous: {x: number; y: number} | undefined;
let pendingPointer: {id: number; x: number; y: number; sx: number; sy: number} | undefined;
let visible = false;
let active = true;
const allowed = () => active && !document.hidden && !reduced.matches && !document.body.classList.contains('title-paused');
const hasOverlay = () => Boolean(document.querySelector('.boot, #mobile-menu[open]'));

function clearTrail() {
  previous = undefined;
  wake.length = 0;
  if (!pulses.length) {
    cancelAnimationFrame(frame);
    frame = 0;
    if (canvas) ctx?.clearRect(0, 0, canvas.width, canvas.height);
  }
}
function clear() {
  cancelAnimationFrame(frame);
  frame = 0;
  previous = undefined;
  pendingPointer = undefined;
  wake.length = 0;
  pulses.length = 0;
  if (canvas) ctx?.clearRect(0, 0, canvas.width, canvas.height);
}
function ensureCanvasSize(): boolean {
  if (!canvas) return false;
  const {clientWidth: width, clientHeight: height} = document.documentElement;
  if (canvas.width !== width || canvas.height !== height) {
    clear();
    canvas.width = width;
    canvas.height = height;
  }
  return true;
}
function sync() {
  heroPanel?.classList.toggle('is-paused', !(allowed() && visible));
  if (!allowed()) clear();
  else if (!fine.matches) clearTrail();
}
function stampField(field: Map<number, number>, cols: number, rows: number, cx: number, cy: number, amp: number) {
  if (amp < minAmp || cx < 0 || cy < 0 || cx >= cols || cy >= rows) return;
  const key = cy * cols + cx;
  const prev = field.get(key) ?? 0;
  if (amp > prev) field.set(key, Math.min(1, amp));
}
function accumulateWake(field: Map<number, number>, cols: number, rows: number, now: number) {
  for (let i = wake.length - 1; i >= 0; i--) {
    const node = wake[i];
    const age = now - node.time;
    if (age < 0 || age >= wakeFade) {
      if (age >= wakeFade) wake.splice(i, 1);
      continue;
    }
    const life = (1 - age / wakeFade) ** 1.4;
    for (let dy = -wakeRadius; dy <= wakeRadius; dy++) {
      for (let dx = -wakeRadius; dx <= wakeRadius; dx++) {
        const d = Math.hypot(dx, dy);
        if (d > wakeRadius + 0.35) continue;
        const wave = 0.72 + 0.28 * Math.cos(d * 2.4 - age * 0.018);
        const amp = Math.exp(-d * d * 0.6) * wave * life;
        stampField(field, cols, rows, node.x + dx, node.y + dy, amp);
      }
    }
  }
}
function accumulatePulses(field: Map<number, number>, cols: number, rows: number, now: number) {
  const bound = Math.ceil(pulseMaxRadius) + 1;
  for (let i = pulses.length - 1; i >= 0; i--) {
    const pulse = pulses[i];
    const elapsed = now - pulse.time;
    if (elapsed < 0 || elapsed >= pulseDuration) {
      if (elapsed >= pulseDuration) pulses.splice(i, 1);
      continue;
    }
    const progress = elapsed / pulseDuration;
    const r1 = progress * pulseMaxRadius;
    const envelope1 = (1 - progress) ** 1.1;
    const hasEcho = elapsed >= pulseEchoDelay;
    const echoProgress = hasEcho ? (elapsed - pulseEchoDelay) / (pulseDuration - pulseEchoDelay) : 0;
    const r2 = echoProgress * (pulseMaxRadius * 0.76);
    const envelope2 = hasEcho ? 0.58 * ((1 - echoProgress) ** 1.25) : 0;

    for (let dy = -bound; dy <= bound; dy++) {
      for (let dx = -bound; dx <= bound; dx++) {
        const d = Math.hypot(dx, dy);
        if (d > pulseMaxRadius + 1.2) continue;
        const ring1 = Math.exp(-((d - r1) ** 2) / 1.35) * envelope1;
        const ring2 = hasEcho ? Math.exp(-((d - r2) ** 2) / 1.0) * envelope2 : 0;
        const ripple = 0.86 + 0.14 * Math.cos((d - r1) * 2.1);
        const amp = Math.min(1, Math.max(ring1, ring2) * ripple);
        stampField(field, cols, rows, pulse.x + dx, pulse.y + dy, amp);
      }
    }
  }
}
function draw(now: number) {
  frame = 0;
  if (!ctx || !canvas || !allowed() || hasOverlay()) { clear(); return; }
  if (!fine.matches) { wake.length = 0; previous = undefined; }
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const cols = Math.ceil(canvas.width / cell);
  const rows = Math.ceil(canvas.height / cell);
  const field = new Map<number, number>();
  accumulateWake(field, cols, rows, now);
  accumulatePulses(field, cols, rows, now);

  if (field.size) {
    ctx.fillStyle = '#f5f5f0';
    ctx.font = '600 14px JetBrainsMono, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let drawn = 0;
    for (const [key, amp] of field) {
      if (drawn >= maxCellsPerFrame) break;
      const cx = key % cols;
      const cy = Math.floor(key / cols);
      const glyph = glyphs[Math.min(glyphs.length - 1, Math.floor(amp * glyphs.length))];
      ctx.globalAlpha = Math.min(peakAlpha, amp * peakAlpha);
      ctx.fillText(glyph, cx * cell + cell * 0.5, cy * cell + cell * 0.5);
      drawn++;
    }
    ctx.globalAlpha = 1;
  }

  if (!wake.length) previous = undefined;
  if (wake.length || pulses.length) frame = requestAnimationFrame(draw);
}
function isBackgroundTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element) || hasOverlay()) return false;
  return !target.closest(blockedSelector);
}
function invalidateMovedPointer(event: PointerEvent) {
  if (!pendingPointer || pendingPointer.id !== event.pointerId) return;
  if (Math.hypot(event.clientX - pendingPointer.x, event.clientY - pendingPointer.y) > 8) {
    pendingPointer = undefined;
  }
}
function pointerDown(event: PointerEvent) {
  if (!ctx || !canvas || !allowed() || !event.isPrimary || event.button !== 0) return;
  if (!isBackgroundTarget(event.target)) { pendingPointer = undefined; return; }
  pendingPointer = { id: event.pointerId, x: event.clientX, y: event.clientY, sx: window.scrollX, sy: window.scrollY };
}
function pointerCancel(event: PointerEvent) {
  if (pendingPointer?.id === event.pointerId) pendingPointer = undefined;
}
function pointerUp(event: PointerEvent) {
  const start = pendingPointer;
  if (!start || start.id !== event.pointerId) return;
  pendingPointer = undefined;
  if (!ctx || !canvas || !allowed() || !event.isPrimary || event.button !== 0) return;
  if (!isBackgroundTarget(event.target)) return;
  if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) return;
  if (Math.abs(window.scrollX - start.sx) > 2 || Math.abs(window.scrollY - start.sy) > 2) return;
  if (!ensureCanvasSize()) return;
  while (pulses.length >= pulseLimit) pulses.shift();
  pulses.push({ x: Math.floor(event.clientX / cell), y: Math.floor(event.clientY / cell), time: performance.now() });
  if (!frame) frame = requestAnimationFrame(draw);
}
function move(event: PointerEvent) {
  invalidateMovedPointer(event);
  if (!ctx || !canvas || event.pointerType !== 'mouse' || !allowed() || !fine.matches || hasOverlay()) return;
  if (event.target instanceof Element && event.target.closest('.motion-panel')) {
    clearTrail();
    return;
  }
  if (!ensureCanvasSize()) return;
  const x = Math.floor(event.clientX / cell), y = Math.floor(event.clientY / cell);
  const start = previous ?? {x, y};
  const distance = Math.max(Math.abs(x - start.x), Math.abs(y - start.y));
  const time = performance.now();
  for (let i = Math.max(0, distance - 24); i <= distance; i++) {
    const t = distance ? i / distance : 1;
    const tx = Math.round(start.x + (x - start.x) * t), ty = Math.round(start.y + (y - start.y) * t);
    const last = wake[wake.length - 1];
    if (last && last.x === tx && last.y === ty) last.time = time;
    else wake.push({ x: tx, y: ty, time });
  }
  while (wake.length > wakeLimit) wake.shift();
  previous = {x, y};
  if (!frame) frame = requestAnimationFrame(draw);
}

if (heroPanel) {
  heroPanel.classList.add('is-animated');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }, { threshold: 0.05 });
    observer.observe(heroPanel);
  } else visible = true;
}
new MutationObserver(sync).observe(document.body, {attributes:true, attributeFilter:['class']});
reduced.addEventListener('change', sync);
fine.addEventListener('change', sync);
document.addEventListener('visibilitychange', sync);
window.addEventListener('pointerdown', pointerDown, {passive:true});
window.addEventListener('pointerup', pointerUp, {passive:true});
window.addEventListener('pointercancel', pointerCancel, {passive:true});
window.addEventListener('pointermove', move, {passive:true});
window.addEventListener('pointerout', event => { if (!event.relatedTarget) previous = undefined; });
window.addEventListener('resize', clear, {passive:true});
window.addEventListener('pagehide', () => { active = false; sync(); });
window.addEventListener('pageshow', () => { active = true; sync(); });
sync();