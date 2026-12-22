export const phoneInsights = { key: 'callflow:phone-insights', byDefault: false };
export const wideInsights = { key: 'callflow:wide-insights', byDefault: true };
export const phoneInsightsQuery = '(max-width: 767px)';

export function readInsightsOpen({ key, byDefault }) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? saved === 'open' : byDefault;
  } catch {
    return byDefault;
  }
}

export function readCurrentInsightsOpen() {
  return readInsightsOpen(window.matchMedia(phoneInsightsQuery).matches ? phoneInsights : wideInsights);
}
