// A server/network outage does not prove that a signed session is invalid.
export function shouldClearSession(error) {
  return error?.response?.status === 401 || error?.response?.status === 403;
}
export const SESSION_UNAVAILABLE_MESSAGE = 'We could not verify your session because the server or database is temporarily unavailable. Your session has been kept. Please retry.';
