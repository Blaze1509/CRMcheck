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
