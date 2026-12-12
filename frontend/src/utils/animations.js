import { gsap } from 'gsap';

const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const selectElements = (target, selector) => {
  const container = typeof target === 'string' ? document.querySelector(target) : target;
  if (!container?.querySelectorAll) return [];
  return [...container.querySelectorAll(selector.trim().startsWith('>') ? `:scope ${selector}` : selector)];
};

/**
 * Animate page entrance / header dropping from top to bottom
 * @param {HTMLElement|string} target
 * @param {object} options
 */
export const animatePageHeader = (target, options = {}) => {
  if (!target) return;
  try {
    gsap.killTweensOf(target);
    if (prefersReducedMotion()) return gsap.set(target, { opacity: 1, y: 0 });
    return gsap.fromTo(
      target,
      { y: -30, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.6,
        ease: 'power3.out',
        ...options,
      }
    );
  } catch (err) {
    console.warn('animatePageHeader error:', err);
  }
};

/**
 * Animate container with staggered children
 * @param {HTMLElement|string} container
 * @param {string} childSelector
 * @param {object} options
 */
export const animateStaggerCascade = (container, childSelector = '> *', options = {}) => {
  if (!container) return;
  try {
    const elements = selectElements(container, childSelector);
    if (!elements || elements.length === 0) return;

    gsap.killTweensOf(elements);
    if (prefersReducedMotion()) return gsap.set(elements, { opacity: 1, y: 0, scale: 1 });
    return gsap.fromTo(
      elements,
      { y: 20, opacity: 0, scale: 0.98 },
      {
        y: 0,
        opacity: 1,
        scale: 1,
        duration: 0.5,
        stagger: { amount: 0.18 },
        ease: 'power2.out',
        ...options,
      }
    );
  } catch (err) {
    console.warn('animateStaggerCascade error:', err);
  }
};

/**
 * Animate table rows sequentially
 * @param {HTMLElement|string} tbody
 * @param {object} options
 */
export const animateTableRows = (tbody, options = {}) => {
  if (!tbody) return;
  try {
    const rows = selectElements(tbody, 'tr');
    if (!rows || rows.length === 0) return;

    gsap.killTweensOf(rows);
    gsap.set(rows, { opacity: 1, y: 0 });
    if (prefersReducedMotion()) return;
    const visibleRows = rows.slice(0, 12);
    return gsap.fromTo(
      visibleRows,
      { opacity: 0, y: 12 },
      {
        opacity: 1,
        y: 0,
        duration: 0.35,
        stagger: { amount: 0.18 },
        ease: 'power2.out',
        ...options,
      }
    );
  } catch (err) {
    console.warn('animateTableRows error:', err);
  }
};

/**
 * Animate modal opening with elastic spring pop-in
 * @param {HTMLElement} modalElement
 * @param {object} options
 */
export const animateModalSpring = (modalElement, options = {}) => {
  if (!modalElement) return;
  try {
    gsap.killTweensOf(modalElement);
    if (prefersReducedMotion()) return gsap.set(modalElement, { opacity: 1, y: 0, scale: 1 });
    return gsap.fromTo(
      modalElement,
      { scale: 0.88, opacity: 0, y: 15 },
      {
        scale: 1,
        opacity: 1,
        y: 0,
        duration: 0.4,
        ease: 'back.out(1.5)',
        ...options,
      }
    );
  } catch (err) {
    console.warn('animateModalSpring error:', err);
  }
};

/**
 * Notification Bell Jiggle / Ring Animation
 * @param {HTMLElement} bellElement
 */
export const animateBellRing = (bellElement) => {
  if (!bellElement) return;
  try {
    gsap.killTweensOf(bellElement);
    if (prefersReducedMotion()) return gsap.set(bellElement, { rotation: 0 });
    const tl = gsap.timeline();
    tl.to(bellElement, { rotation: 18, duration: 0.08, ease: 'power1.inOut' })
      .to(bellElement, { rotation: -18, duration: 0.08, ease: 'power1.inOut' })
      .to(bellElement, { rotation: 12, duration: 0.08, ease: 'power1.inOut' })
      .to(bellElement, { rotation: -12, duration: 0.08, ease: 'power1.inOut' })
      .to(bellElement, { rotation: 6, duration: 0.08, ease: 'power1.inOut' })
      .to(bellElement, { rotation: 0, duration: 0.08, ease: 'power1.inOut' });
    return tl;
  } catch (err) {
    console.warn('animateBellRing error:', err);
  }
};
