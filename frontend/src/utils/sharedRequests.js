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
