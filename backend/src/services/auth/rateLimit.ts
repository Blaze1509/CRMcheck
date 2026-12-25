import type { Prisma, PrismaClient } from "@prisma/client";
import crypto from "crypto";
import type { Request } from "express";
import { serializable } from "../../repositories/transaction.js";
import { clientAddress } from "./clientAddress.js";

const ONE_HOUR_MS = 60 * 60 * 1000;
const MAX_ATTEMPTS_BEFORE_LOCKOUT = 5;

/**
 * Calculates lockout duration in seconds based on consecutive failed attempts.
 * 5 fails  -> 1 min (60s)
 * 6 fails  -> 2 min (120s)
 * 7 fails  -> 5 min (300s)
 * 8 fails  -> 10 min (600s)
 * 9 fails  -> 15 min (900s)
 * 10 fails -> 30 min (1800s)
 * 11 fails -> 60 min / 1hr (3600s)
 * 12 fails -> 90 min / 1.5hr (5400s)
 * 13 fails -> 120 min / 2hr (7200s)
 * 14+ fails -> +60 min (3600s) per additional fail (3hr, 4hr, etc.)
 */
export function getLockoutDurationSeconds(failedAttempts: number): number {
    if (failedAttempts < MAX_ATTEMPTS_BEFORE_LOCKOUT) {
        return 0;
    }

    const ladder: { [attempts: number]: number } = {
        5: 60, // 1 min
        6: 120, // 2 min
        7: 300, // 5 min
        8: 600, // 10 min
        9: 900, // 15 min
        10: 1800, // 30 min
        11: 3600, // 60 min (1 hr)
        12: 5400, // 90 min (1.5 hr)
        13: 7200, // 120 min (2 hr)
    };

    if (ladder[failedAttempts] !== undefined) {
        return ladder[failedAttempts];
    }

    // 14th and beyond: 2 hours + 1 hour per attempt over 13
    const extraHours = failedAttempts - 13;
    return 7200 + extraHours * 3600;
}

const shortHash = (value: string) => crypto.createHash("sha256").update(value).digest("hex").substring(0, 32);

/**
 * Extracts a device hash from the incoming request.
 * Uses x-device-id header if available, otherwise hashes user-agent + IP.
 */
export function getDeviceFingerprint(req: Request): string {
    const customDeviceId = req.headers["x-device-id"] as string | undefined;
    if (customDeviceId && customDeviceId.trim().length > 0) {
        const id = customDeviceId.trim();
        // The value is stored as a database key: anything unusual or very long is shortened to a hash.
        return /^[\w.-]{1,64}$/.test(id) ? id : shortHash(id);
    }

    const ip = clientAddress(req);
    const userAgent = (req.headers["user-agent"] as string) || "unknown-ua";

    return shortHash(`${ip}:${userAgent}`);
}

/**
 * Builds a standardized key purely by action + device fingerprint (Strictly Device-Wise).
 * Any username / email / hostname on the same device contributes to the same attempt counter.
 */
export function buildRateLimitKey(action: string, _identifier: string, req: Request): string {
    const device = getDeviceFingerprint(req);
    return `${action}:${device}`;
}

/** An account lock never lasts longer, so guessing at someone's account cannot keep its owner out for hours. */
const MAX_ACCOUNT_LOCK_SECONDS = 15 * 60;

/**
 * The counters one attempt belongs to. The device counter (5 tries) is what people see, but the browser chooses its
 * device id, so a script can change it on every request. The account and network counters cannot be dodged that way;
 * they allow more tries because several people may share an account or an office connection.
 */
function limitCounters(action: string, identifier: string, req: Request) {
    return [
        { key: buildRateLimitKey(action, identifier, req), extraAttempts: 0, maxLockSeconds: Infinity },
        { key: `${action}:account:${shortHash(String(identifier).trim().toLowerCase())}`, extraAttempts: 15, maxLockSeconds: MAX_ACCOUNT_LOCK_SECONDS },
        { key: `${action}:network:${shortHash(clientAddress(req))}`, extraAttempts: 45, maxLockSeconds: Infinity },
    ];
}

/**
 * Formats remaining seconds into a human-readable string (e.g. "1 minute 30 seconds" or "2 hours").
 */
