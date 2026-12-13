import type { PrismaClient } from '@prisma/client';
import { withRetry } from '../config/database.js';
import type { OtpState } from '../types/dependencies.js';
import { keepAliveInterval as parseKeepAliveInterval } from './keepAliveConfig.js';
import type { Transporter } from 'nodemailer';
import { outboxEnabled, processOutbox } from '../services/emailOutbox.js';

/** Public-access rows the hourly job removes: expired rows, and used access cookies. Consumed share links (A28) stay
 *  until their link expires, so a used link cannot be replayed after the cleanup. */
export function removablePublicAccessTokens(now: Date) {
    return { OR: [{ expiresAt: { lt: now } }, { used: true, NOT: { token: { startsWith: 'share:' } } }] };
}

/** Explicit per-application lifecycle. No timer is scheduled by importing or constructing this module. */
export function createBackgroundJobs(prisma: PrismaClient, otpCache: Map<string, OtpState>, usedShareTokens: Set<string>, emailTransporter?: Pick<Transporter, 'sendMail'>) {
    let keepAliveInterval: NodeJS.Timeout;
    const intervals: NodeJS.Timeout[] = [];
    let started = false;
    async function startKeepAlive() {
        const interval = parseKeepAliveInterval(process.env.KEEP_ALIVE_INTERVAL);
        if (interval === 0) {
            console.log('Database keep-alive is disabled');
            return;
        }
        let pending = false;
        keepAliveInterval = setInterval(async () => {
            if (pending) return;
            pending = true;
            try {
                await withRetry(() => prisma.$queryRaw`SELECT 1`);
                console.log('Database keep-alive ping successful');
            } catch (error) {
                console.error('Keep-alive ping failed:', error);
            } finally { pending = false; }
        }, interval);
        keepAliveInterval.unref();

        console.log(`Database keep-alive started (${interval / 1000}s interval)`);
    }

    function cleanExpiredOTPs() {
        const now = Date.now();
        for (const [key, data] of otpCache.entries()) {
            if (data.expiresAt < now) {
                otpCache.delete(key);
            }
        }
    }

    function cleanExpiredUsedTokens() {
        // Clear all used tokens older than 24 hours (they would be expired anyway)
        // Since we can't track individual token expiry in Set, we clear all periodically
        if (usedShareTokens.size > 1000) {
            usedShareTokens.clear();
        }
    }

    const cleanupOldNotifications = async () => {
        try {
            const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
            const result = await prisma.notification.deleteMany({
                where: {
                    createdAt: { lt: twentyFourHoursAgo }
                }
            });
            if (result.count > 0) {
                console.log(`Cleaned up ${result.count} old notifications`);
            }
        } catch (error) {
            console.error('Failed to cleanup old notifications:', error);
        }
    };
    // A12: email outbox worker (only with EMAIL_OUTBOX=1); one pass at a time per process, errors logged.
    let outboxRunning = false;
    async function processEmailOutbox() {
        if (outboxRunning || !emailTransporter) return;
        outboxRunning = true;
        try { await processOutbox(prisma, emailTransporter); }
        catch (error) { console.error('Email outbox pass failed:', error); }
        finally { outboxRunning = false; }
    }

    function start() {
        if (started) return;
        started = true;
        if (outboxEnabled() && emailTransporter) intervals.push(setInterval(() => { void processEmailOutbox(); }, Number(process.env.OUTBOX_INTERVAL_MS) || 30_000));
        intervals.push(setInterval(cleanExpiredOTPs, 60 * 1000));
        intervals.push(setInterval(cleanExpiredUsedTokens, 60 * 60 * 1000));
        intervals.push(setInterval(() => {
            cleanupOldNotifications();
            cleanExpiredOTPs();
            cleanExpiredUsedTokens();
        }, 60 * 60 * 1000));
        intervals.push(setInterval(async () => {
            try {
                const result = await prisma.publicAccessToken.deleteMany({ where: removablePublicAccessTokens(new Date()) });
                if (result.count > 0) {
                    console.log(`Cleaned up ${result.count} expired public access tokens`);
                }
            } catch (error) {
                console.error('Failed to cleanup expired tokens:', error);
            }
        }, 10 * 60 * 1000));
    }
    function stop() {
        for (const interval of intervals.splice(0)) clearInterval(interval);
        if (keepAliveInterval) clearInterval(keepAliveInterval);
        started = false;
    }
    return { start, stop, startKeepAlive, cleanupOldNotifications, cleanExpiredOTPs, cleanExpiredUsedTokens, processEmailOutbox };
}
