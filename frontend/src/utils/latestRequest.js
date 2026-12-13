// Latest-request-wins for inputs that can change faster than responses arrive (phone lookups, city/area
// selection, order filters). begin() aborts the previous request; only the newest may commit its result.
export function createLatestRequest() {
  let current = null;
  let sequence = 0;
  return {
    begin() {
      current?.controller.abort();
      const controller = new AbortController();
      const id = ++sequence;
      current = { id, controller };
      return { signal: controller.signal, isLatest: () => current?.id === id };
    },
    // Input cleared, component unmounted or session replaced: nothing pending may commit.
    cancel() {
      current?.controller.abort();
      current = null;
    },
  };
}

// fetch rejects with AbortError; axios with CanceledError / ERR_CANCELED.
export const isAbortError = (error) => error?.name === 'AbortError' || error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED';
