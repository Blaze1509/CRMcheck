let epoch = 0;
const resetters = new Map();
export const getSessionEpoch = () => epoch;
export function registerSessionReset(name, reset) { resetters.set(name, reset); }
export function resetSessionState() {
  epoch++;
  for (const reset of resetters.values()) {
    try { reset(); } catch (error) { console.error('Failed to clear session data:', error); }
  }
}
