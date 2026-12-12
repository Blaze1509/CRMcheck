import { useEffect, useRef } from 'react';

// Refresh the mounted page after a gap in delivery, preserving its current filters and modals.
export default function useRealtimeRefresh(refresh) {
  const latestRefresh = useRef(refresh);
  useEffect(() => { latestRefresh.current = refresh; }, [refresh]);
  useEffect(() => {
    let active = true;
    let running = false;
    let pending = false;
    const reconcile = async () => {
      if (!active) return;
      if (running) { pending = true; return; }
      running = true;
      try {
        do {
          pending = false;
          await latestRefresh.current();
        } while (active && pending);
      } catch (error) {
        console.error('Failed to refresh after reconnect:', error);
      } finally { running = false; }
    };
    window.addEventListener('callflow:reconnected', reconcile);
    return () => {
      active = false;
      window.removeEventListener('callflow:reconnected', reconcile);
    };
  }, []);
}
