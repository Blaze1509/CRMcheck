import type { Prisma, PrismaClient } from '@prisma/client';
import { InputError } from '../validators/queryFilters.js';

/**
 * A01 + A04: bounded sales-entry list with server-side activity summaries. Reproduces SalesDashboard.jsx, which
 * downloaded every entry and every sales log to compute, in the browser: field-specific search (contains for name
 * fields, startsWith otherwise; anyName/anyNumber), city/area, CREATED_BY/ALL filters on the entry, VISITED_BY/
 * CALLED_BY filters and per-entry counts from logs (utils/salesActivity.js#buildSalesActivityIndex), the five stat
 * cards, autocomplete options, city/area lists and creators. Used only when `limit` is present.
 */
const CONTAINS_FIELDS = ['firmName', 'contactPerson1Name', 'contactPerson2Name', 'accountContactName', 'city', 'createdBy'] as const;
const PREFIX_FIELDS = ['gstNo', 'contactPerson1Number', 'contactPerson2Number', 'accountContactNumber', 'area', 'pincode', 'whatsappNumber'] as const;
const FIELDS = [...CONTAINS_FIELDS, ...PREFIX_FIELDS, 'anyName', 'anyNumber'] as const;
const ENTRY_FILTERS = ['ALL', 'CREATED_BY', 'VISITED_BY', 'CALLED_BY'] as const;
export const MAX_SALES_PAGE = 100;
export const MAX_SUGGESTIONS = 50;
const NULLABLE_FIELDS = new Set(['contactPerson2Name', 'contactPerson2Number', 'accountContactName', 'accountContactNumber', 'area', 'whatsappNumber']);

export type SalesListQuery = {
    rowsOnly?: boolean;
    limit: number; offset: number; field: typeof FIELDS[number]; q?: string; city?: string; area?: string;
    entryFilter: typeof ENTRY_FILTERS[number]; exec?: string; from?: Date; to?: Date; withOptions?: boolean; suggest?: boolean;
};

const single = (value: unknown, name: string) => {
    if (value === undefined || value === '') return undefined;
    if (typeof value !== 'string') throw new InputError(`Invalid ${name}`);
    return value;
};
const integer = (value: unknown, name: string, min: number, max: number, fallback: number) => {
    const text = single(value, name);
    if (text === undefined) return fallback;
    if (!/^\d+$/.test(text) || Number(text) < min || Number(text) > max) throw new InputError(`Invalid ${name}`);
    return Number(text);
};
const instant = (value: unknown, name: string) => {
    const text = single(value, name);
    if (text === undefined) return undefined;
    const date = new Date(text);
    if (Number.isNaN(date.getTime())) throw new InputError(`Invalid ${name}`);
    return date;
};

export function parseSalesListQuery(query: Record<string, unknown>): SalesListQuery {
    const field = single(query.field, 'field') ?? 'firmName';
    if (!(FIELDS as readonly string[]).includes(field)) throw new InputError('Invalid field');
    const entryFilter = single(query.entryFilter, 'entryFilter') ?? 'ALL';
    if (!(ENTRY_FILTERS as readonly string[]).includes(entryFilter)) throw new InputError('Invalid entryFilter');
    const result: SalesListQuery = {
        limit: integer(query.limit, 'limit', 1, MAX_SALES_PAGE, 50), offset: integer(query.offset, 'offset', 0, 1_000_000, 0),
        field: field as SalesListQuery['field'], entryFilter: entryFilter as SalesListQuery['entryFilter'],
    };
    const q = single(query.q, 'q')?.trim();
    if (q) result.q = q;
    const city = single(query.city, 'city'); if (city && city !== 'ALL') result.city = city;
    const area = single(query.area, 'area'); if (area && area !== 'ALL') result.area = area;
    const exec = single(query.exec, 'exec'); if (exec && exec !== 'ALL') result.exec = exec;
    const from = instant(query.from, 'from'); if (from) result.from = from;
    const to = instant(query.to, 'to'); if (to) result.to = to;
    // Autocomplete values are only needed when the search field changes; the client keeps them between pages.
    if (single(query.withOptions, 'withOptions') === '1') result.withOptions = true;
    // suggest: only the first values matching the search text, not every value in the directory.
    if (single(query.suggest, 'suggest') === '1') result.suggest = true;
    if (single(query.rowsOnly, 'rowsOnly') === '1') result.rowsOnly = true;
    return result;
}

const textMatch = (field: string, q: string): Prisma.SalesEntryWhereInput =>
    ({ [field]: (CONTAINS_FIELDS as readonly string[]).includes(field) ? { contains: q, mode: 'insensitive' } : { startsWith: q, mode: 'insensitive' } });