export function formatTimeRemaining(seconds: number): string {
    if (seconds <= 0) return "a few seconds";

    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    const parts: string[] = [];
    if (hrs > 0) parts.push(`${hrs} hour${hrs > 1 ? "s" : ""}`);
    if (mins > 0) parts.push(`${mins} minute${mins > 1 ? "s" : ""}`);
    if (secs > 0 && hrs === 0) parts.push(`${secs} second${secs > 1 ? "s" : ""}`);

    return parts.join(" ") || "a few seconds";
}

export interface RateLimitCheckResult {
    isLocked: boolean;
    remainingAttempts: number;
    retryAfterSeconds?: number | undefined;
    lockedUntil?: Date | null | undefined;
    message?: string | undefined;
}

/**
 * Checks if a user+device is currently locked out or how many attempts remain.
 */
export async function checkRateLimit(
    prisma: PrismaClient,
    action: string,
    identifier: string,
    req: Request
): Promise<RateLimitCheckResult> {
    const counters = limitCounters(action, identifier, req);

    try {
        const [record, ...shared] = await Promise.all(counters.map(({ key }) => prisma.authAttempt.findUnique({ where: { key } })));
        const sharedLock = shared.reduce<Date | null>((latest, row) =>
            row?.lockedUntil && row.lockedUntil.getTime() > Date.now() && (!latest || row.lockedUntil > latest) ? row.lockedUntil : latest, null);
        if (sharedLock) {
            const retryAfterSeconds = Math.ceil((sharedLock.getTime() - Date.now()) / 1000);
            return {
                isLocked: true,
                remainingAttempts: 0,
                retryAfterSeconds,
                lockedUntil: sharedLock,
                message: `Too many failed attempts. Access is temporarily locked. Please try again in ${formatTimeRemaining(retryAfterSeconds)}.`
            };
        }

        if (!record) {
            return {
                isLocked: false,
                remainingAttempts: MAX_ATTEMPTS_BEFORE_LOCKOUT
            };
        }

        const now = Date.now();

        // Check active lockout
        if (record.lockedUntil && record.lockedUntil.getTime() > now) {
            const retryAfterSeconds = Math.ceil((record.lockedUntil.getTime() - now) / 1000);
            const timeStr = formatTimeRemaining(retryAfterSeconds);
            return {
                isLocked: true,
                remainingAttempts: 0,
                retryAfterSeconds,
                lockedUntil: record.lockedUntil,
                message: `Too many failed attempts. Access is temporarily locked. Please try again in ${timeStr}.`
            };
        }

        // Lockout is not currently active.
        // Determine if 1-hour reset window has passed:
        // If there was a previous lockout, 1 hour must pass AFTER the lockout expired.
        // If there was no lockout (1-4 failed attempts), 1 hour must pass AFTER the first failed attempt.
        const resetBaseTime = record.lockedUntil ? record.lockedUntil.getTime() : record.firstFailedAt.getTime();
        if (now - resetBaseTime > ONE_HOUR_MS) {
            // 1 full hour has passed without activity, reset completely
            // The next failed-attempt transaction resets an expired window atomically.

            return {
                isLocked: false,
                remainingAttempts: MAX_ATTEMPTS_BEFORE_LOCKOUT
            };
        }

        const remaining = Math.max(0, MAX_ATTEMPTS_BEFORE_LOCKOUT - record.failedAttempts);
        console.log(`[RateLimiter] [${action}] '${identifier}' allowed. ${remaining} attempts remaining.`);
        return {
            isLocked: false,
            remainingAttempts: remaining
        };
    } catch (error) {
        console.error("[RateLimiter] Rate limit check error:", error);
        // The special administrator is checked without the database, so an outage must not switch its limit off.
        if (action.startsWith("special-admin")) {
            return { isLocked: true, remainingAttempts: 0, retryAfterSeconds: 5, message: "Sign-in is temporarily unavailable. Please try again in a few seconds." };
        }
        return {
            isLocked: false,
            remainingAttempts: MAX_ATTEMPTS_BEFORE_LOCKOUT
        };
    }
}

/**
 * Records a failed attempt, increments failure count, and applies escalating lockout if threshold reached.
 */
