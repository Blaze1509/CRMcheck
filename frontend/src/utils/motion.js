import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Shared motion language: one set of timings and easings for the whole app.
export const MOTION = {
  fast: 0.22,
  base: 0.5,
  slow: 0.9,
  ease: 'power3.out',
  easeSoft: 'power2.out',
  easeDraw: 'expo.out',
  stagger: 0.06,
};

export const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const all = (root, selector) => (root ? [...root.querySelectorAll(selector.split(',').map(s => (s.trim().startsWith('>') ? `:scope ${s.trim()}` : s)).join(','))] : []);

/**
 * Count a number up to the value already rendered in the element ("140 d", "83%", "2.5", "1,240").
 * The element ends with exactly the text React rendered, so React stays the owner of the content.
 */
export function countUp(el, { duration = MOTION.slow, delay = 0 } = {}) {
  const text = el.textContent;
  const match = text.match(/-?[\d,]*\.?\d+/);
  if (!match) return null;
  const target = Number(match[0].replace(/,/g, ''));
  if (!Number.isFinite(target) || target === 0) return null;
  const decimals = (match[0].split('.')[1] || '').length;
  const grouped = match[0].includes(',');
  const [before, after] = [text.slice(0, match.index), text.slice(match.index + match[0].length)];
  const state = { v: 0 };
  el.dataset.cfCounting = String(Date.now() + (duration + delay) * 1000 + 300); // expiry, in case a revert skips onComplete
  const done = () => { el.textContent = text; delete el.dataset.cfCounting; };
  return gsap.to(state, {
    v: target, duration, delay, ease: 'power2.out',
    onUpdate: () => {
      const n = decimals ? state.v.toFixed(decimals) : Math.round(state.v);
      el.textContent = `${before}${grouped ? Number(n).toLocaleString('en-IN') : n}${after}`;
    },
    onComplete: done,
    onInterrupt: done,
  });
}

/**
 * Entrance for analytics blocks: tiles rise in, then every known chart mark draws itself and
 * headline numbers count up. Call inside a gsap.context() scoped to the block.
 */
export function playInsights(root, { tiles: withTiles = true } = {}) {
  if (!root || prefersReducedMotion()) return;
  const tiles = withTiles ? all(root, '.cf-card, .cu-tile, .cu-ribbon, .cf-followup, .dc-backlog') : [];
  const tl = gsap.timeline({ defaults: { ease: MOTION.ease } });
  if (tiles.length) tl.from(tiles, { y: 18, autoAlpha: 0, duration: MOTION.base, stagger: MOTION.stagger, clearProps: 'transform,opacity,visibility' }, 0);

  // Vertical bars grow from the baseline.
  const bars = all(root, '.ws-chart-bars span, .dc-week-bars > div > span');
  if (bars.length) tl.from(bars, { scaleY: 0, transformOrigin: '50% 100%', duration: 0.7, ease: MOTION.easeDraw, stagger: { each: 0.025, from: 'start' }, clearProps: 'transform' }, 0.15);

  // Horizontal tracks and bands fill from the left.
  const fills = all(root, '.dc-age-track > span, .dc-person-track > span, .cu-life-band > span, .ws-waiting-bar > span, .cu-rank-mix, .cu-card-mix');
  if (fills.length) tl.from(fills, { scaleX: 0, transformOrigin: '0% 50%', duration: 0.8, ease: MOTION.easeDraw, stagger: 0.05, clearProps: 'transform' }, 0.2);

  // Donut segments sweep around the ring.
  all(root, '.ws-donut-seg, .cf-donut-seg').forEach((seg, i) => {
    const dash = seg.getAttribute('stroke-dasharray');
    if (!dash) return;
    const [len, gap] = dash.split(/[ ,]+/).map(Number);
    tl.fromTo(seg, { attr: { 'stroke-dasharray': `0 ${len + gap}` } }, { attr: { 'stroke-dasharray': dash }, duration: 0.9, ease: 'power2.inOut' }, 0.2 + i * 0.12);
  });

  // Waffle squares cascade diagonally.
  const cells = all(root, '.cu-waffle > span');
  if (cells.length) tl.from(cells, { scale: 0, autoAlpha: 0, duration: 0.35, ease: 'back.out(2)', stagger: { each: 0.006, grid: [5, 20], from: 'start', axis: null }, clearProps: 'transform,opacity,visibility' }, 0.2);

  // Overlapping channel circles settle in from either side.
  const venn = all(root, '.cu-venn circle');
  if (venn.length) tl.from(venn, { scale: 0.6, autoAlpha: 0, x: (i) => (i ? 24 : -24), svgOrigin: '120 75', duration: 0.8, ease: 'back.out(1.4)', stagger: 0.08 }, 0.2);

  // Area chart: the line draws, the fill fades up, the dots pop.
  all(root, '.cu-area-line').forEach(line => {
    line.setAttribute('pathLength', '1');
    tl.fromTo(line, { attr: { 'stroke-dasharray': '1 1', 'stroke-dashoffset': 1 } }, { attr: { 'stroke-dashoffset': 0 }, duration: 1.1, ease: 'power2.inOut', onComplete: () => { line.removeAttribute('stroke-dasharray'); line.removeAttribute('stroke-dashoffset'); } }, 0.2);
  });
  const areaFill = all(root, '.cu-area svg > path:not(.cu-area-line)');
  if (areaFill.length) tl.from(areaFill, { autoAlpha: 0, duration: 0.8 }, 0.6);
  const dots = all(root, '.cu-area-dots > span');
  if (dots.length) tl.from(dots, { scale: 0, duration: 0.3, ease: 'back.out(3)', stagger: 0.05, clearProps: 'transform' }, 0.5);

  // Headline numbers count up.
  all(root, '.ws-stats dd, .dc-stats dd, .cu-ribbon dd, .ws-donut-total, .cu-venn-n, .cu-growth-total b').forEach(el => {
    const tween = countUp(el, { duration: 1 });
    if (tween) tl.add(tween, 0.15);
  });
  return tl;
}

