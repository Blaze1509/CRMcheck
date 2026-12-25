/** The server's own reason for refusing a request (4xx). Server faults (5xx) may carry technical text, so they use the fallback. */
export function serverReason(error, fallback) {
  const status = error?.response?.status;
  const reason = error?.response?.data?.error;
  return status >= 400 && status < 500 && typeof reason === 'string' && reason ? reason : fallback;
}
