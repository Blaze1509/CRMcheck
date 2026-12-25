import bcrypt from 'bcryptjs';
import type { Request, Response } from "express";
import { isTransientDatabaseConnectionError } from '../config/databaseConnection.js';
import { checkRateLimit, recordFailedAttempt, resetRateLimit } from "../services/auth/rateLimit.js";
import { checkOtpCode, configuredSecret, issueOtp, normalizeEmail, readOtp, safeEqual } from '../services/auth/otp.js';
import { PUBLIC_DEFAULT_SECRET } from '../middleware/accessPolicy.js';
import { credentialStamp } from '../services/auth/sessions.js';
import type { ControllerDependencies } from '../types/dependencies.js';



/** HTTP adapters extracted without changing the audited validation, response or workflow order. */
export function createAuthController(dependencies: Pick<ControllerDependencies, 'prisma' | 'withRetry' | 'JWT_SECRET' | 'otpCache' | 'generateOTP' | 'signToken' | 'sendOTPEmail'>) {
    const { prisma, withRetry, JWT_SECRET, otpCache, generateOTP, signToken, sendOTPEmail } = dependencies;
    return {
        /** API-003: GET /auth/rate-limit-status; original index.ts:513. */
        getAuthRateLimitStatus: async (req: Request, res: Response) => {
            const action = (req.query.action as string) || 'login';
            const identifier = (req.query.identifier as string) || 'device';

            try {
                const check = await checkRateLimit(prisma, action, identifier, req);
                res.json(check);
            } catch (err) {
                res.json({ isLocked: false, remainingAttempts: 5 });
            }
        },

        /** API-004: POST /auth/login; original index.ts:526. */
        postAuthLogin: async (req: Request, res: Response) => {
            const { username, password } = req.body as { username: string; password: string };
            if (!username || !password) {
                return res.status(400).json({ error: 'Username and password are required' });
            }

            // Check progressive rate limit (username + device)
            const limitCheck = await checkRateLimit(prisma, 'login', username, req);
            if (limitCheck.isLocked) {
                return res.status(429).json({
                    error: limitCheck.message,
                    isLocked: true,
                    retryAfterSeconds: limitCheck.retryAfterSeconds,
                    lockedUntil: limitCheck.lockedUntil
                });
            }

            try {
                const user = await withRetry(() => prisma.user.findUnique({ where: { username } }));
                if (!user) {
                    const failResult = await recordFailedAttempt(prisma, 'login', username, req);
                    const status = failResult.isLocked ? 429 : 401;
                    return res.status(status).json({
                        error: failResult.message,
                        remainingAttempts: failResult.remainingAttempts,
                        isLocked: failResult.isLocked,
                        retryAfterSeconds: failResult.retryAfterSeconds,
                        lockedUntil: failResult.lockedUntil
                    });
                }

                let ok = false;
                try {
                    ok = /^\$2[aby]\$\d{2}\$/.test(user.password) && await bcrypt.compare(password, user.password);
                } catch (e) {
                    console.error('Password comparison error:', e);
                    ok = false;
                }

                if (!ok) {
                    const failResult = await recordFailedAttempt(prisma, 'login', username, req);
                    const status = failResult.isLocked ? 429 : 401;
                    return res.status(status).json({
                        error: failResult.message,
                        remainingAttempts: failResult.remainingAttempts,
                        isLocked: failResult.isLocked,
                        retryAfterSeconds: failResult.retryAfterSeconds,
                        lockedUntil: failResult.lockedUntil
                    });
                }

                // On successful credentials, reset attempts back to fresh state
                await resetRateLimit(prisma, 'login', username, req);

                const tokenPayload: any = { id: user.id, username: user.username, role: user.role, credentialStamp: credentialStamp(user.password, JWT_SECRET) };
                if (user.role === 'COMPANY_BASED_ACCESS' && user.brandName) {
                    tokenPayload.brandName = user.brandName;
                }
                const token = signToken(tokenPayload);

                res.json({
                    token,
                    user: {
                        id: user.id,
                        username: user.username,
                        email: user.email,
                        phone: user.phone,
                        role: user.role,
                        brandName: user.brandName || null,
                        createdAt: user.createdAt
                    }
                });
            } catch (err: any) {
                console.error('Login error:', err);
                if (isTransientDatabaseConnectionError(err)) {
                    res.setHeader('Retry-After', '3');
                    return res.status(503).json({ error: 'Database connection is temporarily unavailable. Please try again.', retryable: true });
                }
                res.status(500).json({ error: 'Login failed' });
            }
        },

        /** API-005: GET /auth/me; original index.ts:608. */
        getAuthMe: (req: Request, res: Response) => {
            // authMiddleware has already validated the live account and fetched this public profile.
            if (!req.accountProfile) return res.status(404).json({ error: 'User not found' });
            res.json(req.accountProfile);
        },

        /** API-006: POST /auth/verify-secret; original index.ts:614. */
        postAuthVerifySecret: async (req: Request, res: Response) => {
            const { secretPassword } = req.body as { secretPassword: string };
            const user = req.user;

            if (!secretPassword) {
                return res.status(400).json({ error: 'Secret password is required' });
            }

            if (!user?.id) {
                return res.status(401).json({ error: 'User not authenticated' });
            }

            const identifier = user.username || `user_${user.id}`;
            const limitCheck = await checkRateLimit(prisma, 'verify-secret', identifier, req);
            if (limitCheck.isLocked) {
                return res.status(429).json({
                    error: limitCheck.message,
                    isLocked: true,
                    retryAfterSeconds: limitCheck.retryAfterSeconds,
                    lockedUntil: limitCheck.lockedUntil
                });
            }

            try {
                const dbUser = await prisma.user.findUnique({
                    where: { id: user.id },
                    select: { secretPassword: true, role: true }
                });

                if (!dbUser) {
                    return res.status(404).json({ error: 'User not found' });
                }

                const isValidSecret = secretPassword !== PUBLIC_DEFAULT_SECRET && await bcrypt.compare(secretPassword, dbUser.secretPassword);
                if (!isValidSecret) {
                    const failResult = await recordFailedAttempt(prisma, 'verify-secret', identifier, req);
                    const status = failResult.isLocked ? 429 : 401;
                    return res.status(status).json({
                        error: failResult.message,
                        remainingAttempts: failResult.remainingAttempts,
                        isLocked: failResult.isLocked,
                        retryAfterSeconds: failResult.retryAfterSeconds,
                        lockedUntil: failResult.lockedUntil
                    });
                }

                // On successful secret verification, reset attempts back to fresh state
                await resetRateLimit(prisma, 'verify-secret', identifier, req);

                res.json({ success: true, hasAccess: dbUser.role === 'HOST' });
            } catch (err: any) {
                console.error('Verify secret error:', err);
                res.status(500).json({ error: 'Failed to verify secret password' });
            }
        },

        /** API-007: POST /auth/special-admin-login; original index.ts:671. */
        postAuthSpecialAdminLogin: async (req: Request, res: Response) => {
            const { username, password } = req.body as { username: string; password: string };

            if (!username || !password) {
                return res.status(400).json({ error: 'Username and password are required' });
            }

            const limitCheck = await checkRateLimit(prisma, 'special-admin-login', username, req);
            if (limitCheck.isLocked) {
                return res.status(429).json({
                    error: limitCheck.message,
                    isLocked: true,
                    retryAfterSeconds: limitCheck.retryAfterSeconds,
                    lockedUntil: limitCheck.lockedUntil
                });
            }

            const adminUsername = process.env.SPECIAL_ADMIN_USERNAME;
            const adminPassword = process.env.SPECIAL_ADMIN_PASSWORD;
            if (!adminUsername || !adminPassword || adminPassword === 'REMOVED') {
                return res.status(503).json({ error: 'Special administrator access is not configured' });
            }

            if (safeEqual(adminUsername, username) && safeEqual(adminPassword, password)) {
                await resetRateLimit(prisma, 'special-admin-login', username, req);

                const token = signToken({
                    id: -1,
                    username: adminUsername,
                    role: 'SPECIAL_ADMIN',
                    credentialStamp: credentialStamp(adminPassword, JWT_SECRET)
                });

                res.json({
                    success: true,
                    token,
                    user: {
                        id: -1,
                        username: adminUsername,
                        role: 'SPECIAL_ADMIN'
                    }
                });
            } else {
                const failResult = await recordFailedAttempt(prisma, 'special-admin-login', username, req);
                const status = failResult.isLocked ? 429 : 401;
                res.status(status).json({
                    error: failResult.message,
                    remainingAttempts: failResult.remainingAttempts,
                    isLocked: failResult.isLocked,
                    retryAfterSeconds: failResult.retryAfterSeconds,
                    lockedUntil: failResult.lockedUntil
                });
            }
        },

        /** API-008: POST /auth/special-admin-verify-secret; original index.ts:726. */
        postAuthSpecialAdminVerifySecret: async (req: Request, res: Response) => {
            const { secret } = req.body as { secret: string };

            if (!secret) {
                return res.status(400).json({ error: 'Secret is required' });
            }

            const adminSecret = configuredSecret(process.env.SPECIAL_ADMIN_SECRET);
            if (!adminSecret) {
                return res.status(503).json({ error: 'Special administrator recovery is not configured' });
            }

            const identifier = 'special_admin_secret';
            const limitCheck = await checkRateLimit(prisma, 'special-admin-secret', identifier, req);
            if (limitCheck.isLocked) {
                return res.status(429).json({
                    error: limitCheck.message,
                    isLocked: true,
                    retryAfterSeconds: limitCheck.retryAfterSeconds,
                    lockedUntil: limitCheck.lockedUntil
                });
            }

            if (safeEqual(adminSecret, secret)) {
                await resetRateLimit(prisma, 'special-admin-secret', identifier, req);
                res.json({ success: true });
            } else {
                const failResult = await recordFailedAttempt(prisma, 'special-admin-secret', identifier, req);
                const status = failResult.isLocked ? 429 : 401;
                res.status(status).json({
                    error: failResult.message,
                    remainingAttempts: failResult.remainingAttempts,
                    isLocked: failResult.isLocked,
                    retryAfterSeconds: failResult.retryAfterSeconds,
                    lockedUntil: failResult.lockedUntil
                });
            }
        },

        /** API-009: POST /auth/special-admin-request-otp; original index.ts:762. */
        postAuthSpecialAdminRequestOtp: async (req: Request, res: Response) => {
            const { email, secret } = req.body as { email: string; secret: string };

            if (!email || !secret) {
                return res.status(400).json({ error: 'Email and secret are required' });
            }

            const adminSecret = configuredSecret(process.env.SPECIAL_ADMIN_SECRET);
            const adminEmail = process.env.SPECIAL_ADMIN_EMAIL?.trim();
            if (!adminSecret || !adminEmail) {
                return res.status(503).json({ error: 'Special administrator recovery is not configured' });
            }

            // The secret is guessable through this endpoint too, so it shares the verify-secret lockout.
            const identifier = 'special_admin_secret';
            const limitCheck = await checkRateLimit(prisma, 'special-admin-secret', identifier, req);
            if (limitCheck.isLocked) {
                return res.status(429).json({
                    error: limitCheck.message,
                    isLocked: true,
                    retryAfterSeconds: limitCheck.retryAfterSeconds,
                    lockedUntil: limitCheck.lockedUntil
                });
            }

            if (!safeEqual(adminSecret, secret)) {
                const failResult = await recordFailedAttempt(prisma, 'special-admin-secret', identifier, req);
                return res.status(failResult.isLocked ? 429 : 401).json({
                    error: 'Invalid secret',
                    remainingAttempts: failResult.remainingAttempts,
                    isLocked: failResult.isLocked,
                    retryAfterSeconds: failResult.retryAfterSeconds,
                    lockedUntil: failResult.lockedUntil
                });
            }
            await resetRateLimit(prisma, 'special-admin-secret', identifier, req);

            if (normalizeEmail(email) !== normalizeEmail(adminEmail)) {
                return res.status(400).json({ error: 'Email does not match admin email' });
            }

            const issued = issueOtp(otpCache, adminEmail, 'special_admin', generateOTP());
            if ('retryAfterSeconds' in issued) {
                res.setHeader('Retry-After', String(issued.retryAfterSeconds));
                return res.status(429).json({ error: `Please wait ${issued.retryAfterSeconds} seconds before requesting a new OTP`, retryAfterSeconds: issued.retryAfterSeconds });
            }

            const sent = await sendOTPEmail(adminEmail, otpCache.get(issued.token)!.otp, 'special_admin');
            if (!sent) {
                otpCache.delete(issued.token);
                return res.status(502).json({ error: 'Could not send the OTP email. Please try again in a few minutes.' });
            }
            res.json({ success: true, token: issued.token, message: 'OTP sent to your email' });
        },

        /** API-010: POST /auth/special-admin-verify-otp; original index.ts:821. */
        postAuthSpecialAdminVerifyOtp: async (req: Request, res: Response) => {
            const { email, otp, token } = req.body as { email: string; otp: string; token: string };

            if (!email || !otp || !token) {
                return res.status(400).json({ error: 'Email, OTP, and token are required' });
            }

            const identifier = email;
            const limitCheck = await checkRateLimit(prisma, 'special-admin-otp', identifier, req);
            if (limitCheck.isLocked) {
                return res.status(429).json({
                    error: limitCheck.message,
                    isLocked: true,
                    retryAfterSeconds: limitCheck.retryAfterSeconds,
                    lockedUntil: limitCheck.lockedUntil
                });
            }

            const found = readOtp(otpCache, token, 'special_admin');
            if ('error' in found) {
                return res.status(400).json({ error: found.error });
            }
            const otpData = found.state;

            const check = normalizeEmail(otpData.email) === normalizeEmail(email)
                ? checkOtpCode(otpCache, token, otpData, otp)
                : { ok: false as const, exhausted: false };
            if (!check.ok) {
                const failResult = await recordFailedAttempt(prisma, 'special-admin-otp', identifier, req);
                const status = failResult.isLocked ? 429 : 400;
                return res.status(status).json({
                    error: check.exhausted ? 'Too many incorrect attempts. Please request a new OTP.' : (failResult.message || 'Invalid OTP'),
                    remainingAttempts: failResult.remainingAttempts,
                    isLocked: failResult.isLocked,
                    retryAfterSeconds: failResult.retryAfterSeconds,
                    lockedUntil: failResult.lockedUntil
                });
            }

            await resetRateLimit(prisma, 'special-admin-otp', identifier, req);
            otpData.verified = true;

            res.json({ success: true, message: 'OTP verified successfully' });
        },

        /** API-011: POST /auth/special-admin-update-credentials; original index.ts:873. */
        postAuthSpecialAdminUpdateCredentials: async (req: Request, res: Response) => {
            const { email, otp, token, newUsername, newPassword } = req.body as {
                email: string;
                otp: string;
                token: string;
                newUsername?: string;
                newPassword?: string;
            };

            if (!email || !otp || !token) {
                return res.status(400).json({ error: 'Email, OTP, and token are required' });
            }

            if (!newUsername && !newPassword) {
                return res.status(400).json({ error: 'At least one of username or password must be provided' });
            }

            const found = readOtp(otpCache, token, 'special_admin');
            if ('error' in found) {
                return res.status(400).json({ error: found.error });
            }
            const otpData = found.state;

            if (!otpData.verified) {
                return res.status(400).json({ error: 'OTP not verified' });
            }

            if (normalizeEmail(otpData.email) !== normalizeEmail(email) || !checkOtpCode(otpCache, token, otpData, otp).ok) {
                return res.status(400).json({ error: 'Invalid OTP' });
            }

            // In a real scenario, you would update the .env file or database
            // For now, we'll just mark as successful
            otpCache.delete(token);

            res.json({
                success: true,
                message: 'Credentials updated successfully. Please contact system administrator to update environment variables.',
                newUsername: newUsername || process.env.SPECIAL_ADMIN_USERNAME,
                newPassword: newPassword ? '********' : undefined
            });
        },

        /** API-012: POST /auth/forgot-password; original index.ts:926. */
        postAuthForgotPassword: async (req: Request, res: Response) => {
            const { email } = req.body as { email: string };
            const user = req.user;

            if (!email) {
                return res.status(400).json({ error: 'Email is required' });
            }

            if (!user?.id) {
                return res.status(401).json({ error: 'User not authenticated' });
            }

            try {
                // Check if user exists and email matches logged-in user
                const dbUser = await prisma.user.findUnique({
                    where: { id: user.id },
                    select: { email: true, role: true, username: true }
                });

                if (!dbUser) {
                    return res.status(404).json({ error: 'User not found' });
                }

                // The registered address is never echoed back (a stolen session must not reveal it).
                if (normalizeEmail(dbUser.email) !== normalizeEmail(email)) {
                    return res.status(400).json({ error: 'Email does not match your account' });
                }

                if (dbUser.role !== 'HOST') {
                    return res.status(403).json({ error: 'Only HOST users can reset secret password' });
                }

                const issued = issueOtp(otpCache, dbUser.email, 'host_secret_reset', generateOTP());
                if ('retryAfterSeconds' in issued) {
                    res.setHeader('Retry-After', String(issued.retryAfterSeconds));
                    return res.status(429).json({ error: `Please wait ${issued.retryAfterSeconds} seconds before requesting a new OTP`, retryAfterSeconds: issued.retryAfterSeconds });
                }

                // The code is only ever delivered by email: never logged and never returned in the response.
                const sent = await sendOTPEmail(dbUser.email, otpCache.get(issued.token)!.otp, 'host_secret_reset');
                if (!sent) {
                    otpCache.delete(issued.token);
                    return res.status(502).json({ error: 'Could not send the OTP email. Please try again in a few minutes.' });
                }

                res.json({ success: true, token: issued.token, message: 'OTP sent to your email address' });
            } catch (err: any) {
                console.error('Forgot password error:', err);
                res.status(500).json({ error: 'Failed to process forgot password request' });
            }
        },

        /** API-013: POST /auth/verify-otp; original index.ts:1007. */
        postAuthVerifyOtp: async (req: Request, res: Response) => {
            const { email, otp, token } = req.body as { email: string; otp: string; token: string };
            const user = req.user;

            if (!email || !otp || !token) {
                return res.status(400).json({ error: 'Email, OTP, and token are required' });
            }

            if (!user) {
                return res.status(401).json({ error: 'User not authenticated' });
            }

            try {
                // Verify user email matches
                const dbUser = await prisma.user.findUnique({
                    where: { id: user.id },
                    select: { email: true }
                });

                if (!dbUser || normalizeEmail(dbUser.email) !== normalizeEmail(email)) {
                    return res.status(400).json({ error: 'Invalid email' });
                }

                const found = readOtp(otpCache, token, 'host_secret_reset');
                if ('error' in found) {
                    return res.status(400).json({ error: found.error });
                }
                const otpData = found.state;

                if (normalizeEmail(otpData.email) !== normalizeEmail(email)) {
                    return res.status(400).json({ error: 'Invalid OTP code' });
                }
                const check = checkOtpCode(otpCache, token, otpData, otp);
                if (!check.ok) {
                    return res.status(400).json({ error: check.exhausted ? 'Too many incorrect attempts. Please request a new OTP.' : 'Invalid OTP code' });
                }

                // Mark OTP as verified (not used yet) after successful verification
                otpData.verified = true;

                res.json({ success: true, message: 'OTP verified successfully' });
            } catch (err: any) {
                console.error('OTP verification error:', err);
                res.status(500).json({ error: 'Failed to verify OTP' });
            }
        },

        /** API-014: POST /auth/reset-password; original index.ts:1071. */
        postAuthResetPassword: async (req: Request, res: Response) => {
            const { email, otp, token, newPassword } = req.body as {
                email: string;
                otp: string;
                token: string;
                newPassword: string;
            };
            const user = req.user;

            if (!email || !otp || !token || !newPassword) {
                return res.status(400).json({ error: 'All fields are required' });
            }

            if (typeof newPassword !== 'string' || newPassword.length < 8) {
                return res.status(400).json({ error: 'Secret password must be at least 8 characters long' });
            }

            if (!user) {
                return res.status(401).json({ error: 'User not authenticated' });
            }

            try {
                // Verify user email matches
                const dbUser = await prisma.user.findUnique({
                    where: { id: user.id },
                    select: { email: true, role: true }
                });

                if (!dbUser || normalizeEmail(dbUser.email) !== normalizeEmail(email)) {
                    return res.status(400).json({ error: 'Invalid email' });
                }

                if (dbUser.role !== 'HOST') {
                    return res.status(403).json({ error: 'Only HOST users can reset secret password' });
                }

                const found = readOtp(otpCache, token, 'host_secret_reset');
                if ('error' in found) {
                    return res.status(400).json({ error: found.error });
                }
                const otpData = found.state;

                if (!otpData.verified) {
                    return res.status(400).json({ error: 'OTP not verified. Please verify OTP first.' });
                }

                if (normalizeEmail(otpData.email) !== normalizeEmail(email) || !checkOtpCode(otpCache, token, otpData, otp).ok) {
                    return res.status(400).json({ error: 'Invalid OTP' });
                }

                // Single use: consumed before the write so a concurrent request cannot reuse it.
                otpCache.delete(token);

                // Update user secret password
                await prisma.user.update({
                    where: { id: user.id },
                    data: { secretPassword: await bcrypt.hash(newPassword, 10) }
                });

                res.json({ success: true, message: 'Secret password reset successfully' });
            } catch (err: any) {
                console.error('Reset secret password error:', err);
                res.status(500).json({ error: 'Failed to reset secret password' });
            }
        },
    };
}
