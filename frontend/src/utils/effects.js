/**
 * App-wide interface effects, installed once from App.jsx.
 *  - Sliding indicator for segmented controls (.cf-status-tabs, .cf-view-toggle)
 *  - Live value flash when a KPI number changes after load
 * Everything is attribute/CSS-variable based, so React-owned className and children are never touched.
 */
import { gsap, prefersReducedMotion } from './motion';

const SEGMENTS = '.cf-status-tabs, .cf-view-toggle';
const VALUES = '.ws-stats dd, .dc-backlog-total strong, .dc-backlog-summary dd, .cu-ribbon dd, .cf-kpi > b, .cf-status-tabs b, .ws-donut-total';
const NUMERIC = /-?\d[\d,]*\.?\d*/;

/* ---------- Sliding indicator ---------- */
const sized = new WeakMap();

function placeIndicator(group, animate) {
  const active = group.querySelector('button[aria-pressed="true"]');
  if (!active || !active.offsetWidth) { group.removeAttribute('data-cf-ind'); return; }
  const x = active.offsetLeft, w = active.offsetWidth, y = active.offsetTop, h = active.offsetHeight;
  group.style.setProperty('--ind-x', `${x}px`);
  group.style.setProperty('--ind-y', `${y}px`);
  group.style.setProperty('--ind-w', `${w}px`);
  group.style.setProperty('--ind-h', `${h}px`);
  group.setAttribute('data-cf-ind', animate ? 'live' : 'still');
}

function wireSegment(group) {
  if (sized.has(group)) return;
  const observer = new ResizeObserver(() => placeIndicator(group, false));
  observer.observe(group);
  sized.set(group, observer);
  placeIndicator(group, false);
  // Enable the transition only after the first placement so the pill doesn't slide in from 0 on load.
  requestAnimationFrame(() => placeIndicator(group, !prefersReducedMotion()));
}

/* ---------- Live value flash ---------- */
const lastValue = new WeakMap();

function valueOf(el) {
  const match = el.textContent.match(NUMERIC);
  return match ? match[0] : null;
}

function noteValue(el) {
  if (Number(el.dataset.cfCounting) > Date.now()) return;
  const next = valueOf(el);
  const prev = lastValue.get(el);
  lastValue.set(el, next);
  if (prev == null || next == null || prev === next) return;
  if (el.closest('.is-loading') || prefersReducedMotion()) return;
  el.classList.remove('cf-flash');
  void el.offsetWidth; // restart the keyframes
  el.classList.add('cf-flash');
  el.addEventListener('animationend', () => el.classList.remove('cf-flash'), { once: true });
}

/* ---------- Install ---------- */
export function installEffects() {
  if (typeof window === 'undefined') return () => {};
  let frame = 0;
  const scan = () => {
    frame = 0;
    document.querySelectorAll(SEGMENTS).forEach(wireSegment);
    document.querySelectorAll(VALUES).forEach(el => { if (!lastValue.has(el)) lastValue.set(el, Number(el.dataset.cfCounting) > Date.now() ? null : valueOf(el)); });
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(scan); };

  const mutations = new MutationObserver(records => {
    for (const record of records) {
      const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
      if (!target) continue;
      if (record.type === 'attributes') {
        const group = target.closest(SEGMENTS);
        if (group) placeIndicator(group, !prefersReducedMotion());
        continue;
      }
      const valueEl = target.closest(VALUES);
      if (valueEl) noteValue(valueEl);
    }
    schedule();
  });
  mutations.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-pressed'] });
  scan();

  return () => {
    mutations.disconnect();
    cancelAnimationFrame(frame);
  };
}

/* ---------- View morph (List <-> Pipeline / Cards) ---------- */
/**
 * Call before the view switches: freezes the container at its current height,
 * then after React renders the new view, eases the height to fit and lifts the new content in.
 */
export function morphView(container, commit) {
  if (!container || prefersReducedMotion()) { commit(); return; }
  const from = container.offsetHeight;
  commit();
  requestAnimationFrame(() => {
    const to = container.scrollHeight;
    gsap.killTweensOf(container);
    gsap.fromTo(container, { height: from, overflow: 'hidden' }, { height: to, duration: 0.42, ease: 'power3.inOut', clearProps: 'height,overflow' });
    // Rows and cards stagger in through their own list motion; the stage only settles its height and fades.
    gsap.fromTo(container, { autoAlpha: 0.4 }, { autoAlpha: 1, duration: 0.3, ease: 'power2.out', clearProps: 'opacity,visibility' });
  });
}
