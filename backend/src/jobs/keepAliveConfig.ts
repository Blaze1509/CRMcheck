export function keepAliveInterval(value: string | undefined): number {
    if (value === undefined || value === '') return 240000;
    const interval = Number(value);
    if (!Number.isSafeInteger(interval) || (interval !== 0 && interval < 60000)) {
        throw new Error('KEEP_ALIVE_INTERVAL must be 0 (disabled) or an integer of at least 60000 milliseconds');
    }
    return interval;
}
