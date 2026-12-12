import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import type { Request, Response } from "express";
import { isTransientDatabaseConnectionError } from '../config/databaseConnection.js';
import { checkRateLimit, recordFailedAttempt, resetRateLimit } from "../services/auth/rateLimit.js";
import { credentialStamp } from '../services/auth/sessions.js';
import type { ControllerDependencies } from '../types/dependencies.js';



/** HTTP adapters extracted without changing the audited validation, response or workflow order. */
export function createAuthController(dependencies: Pick<ControllerDependencies, 'prisma' | 'withRetry' | 'JWT_SECRET' | 'otpCache' | 'emailTransporter' | 'generateOTP' | 'signToken' | 'sendOTPEmail'>) {
    const { prisma, withRetry, JWT_SECRET, otpCache, emailTransporter, generateOTP, signToken, sendOTPEmail } = dependencies;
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

                const isValidSecret = await bcrypt.compare(secretPassword, dbUser.secretPassword);
                if (!isValidSecret && dbUser.secretPassword !== secretPassword) {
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

            if (username === adminUsername && password === adminPassword) {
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

            const adminSecret = process.env.SPECIAL_ADMIN_SECRET || 'REMOVED';

            if (secret === adminSecret) {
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

            const adminSecret = process.env.SPECIAL_ADMIN_SECRET || 'REMOVED';
            const adminEmail = process.env.SPECIAL_ADMIN_EMAIL || 'REMOVED';

            if (secret !== adminSecret) {
                return res.status(401).json({ error: 'Invalid secret' });
            }

            if (email !== adminEmail) {
                return res.status(400).json({ error: 'Email does not match admin email' });
            }

            try {
                const otp = generateOTP();
                const token = crypto.randomBytes(32).toString('hex');
                const expiresAt = Date.now() + 2 * 60 * 1000; // 2 minutes

                otpCache.set(token, {
                    email,
                    otp,
                    expiresAt,
                    used: false,
                    type: 'special_admin'
                });

                const mailOptions = {
                    from: process.env.EMAIL_USER || 'your-email@gmail.com',
                    to: email,
                    subject: 'CallFlow - Special Admin Recovery OTP',
                    html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                    <h2 style="color: #2563eb;">CallFlow Special Admin Recovery</h2>
                    <p>You have requested to recover your special admin credentials. Please use the following OTP to proceed:</p>
                    <div style="background-color: #f3f4f6; padding: 20px; text-align: center; margin: 20px 0;">
                        <h1 style="color: #1f2937; font-size: 32px; margin: 0; letter-spacing: 5px;">${otp}</h1>
                    </div>
                    <p>This OTP will expire in 2 minutes.</p>
                    <p>If you didn't request this, please ignore this email.</p>
                    <hr style="margin: 30px 0;">
                    <p style="color: #6b7280; font-size: 12px;">CallFlow Call Management System</p>
                </div>
            `
                };

                await emailTransporter.sendMail(mailOptions);

                res.json({ success: true, token, message: 'OTP sent to your email' });
            } catch (error) {
                console.error('Failed to send OTP:', error);
                res.status(500).json({ error: 'Failed to send OTP' });
            }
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

            const otpData = otpCache.get(token);

            if (!otpData || otpData.type !== 'special_admin') {
                return res.status(400).json({ error: 'Invalid or expired OTP token' });
            }

            if (otpData.expiresAt < Date.now()) {
                otpCache.delete(token);
                return res.status(400).json({ error: 'OTP has expired' });
            }

            if (otpData.used) {
                return res.status(400).json({ error: 'OTP already used' });
            }

            if (otpData.email !== email || otpData.otp !== otp) {
                const failResult = await recordFailedAttempt(prisma, 'special-admin-otp', identifier, req);
                const status = failResult.isLocked ? 429 : 400;
                return res.status(status).json({
                    error: failResult.message || 'Invalid OTP',
                    remainingAttempts: failResult.remainingAttempts,
                    isLocked: failResult.isLocked,
                    retryAfterSeconds: failResult.retryAfterSeconds,
                    lockedUntil: failResult.lockedUntil
                });
            }

            await resetRateLimit(prisma, 'special-admin-otp', identifier, req);
            otpData.verified = true;
            otpCache.set(token, otpData);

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

            const otpData = otpCache.get(token);

            if (!otpData || otpData.type !== 'special_admin') {
                return res.status(400).json({ error: 'Invalid or expired OTP token' });
            }

            if (otpData.expiresAt < Date.now()) {
                otpCache.delete(token);
                return res.status(400).json({ error: 'OTP has expired' });
            }

            if (otpData.used) {
                return res.status(400).json({ error: 'OTP already used' });
            }

            if (!otpData.verified) {
                return res.status(400).json({ error: 'OTP not verified' });
            }

            if (otpData.email !== email || otpData.otp !== otp) {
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

                console.log('User email in DB:', dbUser.email);
                console.log('Email entered:', email);
                console.log('User role:', dbUser.role);

                if (dbUser.email !== email) {
                    return res.status(400).json({ error: `Email does not match your account. Your registered email is: ${dbUser.email}` });
                }

                if (dbUser.role !== 'HOST') {
                    return res.status(403).json({ error: 'Only HOST users can reset secret password' });
                }

                // Generate OTP and token
                const otp = generateOTP();
                const token = crypto.randomBytes(32).toString('hex');
                const expiresAt = Date.now() + 2 * 60 * 1000; // 2 minutes

                // Store in memory cache
                otpCache.set(token, {
                    email,
                    otp,
                    expiresAt,
                    used: false
                });

                console.log('Generated OTP:', otp);

                // Try to send OTP email with timeout handling
                try {
                    const emailSent = await Promise.race([
                        sendOTPEmail(email, otp),
                        new Promise<boolean>((_, reject) =>
                            setTimeout(() => reject(new Error('Email timeout')), 20000)
                        )
                    ]);

                    if (!emailSent) {
                        throw new Error('Email sending failed');
                    }

                    res.json({ success: true, token, message: 'OTP sent to your email address' });
                } catch (emailError) {
                    console.error('Email sending failed:', emailError);
                    // Don't fail the request, return success with fallback message
                    res.json({
                        success: true,
                        token,
                        message: `OTP generated: ${otp}. Email delivery failed, please use this OTP directly.`,
                        fallback: true,
                        otp: otp // Temporary fallback - remove in production
                    });
                }
            } catch (err: any) {
                console.error('Forgot password error:', err);
                res.status(500).json({ error: 'Failed to process forgot password request' });
            }
        },

        /** API-013: POST /auth/verify-otp; original index.ts:1007. */
        postAuthVerifyOtp: async (req: Request, res: Response) => {
            const { email, otp, token } = req.body as { email: string; otp: string; token: string };
            const user = req.user;

            console.log('OTP Verification - Received:', { email, otp, token: token?.substring(0, 10) + '...' });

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

                console.log('User DB email:', dbUser?.email, 'Provided email:', email);

                if (!dbUser || dbUser.email !== email) {
                    return res.status(400).json({ error: 'Invalid email' });
                }

                // Check cache for OTP
                const otpData = otpCache.get(token);

                console.log('OTP Data found:', !!otpData);
                if (otpData) {
                    console.log('Stored OTP:', otpData.otp, 'Provided OTP:', otp);
                    console.log('Expires at:', new Date(otpData.expiresAt), 'Current time:', new Date());
                }

                if (!otpData) {
                    return res.status(400).json({ error: 'Invalid or expired OTP token' });
                }

                if (otpData.expiresAt < Date.now()) {
                    otpCache.delete(token);
                    return res.status(400).json({ error: 'OTP has expired' });
                }

                if (otpData.used) {
                    return res.status(400).json({ error: 'OTP already used' });
                }

                if (otpData.email !== email || otpData.otp !== otp) {
                    return res.status(400).json({ error: 'Invalid OTP code' });
                }

                // Mark OTP as verified (not used yet) after successful verification
                otpData.verified = true;
                otpCache.set(token, otpData);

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

            if (newPassword.length < 6) {
                return res.status(400).json({ error: 'Secret password must be at least 6 characters long' });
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

                if (!dbUser || dbUser.email !== email) {
                    return res.status(400).json({ error: 'Invalid email' });
                }

                if (dbUser.role !== 'HOST') {
                    return res.status(403).json({ error: 'Only HOST users can reset secret password' });
                }

                // Verify OTP from cache
                const otpData = otpCache.get(token);

                if (!otpData) {
                    return res.status(400).json({ error: 'Invalid or expired OTP token' });
                }

                if (otpData.expiresAt < Date.now()) {
                    otpCache.delete(token);
                    return res.status(400).json({ error: 'OTP has expired' });
                }

                if (otpData.used) {
                    return res.status(400).json({ error: 'OTP already used' });
                }

                if (!otpData.verified) {
                    return res.status(400).json({ error: 'OTP not verified. Please verify OTP first.' });
                }

                if (otpData.email !== email || otpData.otp !== otp) {
                    return res.status(400).json({ error: 'Invalid OTP' });
                }

                // Update user secret password
                await prisma.user.update({
                    where: { id: user.id },
                    data: { secretPassword: await bcrypt.hash(newPassword, 10) }
                });

                // Mark OTP as used and delete from cache
                otpCache.delete(token);

                res.json({ success: true, message: 'Secret password reset successfully' });
            } catch (err: any) {
                res.status(500).json({ error: 'Failed to reset secret password' });
            }
        },
    };
}
