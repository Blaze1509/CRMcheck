import { Prisma, type PrismaClient } from '@prisma/client';
export async function serializable<T>(prisma: PrismaClient, operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    for (let attempt = 0;;attempt++) {
        try {
            return await prisma.$transaction(operation, {
                isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
                maxWait: 5000,
                timeout: 10000
            });
        } catch (error: any) {
            if (error.code !== 'P2034' || attempt >= 2) throw error;
            await new Promise(resolve => setTimeout(resolve, 25 * (attempt + 1)));
        }
    }
}

/** Write conflicts, deadlocks and a lost race on the customer phone key are safe to replay: the whole transaction rolled back. */
export function isRetryableTransactionError(error: any): boolean {
    if (!error) return false;
    if (error.code === 'P2034') return true;
    if (error.code === 'P2002') {
        const target = error.meta?.target;
        return (Array.isArray(target) ? target.join(',') : String(target ?? '')).includes('phone');
    }
    return /\b(40001|40P01)\b|could not serialize access|deadlock detected/i.test(String(error.message ?? ''));
}

/**
 * Customer upsert + interaction + counters as one Read Committed transaction. The phone upsert is an atomic
 * INSERT … ON CONFLICT and the counters are atomic increments, so concurrent creations for the same customer
 * serialize on the customer row instead of aborting. Remaining transient failures are replayed a bounded number of
 * times with jittered backoff; the last error is rethrown (callers map it with isRetryableTransactionError).
 */
export async function customerWriteTransaction<T>(prisma: PrismaClient, operation: (tx: Prisma.TransactionClient) => Promise<T>, attempts = 5): Promise<T> {
    for (let attempt = 1;; attempt++) {
        try {
            return await prisma.$transaction(operation, {
                isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
                maxWait: 5000,
                timeout: 10000
            });
        } catch (error: any) {
            if (attempt >= attempts || !isRetryableTransactionError(error)) throw error;
            await new Promise(resolve => setTimeout(resolve, Math.random() * Math.min(400, 25 * 2 ** attempt)));
        }
    }
}
