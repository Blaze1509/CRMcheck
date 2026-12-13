import crypto from 'node:crypto';
import type { Prisma, PrismaClient } from '@prisma/client';

/**
 * A28: durable, atomic single-use share links. A consumed link is a PublicAccessToken row (existing table, no schema
 * change) whose token is `share:` + SHA-256 of the link and whose `used` is true, so the public-access middleware
 * (which accepts only unused rows) can never treat it as an access cookie. It is inserted inside the same
 * transaction as the business record: the unique token lets exactly one concurrent submission win, a rollback of the
 * business write leaves the link unused, and consumption survives restarts and multiple processes.
 */
export const SHARE_CONSUMPTION_PREFIX = 'share:';

export const shareConsumptionKey = (linkId: string) => SHARE_CONSUMPTION_PREFIX + crypto.createHash('sha256').update(linkId).digest('hex');

export async function isShareLinkConsumed(prisma: PrismaClient, linkId: string) {
    return (await prisma.publicAccessToken.count({ where: { token: shareConsumptionKey(linkId) } })) > 0;
}

/** Records consumption; throws Prisma P2002 on the token if the link was already consumed. */
export async function consumeShareLink(tx: Prisma.TransactionClient, linkId: string, jwtExp: number | undefined) {
    // Kept until the link itself expires (JWT exp); after that the link is rejected as expired anyway.
    const expiresAt = new Date(typeof jwtExp === 'number' ? jwtExp * 1000 : Date.now() + 24 * 60 * 60 * 1000);
    await tx.publicAccessToken.create({ data: { token: shareConsumptionKey(linkId), expiresAt, used: true } });
}

export function isConsumptionConflict(error: unknown) {
    const e = error as { code?: string; meta?: { target?: unknown } };
    if (e?.code !== 'P2002') return false;
    const target = e.meta?.target;
    return Array.isArray(target) ? target.includes('token') : typeof target === 'string' && target.includes('token');
}