export async function recordFailedAttempt(
    prisma: PrismaClient,
    action: string,
    identifier: string,
    req: Request
): Promise<RateLimitCheckResult> {
    try {
        const results = await serializable(prisma, async tx => {
            const recorded: Array<{ newFailedAttempts: number; lockoutSeconds: number; lockedUntil: Date | null }> = [];
            for (const counter of limitCounters(action, identifier, req)) recorded.push(await countFailure(tx, counter));
            return recorded;
        });
        // Attempts left come from the device counter; the longest active lock wins.
        const { newFailedAttempts } = results[0]!;
        const { lockoutSeconds, lockedUntil } = results.reduce((longest, row) => row.lockoutSeconds > longest.lockoutSeconds ? row : longest);

        async function countFailure(tx: Prisma.TransactionClient, { key, extraAttempts, maxLockSeconds }: ReturnType<typeof limitCounters>[number]) {
            const now = new Date();
            const existing = await tx.authAttempt.findUnique({
                where: { key }
            });


            if (existing?.lockedUntil && existing.lockedUntil > now) {
                return {
                    newFailedAttempts: existing.failedAttempts,
                    lockoutSeconds: Math.ceil((existing.lockedUntil.getTime() - now.getTime()) / 1000), lockedUntil: existing.lockedUntil
                };
            }
            let newFailedAttempts = 1;
            let firstFailedAt = now;

            if (existing) {
                const resetBaseTime = existing.lockedUntil ? existing.lockedUntil.getTime() : existing.firstFailedAt.getTime();
                const isPastHour = now.getTime() - resetBaseTime > ONE_HOUR_MS;
                const isCurrentlyLocked = existing.lockedUntil && existing.lockedUntil.getTime() > now.getTime();

                // Only reset 1-hour window if NOT currently locked AND a full hour has passed
                if (isPastHour && !isCurrentlyLocked) {
                    newFailedAttempts = 1;
                    firstFailedAt = now;
                } else {
                    newFailedAttempts = existing.failedAttempts + 1;
                    firstFailedAt = existing.firstFailedAt;
                }
            }

            const lockoutSeconds = Math.min(maxLockSeconds, getLockoutDurationSeconds(newFailedAttempts - extraAttempts));
            const lockedUntil = lockoutSeconds > 0 ? new Date(now.getTime() + lockoutSeconds * 1000) : null;

            await tx.authAttempt.upsert({
                where: { key },
                create: {
                    key,
                    failedAttempts: newFailedAttempts,
                    firstFailedAt,
                    lastFailedAt: now,
                    lockedUntil
                },
                update: {
                    failedAttempts: newFailedAttempts,
                    firstFailedAt,
                    lastFailedAt: now,
                    lockedUntil
                }
            });

            return { newFailedAttempts, lockoutSeconds, lockedUntil };
        }

        if (lockoutSeconds > 0) {
            const timeStr = formatTimeRemaining(lockoutSeconds);
            console.warn(`[RateLimiter] 🚫 [${action}] '${identifier}' LOCKED OUT for ${timeStr} (attempt #${newFailedAttempts})`);
            return {
                isLocked: true,
                remainingAttempts: 0,
                retryAfterSeconds: lockoutSeconds,
                lockedUntil: lockedUntil || undefined,
                message: `Too many failed attempts. Access is locked for this device. Please try again in ${timeStr}.`
            };
        }

        const remaining = Math.max(0, MAX_ATTEMPTS_BEFORE_LOCKOUT - newFailedAttempts);
        console.log(`[RateLimiter] ⚠️ [${action}] '${identifier}' failed attempt #${newFailedAttempts}. ${remaining} attempts remaining.`);
        return {
            isLocked: false,
            remainingAttempts: remaining,
            message: `Invalid credentials. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining in this 1-hour window.`
        };
    } catch (error) {
        console.error("[RateLimiter] Record failed attempt error:", error);
        return {
            isLocked: false,
            remainingAttempts: MAX_ATTEMPTS_BEFORE_LOCKOUT - 1,
            message: "Invalid credentials."
        };
    }
}

/**
 * Resets the attempt counter upon a successful authentication.
 */
export async function resetRateLimit(
    prisma: PrismaClient,
    action: string,
    identifier: string,
    req: Request
): Promise<void> {
    // The network counter stays: signing in to one account must not buy more guesses at the others.
    const [device, account] = limitCounters(action, identifier, req);
    try {
        await prisma.authAttempt.deleteMany({
            where: { key: { in: [device!.key, account!.key] } }
        });
    } catch (error) {
        console.error("Reset rate limit error:", error);
    }
}
