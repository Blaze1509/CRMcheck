import { useId, useState, useSyncExternalStore } from 'react';

// Phones start folded and larger screens start open; each remembers its own last choice.
const PHONE = { key: 'callflow:phone-insights', byDefault: false };
const WIDE = { key: 'callflow:wide-insights', byDefault: true };
const readOpen = ({ key, byDefault }) => {
  try { const saved = localStorage.getItem(key); return saved ? saved === 'open' : byDefault; } catch { return byDefault; }
};

const phoneScreen = window.matchMedia('(max-width: 767px)');
const watchScreen = notify => { phoneScreen.addEventListener('change', notify); return () => phoneScreen.removeEventListener('change', notify); };

/**
 * Wraps a page's charts and summary cards behind one small show/hide button, so the list and its main action can come first.
 * The choice is shared by every page.
 */
export default function InsightsPanel({ children }) {
  const isPhone = useSyncExternalStore(watchScreen, () => phoneScreen.matches);
  const [openOn, setOpenOn] = useState(() => ({ phone: readOpen(PHONE), wide: readOpen(WIDE) }));
  const bodyId = useId();
  const open = isPhone ? openOn.phone : openOn.wide;
  const toggle = () => {
    setOpenOn(current => ({ ...current, [isPhone ? 'phone' : 'wide']: !open }));
    try { localStorage.setItem((isPhone ? PHONE : WIDE).key, open ? 'closed' : 'open'); } catch { /* private mode: not remembered */ }
  };
  return <div className={`cf-insights ${open ? 'is-open' : ''}`}>
    <button type="button" className="cf-insights-toggle" aria-expanded={open} aria-controls={bodyId} onClick={toggle}>
      {open ? 'Hide insights' : 'Show insights'}
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
    </button>
    <div id={bodyId} className="cf-insights-body">{children}</div>
  </div>;
}
