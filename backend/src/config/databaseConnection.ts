const TRANSIENT_CONNECTION_CODES = new Set(['P1001', 'P1002', 'P1017']);
export function isTransientDatabaseConnectionError(error: unknown): boolean {
    if (!error || typeof error !== 'object') return false;
    const candidate = error as { code?: string; errorCode?: string };
    return TRANSIENT_CONNECTION_CODES.has(candidate.code ?? candidate.errorCode ?? '');
}

// Apply a runtime default only; keep credentials and explicit URL settings unchanged.
export function databaseConnectionUrl(raw: string): string {
    let url: URL;
    try { url = new URL(raw); } catch { throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL'); }
    if (url.hostname.endsWith('.neon.tech')) {
        for (const [key, value] of Object.entries({ connect_timeout: '20', connection_limit: '5', pool_timeout: '20' })) {
            if (!url.searchParams.has(key)) url.searchParams.set(key, value);
        }
    }
    return url.toString();
}

// For idempotent reads only. Never replay a write after an uncertain connection failure.
export async function retryDatabaseRead<T>(operation: () => Promise<T>, options: {
    attempts?: number;
    pause?: (milliseconds: number) => Promise<void>;
} = {}): Promise<T> {
    const attempts = options.attempts ?? 3;
    if (!Number.isInteger(attempts) || attempts < 1 || attempts > 3) throw new RangeError('Read retry attempts must be between 1 and 3');
    const pause = options.pause ?? (ms => new Promise(resolve => setTimeout(resolve, ms)));
    for (let attempt = 0;;attempt++) {
        try { return await operation(); }
        catch (error) {
            if (!isTransientDatabaseConnectionError(error) || attempt + 1 >= attempts) throw error;
            await pause(250 * (attempt + 1));
        }
    }
}
