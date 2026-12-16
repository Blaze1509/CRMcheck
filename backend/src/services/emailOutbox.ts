import type { PrismaClient } from '@prisma/client';
import { deletionMail, messageIdDomain, serviceDeletionMail, type MailTransport } from '../integrations/email.js';

/**
 * A12: durable notification email outbox (enabled with EMAIL_OUTBOX=1; off by default, keeping the immediate send).
 *
 * Guarantees: a row is written in the same transaction as the business change, so a committed change always has
 * its email request and a rolled-back change never does. A worker claims a row with a compare-and-set lease, so two
 * workers never send the same row concurrently. Retries are bounded (exponential backoff, then FAILED with the
 * error kept). Delivery is AT-LEAST-ONCE, not exactly-once: if a worker stops after the mail server accepted a
 * message but before the row is marked SENT, the lease expires and the message is sent again. Each message carries
 * a stable Message-ID (<outbox-<id>@sender-domain>, see outboxMessageId) so mail clients may collapse such a duplicate. The business
 * change itself is never repeated.
 */
export const outboxEnabled = () => process.env.EMAIL_OUTBOX === '1';
export const OUTBOX_MAX_ATTEMPTS = 5;
export const OUTBOX_LEASE_MS = 2 * 60 * 1000;

export type OutboxKind = 'CALLS_BULK_DELETED' | 'SERVICES_BULK_DELETED';
export type DeletionPayload = { to: string[]; deletedBy: string; deletedAt: string; count: number };

/** Operation for a `$transaction([...])` array (or a transaction client). */
export function enqueueEmail(prisma: Pick<PrismaClient, 'emailOutbox'>, kind: OutboxKind, payload: DeletionPayload) {
    return prisma.emailOutbox.create({ data: { kind, payload } });
}

/** Stable per row, on the sender's own domain (callflow.local when no sender address is configured). */
export const outboxMessageId = (id: number) => `<outbox-${id}@${messageIdDomain()}>`;

export function buildOutboxMail(id: number, kind: string, payload: DeletionPayload) {
    const at = new Date(payload.deletedAt);
    const mail = kind === 'CALLS_BULK_DELETED' ? deletionMail(payload.to, payload.deletedBy, at, payload.count)
        : kind === 'SERVICES_BULK_DELETED' ? serviceDeletionMail(payload.to, payload.deletedBy, at, payload.count)
            : null;
    if (!mail) throw new Error(`Unknown outbox kind ${kind}`);
    return { ...mail, messageId: outboxMessageId(id) };
}

export const retryDelayMs = (attempts: number) => Math.min(60 * 60 * 1000, 30_000 * 2 ** Math.max(0, attempts - 1));

export async function processOutbox(prisma: PrismaClient, transporter: MailTransport, options: { now?: Date; batch?: number; maxAttempts?: number; leaseMs?: number } = {}) {
    const now = options.now ?? new Date();
    const maxAttempts = options.maxAttempts ?? OUTBOX_MAX_ATTEMPTS;
    const leaseMs = options.leaseMs ?? OUTBOX_LEASE_MS;
    const due = { status: 'PENDING', nextAttemptAt: { lte: now }, OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }] };
    const candidates = await prisma.emailOutbox.findMany({ where: due, orderBy: { id: 'asc' }, take: options.batch ?? 20, select: { id: true } });
    const result = { claimed: 0, sent: 0, retried: 0, failed: 0 };
    for (const { id } of candidates) {
        // Compare-and-set claim: only one worker can move a due, unleased row to "leased".
        const claim = await prisma.emailOutbox.updateMany({ where: { id, ...due }, data: { lockedUntil: new Date(now.getTime() + leaseMs), attempts: { increment: 1 } } });
        if (claim.count !== 1) continue;
        result.claimed++;
        const row = await prisma.emailOutbox.findUniqueOrThrow({ where: { id } });
        try {
            await transporter.sendMail(buildOutboxMail(row.id, row.kind, row.payload as DeletionPayload));
            await prisma.emailOutbox.update({ where: { id }, data: { status: 'SENT', sentAt: new Date(), lockedUntil: null, lastError: null } });
            result.sent++;
        } catch (error) {
            const lastError = String((error as Error)?.message ?? error).slice(0, 500);
            const exhausted = row.attempts >= maxAttempts;
            await prisma.emailOutbox.update({ where: { id }, data: exhausted
                ? { status: 'FAILED', lockedUntil: null, lastError }
                : { lockedUntil: null, lastError, nextAttemptAt: new Date(now.getTime() + retryDelayMs(row.attempts)) } });
            if (exhausted) { result.failed++; console.error(`Email outbox #${id} failed after ${row.attempts} attempts: ${lastError}`); } else result.retried++;
        }
    }
    return result;
}
