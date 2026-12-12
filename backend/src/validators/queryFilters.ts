import { InputError } from '../errors/InputError.js';
export { InputError } from '../errors/InputError.js';
const DAY_MS = 86400000;
export function parseDateRange(start: unknown, end: unknown): { gte?: Date; lt?: Date } {
    function parse(value: unknown): Date | undefined {
        if (value === undefined || value === '') return undefined;
        if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new InputError('Dates must use YYYY-MM-DD');
        const utc = new Date(`${value}T00:00:00.000Z`);
        if (!Number.isFinite(utc.getTime()) || utc.toISOString().slice(0, 10) !== value) throw new InputError('Invalid date');
        // Business dates are calendar days in Asia/Kolkata, independent of the server timezone.
        return new Date(utc.getTime() - 330 * 60000);
    }
    const gte = parse(start);
    const endDate = parse(end);
    if (gte && endDate && gte > endDate) throw new InputError('startDate must not be after endDate');
    return { ...(gte ? { gte } : {}), ...(endDate ? { lt: new Date(endDate.getTime() + DAY_MS) } : {}) };
}