function searchWhere(query: SalesListQuery): Prisma.SalesEntryWhereInput {
    if (!query.q) return {};
    if (query.field === 'anyName') return { OR: ['contactPerson1Name', 'contactPerson2Name', 'accountContactName'].map(f => ({ [f]: { contains: query.q, mode: 'insensitive' } })) };
    if (query.field === 'anyNumber') return { OR: ['contactPerson1Number', 'contactPerson2Number', 'accountContactNumber'].map(f => ({ [f]: { startsWith: query.q, mode: 'insensitive' } })) };
    return textMatch(query.field, query.q);
}

const dateRange = (query: SalesListQuery) => (query.from || query.to) ? { ...(query.from ? { gte: query.from } : {}), ...(query.to ? { lte: query.to } : {}) } : undefined;

/** Logs that set visitMatches/callMatches: date range and salesperson. */
function matchingLogs(query: SalesListQuery, logType: 'VISIT' | 'CALL'): Prisma.SalesLogWhereInput {
    const range = dateRange(query);
    return { logType, ...(range ? { loggedAt: range } : {}), ...(query.exec ? { loggedBy: query.exec } : {}) };
}

/** Logs counted in visitCount/callCount: date range; salesperson too unless the filter is CREATED_BY. */
function countedLogs(query: SalesListQuery): Prisma.SalesLogWhereInput {
    const range = dateRange(query);
    return { logType: { in: ['VISIT', 'CALL'] }, ...(range ? { loggedAt: range } : {}), ...(query.exec && query.entryFilter !== 'CREATED_BY' ? { loggedBy: query.exec } : {}) };
}

export function salesWhere(query: SalesListQuery): Prisma.SalesEntryWhereInput {
    const and: Prisma.SalesEntryWhereInput[] = [];
    if (query.entryFilter === 'ALL' || query.entryFilter === 'CREATED_BY') {
        if (query.exec) and.push({ createdBy: query.exec });
        const range = dateRange(query);
        if (range) and.push({ createdAt: range });
    } else {
        and.push({ logs: { some: matchingLogs(query, query.entryFilter === 'VISITED_BY' ? 'VISIT' : 'CALL') } });
    }
    and.push(searchWhere(query));
    if (query.city) and.push({ city: query.city });
    if (query.area) and.push({ area: query.area });
    return { AND: and };
}

