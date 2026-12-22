import { useEffect, useRef } from 'react';
import { gsap, playTiles, playInsights, playList, playSwap, revealOnScroll } from '../utils/motion';

// React bindings for the motion layer. Every animation runs inside a gsap.context() scoped to the
// component's root and is reverted on unmount, so nothing keeps running on detached nodes.

/** Analytics block: tiles rise on mount; charts draw and numbers count once data first arrives. */
export function useInsightMotion(ref, ready) {
  useEffect(() => {
    const ctx = gsap.context(() => playTiles(ref.current), ref);
    return () => ctx.revert();
  }, [ref]);
  useEffect(() => {
    if (!ready) return undefined;
    const ctx = gsap.context(() => playInsights(ref.current, { tiles: false }), ref);
    return () => ctx.revert();
  }, [ref, ready]);
}

/** List rows / cards cascade in whenever `key` changes (filter, tab, view). */
export function useListMotion(ref, selector, key) {
  useEffect(() => {
    const ctx = gsap.context(() => playList(ref.current, selector), ref);
    return () => ctx.revert();
  }, [ref, selector, key]);
}

/** Crossfade a block when its content swaps (skips the first render). */
export function useSwapMotion(ref, key) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return undefined; }
    const ctx = gsap.context(() => playSwap(ref.current), ref);
    return () => ctx.revert();
  }, [ref, key]);
}

/** Sections below the fold fade up once as they scroll into view. */
export function useScrollReveal(ref, selector, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const ctx = gsap.context(() => revealOnScroll(ref.current, selector), ref);
    return () => ctx.revert();
  }, [ref, selector, enabled]);
}
