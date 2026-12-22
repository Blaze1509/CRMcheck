import { useId, useState, useSyncExternalStore } from 'react';
import { phoneInsights, wideInsights, phoneInsightsQuery, readInsightsOpen } from '../utils/insightsPreference';

const phoneScreen = window.matchMedia(phoneInsightsQuery);
const watchScreen = notify => { phoneScreen.addEventListener('change', notify); return () => phoneScreen.removeEventListener('change', notify); };

/**
 * Wraps a page's charts and summary cards behind one small show/hide button, so the list and its main action can come first.
 * The choice is shared by every page.
 */
export default function InsightsPanel({ children }) {
  const isPhone = useSyncExternalStore(watchScreen, () => phoneScreen.matches);
  const [openOn, setOpenOn] = useState(() => ({ phone: readInsightsOpen(phoneInsights), wide: readInsightsOpen(wideInsights) }));
  const bodyId = useId();
  const open = isPhone ? openOn.phone : openOn.wide;
  const toggle = () => {
    setOpenOn(current => ({ ...current, [isPhone ? 'phone' : 'wide']: !open }));
    try { localStorage.setItem((isPhone ? phoneInsights : wideInsights).key, open ? 'closed' : 'open'); } catch { /* private mode: not remembered */ }
  };
  return <div className={`cf-insights ${open ? 'is-open' : ''}`}>
    <button type="button" className="cf-insights-toggle" aria-expanded={open} aria-controls={bodyId} onClick={toggle}>
      {open ? 'Hide insights' : 'Show insights'}
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
    </button>
    <div id={bodyId} className="cf-insights-body">{children}</div>
  </div>;
}