export async function listSalesEntries(prisma: PrismaClient, query: SalesListQuery) {
    const where = salesWhere(query);
    const optionField = !query.withOptions || query.field === 'anyName' || query.field === 'anyNumber' ? null : query.field;
    // rowsOnly ("Load more"): only the next rows and the filtered total. Counters, filter lists and select-all ids
    // do not depend on the offset, and the client keeps those from the first page.
    const rowsOnly = Boolean(query.rowsOnly);
    const skip = <T,>(value: T) => Promise.resolve(value);
    const [total, page, totalVisits, totalCalls, filteredLogs, cities, areas, creators, options, scopeTotal] = await Promise.all([
        prisma.salesEntry.count({ where }),
        prisma.salesEntry.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: query.offset, take: query.limit }),
        rowsOnly ? skip(0) : prisma.salesLog.count({ where: { logType: 'VISIT', salesEntry: where } }),
        rowsOnly ? skip(0) : prisma.salesLog.count({ where: { logType: 'CALL', salesEntry: where } }),
        rowsOnly ? skip([]) : prisma.salesLog.groupBy({ by: ['logType'], where: { AND: [countedLogs(query), { salesEntry: where }] }, _count: { _all: true } }),
        // Distinct values come from SQL GROUP BY. (Prisma's `distinct` reads every row and de-duplicates in memory.)
        // Each list is sorted below, so the database order does not matter.
        rowsOnly ? skip([]) : prisma.salesEntry.groupBy({ by: ['city'] }),
        rowsOnly ? skip([]) : prisma.salesEntry.groupBy({ by: ['area'], where: { area: { not: null }, ...(query.city ? { city: query.city } : {}) } }),
        rowsOnly ? skip([]) : prisma.salesEntry.groupBy({ by: ['createdBy'] }),
        // Autocomplete: every distinct value of the chosen field (the page filters them as the user types).
        !rowsOnly && optionField ? prisma.salesEntry.groupBy({
            by: [optionField as Prisma.SalesEntryScalarFieldEnum],
            where: { AND: [NULLABLE_FIELDS.has(optionField) ? { [optionField]: { not: null } } : {}, query.suggest && query.q ? textMatch(optionField, query.q) : {}] },
            ...(query.suggest ? { orderBy: { [optionField]: 'asc' as const }, take: MAX_SUGGESTIONS } : {}),
        } as any) : Promise.resolve([]),
        rowsOnly ? skip(0) : prisma.salesEntry.count(),
    ]);
    const ids = page.map(entry => entry.id);
    const [allCounts, activityCounts, latest] = ids.length ? await Promise.all([
        prisma.salesLog.groupBy({ by: ['salesEntryId', 'logType'], where: { salesEntryId: { in: ids } }, _count: { _all: true }, _max: { loggedAt: true } }),
        prisma.salesLog.groupBy({ by: ['salesEntryId', 'logType'], where: { AND: [countedLogs(query), { salesEntryId: { in: ids } }] }, _count: { _all: true } }),
        prisma.salesLog.findMany({ where: { salesEntryId: { in: ids } }, orderBy: [{ loggedAt: 'desc' }, { id: 'desc' }], distinct: ['salesEntryId'], select: { salesEntryId: true, loggedAt: true, logType: true } }),
    ]) : [[], [], []];
    const pick = (rows: any[], id: number, type: string) => rows.find(r => r.salesEntryId === id && r.logType === type);
    const items = page.map(entry => {
        const visit = pick(allCounts, entry.id, 'VISIT'); const call = pick(allCounts, entry.id, 'CALL');
        const last = latest.find(l => l.salesEntryId === entry.id);
        return {
            ...entry,
            // Same columns as the legacy salesEntriesQuery row.
            visitCount: visit?._count._all ?? 0, callCount: call?._count._all ?? 0,
            lastVisitDate: visit?._max.loggedAt ?? null, lastCallDate: call?._max.loggedAt ?? null,
            lastLoggedAt: last?.loggedAt ?? null, lastLogType: last?.logType ?? null,
            // Filtered counts the page used to derive from the full log list (salesperson/date aware).
            activity: { visitCount: pick(activityCounts, entry.id, 'VISIT')?._count._all ?? 0, callCount: pick(activityCounts, entry.id, 'CALL')?._count._all ?? 0 },
        };
    });
    if (rowsOnly) return { items, total, offset: query.offset, limit: query.limit, rowsOnly: true as const };
    const filteredCount = (type: string) => filteredLogs.find(g => g.logType === type)?._count._all ?? 0;
    return {
        items, total, scopeTotal, offset: query.offset, limit: query.limit,
        stats: { totalEntries: total, totalVisits, totalCalls, filteredVisits: filteredCount('VISIT'), filteredCalls: filteredCount('CALL') },
        cities: cities.map(c => c.city).sort(),
        areas: areas.map(a => a.area).filter((a): a is string => !!a).sort(),
        creators: creators.map(c => c.createdBy).filter(Boolean).sort(),
        ...(query.withOptions ? { options: optionField ? (options as Array<Record<string, string | null>>).map(o => o[optionField]).filter((v): v is string => !!v).sort() : [] } : {}),
        // More values exist than were sent: the page asks again as the search text changes.
        ...(query.withOptions && query.suggest ? { optionsPartial: Boolean(query.q) || (options as unknown[]).length === MAX_SUGGESTIONS } : {}),
    };
}

/**
 * A09: one sales entry with a bounded page of its log history (newest first). `logLimit` opts in; `logCursor` is the
 * id of the last log already shown, so older history stays reachable. Ordering loggedAt desc, id desc (deterministic).
 */
export function parseLogPageQuery(query: Record<string, unknown>) {
    return { logLimit: integer(query.logLimit, 'logLimit', 1, 100, 50), logCursor: query.logCursor === undefined ? undefined : integer(query.logCursor, 'logCursor', 1, 2_147_483_647, 0) };
}

export async function entryWithLogPage(prisma: PrismaClient, entryId: number, page: ReturnType<typeof parseLogPageQuery>) {
    const entry = await prisma.salesEntry.findUnique({ where: { id: entryId } });
    if (!entry) return null;
    const logs = await prisma.salesLog.findMany({
        where: { salesEntryId: entryId },
        orderBy: [{ loggedAt: 'desc' }, { id: 'desc' }],
        ...(page.logCursor ? { cursor: { id: page.logCursor }, skip: 1 } : {}),
        take: page.logLimit + 1,
    });
    const more = logs.length > page.logLimit;
    const shown = more ? logs.slice(0, page.logLimit) : logs;
    return { ...entry, logs: shown, nextLogCursor: more ? shown[shown.length - 1]!.id : null };
}