/** Tiles of an analytics block rise in (used on mount, before chart data arrives). */
export function playTiles(root) {
  if (!root || prefersReducedMotion()) return null;
  const tiles = all(root, '.cf-card, .cu-tile, .cu-ribbon, .dc-backlog');
  if (!tiles.length) return null;
  return gsap.from(tiles, { y: 18, autoAlpha: 0, duration: MOTION.base, ease: MOTION.ease, stagger: MOTION.stagger, clearProps: 'transform,opacity,visibility' });
}

/** Rows or cards cascade in (only the first visible ones, so long lists stay cheap). */
export function playList(root, selector, { max = 14 } = {}) {
  if (!root || prefersReducedMotion()) return null;
  const items = all(root, selector).slice(0, max);
  if (!items.length) return null;
  return gsap.from(items, { y: 14, autoAlpha: 0, duration: 0.45, ease: MOTION.ease, stagger: 0.035, clearProps: 'transform,opacity,visibility' });
}

/** Crossfade a block after its content swaps (e.g. List ↔ Pipeline). */
export function playSwap(el) {
  if (!el || prefersReducedMotion()) return null;
  return gsap.fromTo(el, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: MOTION.easeSoft, clearProps: 'transform,opacity,visibility' });
}

/**
 * Below-the-fold sections fade up the first time they scroll into view.
 * Elements already on screen are left alone (their entrance is handled elsewhere).
 */
export function revealOnScroll(root, selector) {
  if (!root || prefersReducedMotion()) return;
  const targets = all(root, selector).filter(el => el.getBoundingClientRect().top > window.innerHeight * 0.92);
  if (!targets.length) return;
  gsap.set(targets, { autoAlpha: 0, y: 20 });
  ScrollTrigger.batch(targets, {
    start: 'top 92%',
    once: true,
    onEnter: batch => gsap.to(batch, { autoAlpha: 1, y: 0, duration: 0.55, ease: MOTION.ease, stagger: 0.06, overwrite: true, clearProps: 'transform,opacity,visibility' }),
  });
  ScrollTrigger.refresh();
  // Async content (charts, lists) changes the page height after mount: re-measure so nothing stays hidden.
  let frame = 0;
  const observer = new ResizeObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => ScrollTrigger.refresh()); });
  observer.observe(document.body);
  return () => { observer.disconnect(); cancelAnimationFrame(frame); };
}

export { gsap, ScrollTrigger };
