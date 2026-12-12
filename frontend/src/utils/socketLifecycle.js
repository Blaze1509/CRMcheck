const AUTH_ERRORS = new Set(['Invalid token', 'Authentication required']);

// This connection belongs to one authenticated App instance, never to an individual page.
export function bindSocketLifecycle(socket, {
  onReconnect = () => {},
  onSessionEnded = () => {},
  onError = () => {},
  schedule = setTimeout,
  cancel = clearTimeout,
} = {}) {
  let disposed = false;
  let connectedBefore = false;
  let retryTimer;
  let retryAttempt = 0;

  const clearRetry = () => {
    if (retryTimer !== undefined) cancel(retryTimer);
    retryTimer = undefined;
  };
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    clearRetry();
    socket.removeAllListeners();
    socket.disconnect();
  };
  const endSession = (message) => {
    if (disposed) return;
    dispose();
    onSessionEnded(message);
  };

  socket.on('connect', () => {
    if (disposed) return;
    clearRetry();
    retryAttempt = 0;
    if (connectedBefore) {
      Promise.resolve().then(() => { if (!disposed) return onReconnect(); }).catch(onError);
    }
    connectedBefore = true;
  });
  socket.on('connect_error', (error) => {
    if (disposed) return;
    if (AUTH_ERRORS.has(error.message)) {
      endSession('Your session is no longer valid. Please sign in again.');
      return;
    }
    onError(error);
    // Socket.IO retries transport failures itself. Middleware rejection needs an explicit retry.
    if (!socket.active && retryTimer === undefined) {
      const delay = Math.min(30000, 1000 * 2 ** Math.min(retryAttempt++, 5));
      retryTimer = schedule(() => {
        retryTimer = undefined;
        if (!disposed) socket.connect();
      }, delay);
    }
  });
  socket.on('disconnect', (reason) => {
    if (reason === 'io server disconnect') {
      endSession('Your connection was closed. Please sign in again.');
    }
  });
  return dispose;
}
