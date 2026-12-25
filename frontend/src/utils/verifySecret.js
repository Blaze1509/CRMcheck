import apiClient from '../api/apiClient';

/**
 * Checks the signed-in user's secret password before an export. Resolves to { ok, error }: a refusal carries the
 * server's own reason (wrong password, attempts left, lockout time). Network and server failures throw.
 */
export async function verifySecret(secretPassword) {
  try {
    const { data } = await apiClient.post('/auth/verify-secret', { secretPassword });
    return data.success && data.hasAccess ? { ok: true } : { ok: false, error: data.error || 'Invalid secret password' };
  } catch (error) {
    const status = error.response?.status;
    if (status >= 400 && status < 500) return { ok: false, error: error.response.data?.error || 'Invalid secret password' };
    throw error;
  }
}
