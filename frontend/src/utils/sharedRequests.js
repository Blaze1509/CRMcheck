// Shares only pending work; results remain in their owning, session-scoped store.
export function createSharedRequest() {
  const pending = new Map();
  return (key, operation) => {
    if (pending.has(key)) return pending.get(key);
    const promise = Promise.resolve().then(operation);
    pending.set(key, promise);
    const clear = () => { if (pending.get(key) === promise) pending.delete(key); };
    promise.then(clear, clear);
    return promise;
  };
}

// Bursts (several events, focus + visibilitychange, reconnect) collapse into at most one running task plus one
// trailing rerun. The rerun matters: something may have changed after the running request was answered, and the
// server value stays authoritative. cancel() drops a pending rerun (unmount / account change).
export function createCoalescedTask(task) {
  let running = null;
  let rerun = false;
  let cancelled = false;
  const run = () => {
    cancelled = false;
    if (running) { rerun = true; return running; }
    running = (async () => {
      try {
        do {
          rerun = false;
          try { await task(); } catch { /* the task reports its own errors; a later trigger retries */ }
        } while (rerun && !cancelled);
      } finally { running = null; }
    })();
    return running;
  };
  run.cancel = () => { cancelled = true; rerun = false; };
  return run;
}

export function createReferenceLoader({ session, read, request, commit, onError, cache = true }) {
  const share = createSharedRequest();
  let loadedSession;
  // Bumped by invalidate(): a response requested before it is discarded, so it cannot
  // overwrite newer data or mark the cache fresh again. Unless a newer load already
  // refilled the cache, its callers get a fresh reload instead.
  let generation = 0;
  const load = async (options = {}) => {
    const key = session();
    if (!key) return [];
    if (cache && !options.force && loadedSession === key) return read();
    const requested = generation;
    return share(`${key}:${requested}`, async () => {
      try {
        const data = await request();
        if (session() !== key) return [];
        if (generation !== requested) return loadedSession === key ? read() : load({ force: true });
        commit(data);
        loadedSession = key;
        return data;
      } catch (error) {
        if (session() === key) onError?.(error);
        return [];
      }
    });
  };
  load.invalidate = () => {
    generation++;
    loadedSession = undefined;
  };
  return load;
}

// A05: counts mounted views of a list. Live-event refreshes run only while the list is on screen; otherwise the
// page loads fresh data when it mounts again, so nothing is fetched in the background for an unseen page.
export function createViewerGate() {
  let viewers = 0;
  return {
    attach() {
      viewers++;
      let detached = false;
      return () => { if (!detached) { detached = true; viewers--; } };
    },
    get active() { return viewers > 0; },
  };
}

/**
 * Live-update refresh for list pages. Socket events from other users only *schedule* a reload:
 * - a burst of events within `delay` ms becomes one reload (the changed row is already patched in place);
 * - while the tab is hidden nothing is fetched; one reload runs when the tab becomes visible again.
 * Runs through createCoalescedTask, so a reload never overlaps another. cancel() drops anything pending.
 */
export function createLiveRefresh(task, { delay = 700, doc = globalThis.document, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
  const run = createCoalescedTask(task);
  let timer = null;
  let pendingWhileHidden = false;
  const hidden = () => Boolean(doc?.hidden);
  const fire = () => { timer = null; if (hidden()) { pendingWhileHidden = true; return; } run(); };
  const schedule = () => {
    if (hidden()) { pendingWhileHidden = true; return; }
    if (timer !== null) clearTimer(timer);
    timer = setTimer(fire, delay);
  };
  doc?.addEventListener?.('visibilitychange', () => {
    if (!hidden() && pendingWhileHidden) { pendingWhileHidden = false; schedule(); }
  });
  schedule.cancel = () => {
    if (timer !== null) clearTimer(timer);
    timer = null;
    pendingWhileHidden = false;
    run.cancel();
  };
  return schedule;
}

// Reads a bounded list API to the end: the first page gives the total, then the remaining pages
// (at most maxPages in all) are requested a few at a time instead of one after another.
// fetchPage(offset) must resolve to { items, total }. Rows come back in offset order.
export async function fetchAllPages(fetchPage, { pageSize = 100, maxPages = 10, concurrency = 3 } = {}) {
  const first = await fetchPage(0);
  const pages = [first.items || []];
  const count = Math.min(maxPages, Math.ceil((first.total || 0) / pageSize));
  if (pages[0].length === 0 || count <= 1) return pages[0];
  let next = 1;
  const worker = async () => {
    while (next < count) {
      const index = next++;
      pages[index] = (await fetchPage(index * pageSize)).items || [];
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, count - 1) }, worker));
  return pages.flat();
}
