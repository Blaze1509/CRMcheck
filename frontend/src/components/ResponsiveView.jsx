import { useCallback, useMemo, useSyncExternalStore } from 'react';

// Keep the existing breakpoint/layout, but do not mount its hidden counterpart.
export default function ResponsiveView({ desktop = false, breakpoint = 1024, children }) {
  const media = useMemo(() => window.matchMedia('(min-width: ' + breakpoint + 'px)'), [breakpoint]);
  const subscribe = useCallback(notify => {
    media.addEventListener('change', notify);
    return () => media.removeEventListener('change', notify);
  }, [media]);
  const snapshot = useCallback(() => media.matches, [media]);
  const matches = useSyncExternalStore(subscribe, snapshot, () => false);
  return (desktop ? matches : !matches) ? children : null;
}
