import { PrismaClient } from '@prisma/client';
import { PrismaClient as ControlClient } from '@prisma/control-client';
import { databaseConnectionUrl, retryDatabaseRead } from './databaseConnection.js';

export function createDatabaseClient(databaseUrl: string) {
    return new PrismaClient({ datasources: { db: { url: databaseConnectionUrl(databaseUrl) } }, log: ['error', 'warn'], errorFormat: 'pretty' });
}

/** The control database (demo requests, organisations). It connects on first use, so the CRM starts without it. */
export function createControlDatabaseClient(databaseUrl: string) {
    return new ControlClient({ datasources: { db: { url: databaseConnectionUrl(databaseUrl) } }, log: ['error', 'warn'] });
}

/**
 * Legacy entry point, kept for its callers (login lookup, health and keep-alive probes, startup connect/count:
 * all reads or connection setup). It now uses the typed bounded read retry: only transient connection codes
 * (P1001/P1002/P1017) retry, with 250/500 ms pauses. Message matching on "timeout"/"connection" used to retry
 * pool exhaustion (P2024) and other non-transient errors, after 2 s and 4 s sleeps. Never use it for writes.
 */
export async function withRetry<T>(operation: () => Promise<T>, maxRetries = 3): Promise<T> {
    return retryDatabaseRead(operation, {
        attempts: Math.min(3, Math.max(1, Math.trunc(maxRetries))),
        pause: async milliseconds => {
            console.log(`Database connection attempt failed with a transient error, retrying in ${milliseconds}ms...`);
            await new Promise(resolve => setTimeout(resolve, milliseconds));
        },
    });
}
