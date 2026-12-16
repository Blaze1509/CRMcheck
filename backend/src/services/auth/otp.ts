import crypto from 'crypto';
import type { OtpState } from '../../types/dependencies.js';

/** One-time codes for the HOST secret-password reset and the special-admin recovery. Kept in memory only. */
export type OtpPurpose = 'host_secret_reset' | 'special_admin';

export const OTP_TTL_MS = 2 * 60 * 1000;
export const OTP_TTL_MINUTES = OTP_TTL_MS / 60_000;
/** A new code for the same address and purpose cannot be requested sooner than this (stops mail flooding). */
export const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
/** Wrong guesses allowed against one code before it is destroyed (a 6-digit code cannot be brute-forced). */
export const OTP_MAX_ATTEMPTS = 5;

export const normalizeEmail = (value: unknown) => String(value ?? '').trim().toLowerCase();

/** Constant-time string comparison (hashing first makes the lengths equal). */
export function safeEqual(expected: string, provided: unknown): boolean {
    if (typeof provided !== 'string') return false;
    const a = crypto.createHash('sha256').update(expected).digest();
    const b = crypto.createHash('sha256').update(provided).digest();
    return crypto.timingSafeEqual(a, b);
}

/** True when the code matches; a wrong code counts against the token and destroys it at the limit. */
export function checkOtpCode(cache: Map<string, OtpState>, token: string, state: OtpState, otp: unknown): { ok: true } | { ok: false; exhausted: boolean } {
    if (safeEqual(state.otp, typeof otp === 'string' ? otp.trim() : otp)) return { ok: true };
    state.attempts = (state.attempts ?? 0) + 1;
    const exhausted = state.attempts >= OTP_MAX_ATTEMPTS;
    if (exhausted) cache.delete(token);
    return { ok: false, exhausted };
}

/**
 * Stores a new code for (email, purpose), replacing any earlier one, so only the latest code is valid.
 * Refuses while the previous code is younger than the resend cool-down.
 */
export function issueOtp(cache: Map<string, OtpState>, email: string, purpose: OtpPurpose, otp: string, now = Date.now()):
    { token: string } | { retryAfterSeconds: number } {
    const key = normalizeEmail(email);
    for (const [token, state] of cache) {
        if (state.type !== purpose || normalizeEmail(state.email) !== key) continue;
        const age = now - (state.issuedAt ?? 0);
        if (state.expiresAt > now && age < OTP_RESEND_COOLDOWN_MS) {
            return { retryAfterSeconds: Math.ceil((OTP_RESEND_COOLDOWN_MS - age) / 1000) };
        }
        cache.delete(token);
    }
    const token = crypto.randomBytes(32).toString('hex');
    cache.set(token, { email, otp, expiresAt: now + OTP_TTL_MS, issuedAt: now, used: false, attempts: 0, type: purpose });
    return { token };
}

/** Looks up a live code of the given purpose; expired codes are removed. */
export function readOtp(cache: Map<string, OtpState>, token: unknown, purpose: OtpPurpose, now = Date.now()):
    { state: OtpState } | { error: string } {
    const state = typeof token === 'string' ? cache.get(token) : undefined;
    if (!state || state.type !== purpose) return { error: 'Invalid or expired OTP token' };
    if (state.expiresAt < now) {
        cache.delete(token as string);
        return { error: 'OTP has expired' };
    }
    if (state.used) return { error: 'OTP already used' };
    return { state };
}

/** A configured secret value: present and not the placeholder left in example files. */
export function configuredSecret(value: string | undefined): string | null {
    const trimmed = value?.trim();
    return trimmed && trimmed !== 'REMOVED' ? trimmed : null;
}
