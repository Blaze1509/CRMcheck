import { serverUrl } from './orgScope';

/** Calls a page opened from an emailed link. The token after "#" is the only credential; no CRM session is used. */
export async function callPlatform(path, body) {
  let response;
  try {
    response = await fetch(`${serverUrl}/platform/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${window.location.hash.slice(1)}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}
