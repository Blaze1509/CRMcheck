import { PrismaClient } from '@prisma/client';
import { databaseConnectionUrl } from './databaseConnection.js';

export function createDatabaseClient(databaseUrl: string) {
    return new PrismaClient({ datasources: { db: { url: databaseConnectionUrl(databaseUrl) } }, log: ['error', 'warn'], errorFormat: 'pretty' });
}

export async function withRetry<T>(operation: () => Promise<T>, maxRetries = 3): Promise<T> {
    for (let i = 0;i < maxRetries;i++) {
        try {
            return await operation();
        } catch (error: any) {
            if (i === maxRetries - 1) throw error;

            // Check if it's a connection error
            if (['P1001', 'P1017', 'P1002'].includes(error.code) || error.message.includes('timeout') || error.message.includes('connection') || error.message.includes('closed')) {
                console.log(`Database connection attempt ${i + 1} failed, retrying in ${2000 * (i + 1)}ms...`);
                await new Promise(resolve => setTimeout(resolve, 2000 * (i + 1))); // Exponential backoff
                continue;
            }
            throw error;
        }
    }
    throw new Error('Max retries exceeded');
}
