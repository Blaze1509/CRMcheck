import { Prisma, type PrismaClient } from '@prisma/client';
import { InputError } from '../validators/queryFilters.js';
import { isoTimestamp } from './jsonRows.js';

/**
 * A01: bounded customer directory. Reproduces CustomerDirectory.jsx: search (name/phone/email/address), status
 * filter (active = lastActivityDate on/after `activeSince`, which the browser computes from its activity window),
 * date range on lastActivityDate/createdAt, sort (including the status sort, which the browser's stable sort
 * produced as two segments in legacy order), and the four cards summed over all customers. Used only with `limit`.
 */
const SORTS = { name: 'name', phone: 'phone', outsideCalls: 'outsideCalls', carryInServices: 'carryInServices', totalInteractions: 'totalInteractions', createdAt: 'createdAt', lastActivityDate: 'lastActivityDate', status: 'status' } as const;
const DATE_FIELDS = ['lastActivityDate', 'createdAt'] as const;
// Where a customer came from, read from the two activity counters: field calls only, carry-in only, or both.
export const CUSTOMER_SOURCES = ['CALLS', 'CARRY_IN', 'BOTH'] as const;
const SELECT = { id: true, name: true, phone: true, email: true, address: true, outsideCalls: true, carryInServices: true, totalInteractions: true, lastActivityDate: true, createdAt: true } as const;
export const MAX_CUSTOMER_PAGE = 100;

export type CustomerListQuery = {
    rowsOnly?: boolean;
    limit: number; offset: number; q?: string; status?: 'ACTIVE' | 'INACTIVE'; source?: typeof CUSTOMER_SOURCES[number]; activeSince: Date;
    dateField?: typeof DATE_FIELDS[number]; from?: Date; to?: Date; sort?: keyof typeof SORTS; dir: 'asc' | 'desc';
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

export function parseCustomerListQuery(query: Record<string, unknown>): CustomerListQuery {
    const status = single(query.status, 'status');
    if (status && !['ALL_STATUS', 'ACTIVE', 'INACTIVE'].includes(status)) throw new InputError('Invalid status');
    const source = single(query.source, 'source');
    if (source && !['ALL_SOURCES', ...CUSTOMER_SOURCES].includes(source)) throw new InputError('Invalid source');
    const sort = single(query.sort, 'sort');
    if (sort && !(sort in SORTS)) throw new InputError('Invalid sort');
    const dir = single(query.dir, 'dir') ?? 'asc';
    if (dir !== 'asc' && dir !== 'desc') throw new InputError('Invalid dir');
    const dateField = single(query.dateField, 'dateField');
    if (dateField && !(DATE_FIELDS as readonly string[]).includes(dateField)) throw new InputError('Invalid dateField');
    const activeSince = instant(query.activeSince, 'activeSince');
    if (!activeSince) throw new InputError('Invalid activeSince');
    const result: CustomerListQuery = { limit: integer(query.limit, 'limit', 1, MAX_CUSTOMER_PAGE, 50), offset: integer(query.offset, 'offset', 0, 1_000_000, 0), activeSince, dir };
    const q = single(query.q, 'q')?.trim(); if (q) result.q = q;
    if (status === 'ACTIVE' || status === 'INACTIVE') result.status = status;
    if (source && source !== 'ALL_SOURCES') result.source = source as NonNullable<CustomerListQuery['source']>;
    const from = instant(query.from, 'from'); const to = instant(query.to, 'to');
    if (dateField && from && to) { result.dateField = dateField as NonNullable<CustomerListQuery['dateField']>; result.from = from; result.to = to; }
    if (sort) result.sort = sort as keyof typeof SORTS;
    if (single(query.rowsOnly, 'rowsOnly') === '1') result.rowsOnly = true;
    return result;
}

const active = (since: Date): Prisma.CustomerWhereInput => ({ lastActivityDate: { gte: since } });
const inactive = (since: Date): Prisma.CustomerWhereInput => ({ OR: [{ lastActivityDate: null }, { lastActivityDate: { lt: since } }] });
// Legacy order of GET /customers/directory (lastActivityDate desc; PostgreSQL puts nulls first) + id tiebreak.
const LEGACY_ORDER: Prisma.CustomerOrderByWithRelationInput[] = [{ lastActivityDate: { sort: 'desc', nulls: 'first' } }, { id: 'desc' }];

/**
 * Customer insights (`GET /customers/directory?view=insights`): every customer, in the legacy directory order, with only
 * the fields the analytics read, one array per customer in CUSTOMER_INSIGHT_FIELDS order (serialized by PostgreSQL;
 * see jsonRows.ts). `top` carries the full directory rows of the "Top customers" list (opened in the details modal),
 * chosen by the page's rule: a stable sort of these rows by totalInteractions descending (ties keep the directory
 * order), positive totals only, first 5.
 */
export const CUSTOMER_INSIGHT_FIELDS = ['id', 'outsideCalls', 'carryInServices', 'totalInteractions', 'lastActivityDate', 'createdAt'] as const;
export const TOP_CUSTOMERS = 5;
export async function listCustomerInsights(prisma: PrismaClient) {
    const [[result], top] = await Promise.all([
        prisma.$queryRaw<Array<{ rows: string }>>(Prisma.sql`
            SELECT coalesce(json_agg(json_build_array(id, "outsideCalls", "carryInServices", "totalInteractions", ${isoTimestamp('lastActivityDate')}, ${isoTimestamp('createdAt')})
                ORDER BY "lastActivityDate" DESC NULLS FIRST, id DESC), '[]')::text AS rows
            FROM "Customer"
        `),
        prisma.customer.findMany({ where: { totalInteractions: { gt: 0 } }, select: SELECT, orderBy: [{ totalInteractions: 'desc' }, ...LEGACY_ORDER], take: TOP_CUSTOMERS }),
    ]);
    return { fields: CUSTOMER_INSIGHT_FIELDS, rowsJson: result!.rows, top };
}

export function customerWhere(query: CustomerListQuery): Prisma.CustomerWhereInput {
    const and: Prisma.CustomerWhereInput[] = [];
    if (query.q) {
        const contains = { contains: query.q, mode: 'insensitive' as const };
        and.push({ OR: [{ name: contains }, { phone: contains }, { email: contains }, { address: contains }] });
    }
    if (query.status === 'ACTIVE') and.push(active(query.activeSince));
    if (query.status === 'INACTIVE') and.push(inactive(query.activeSince));
    if (query.source === 'CALLS') and.push({ outsideCalls: { gt: 0 }, carryInServices: { lte: 0 } });
    if (query.source === 'CARRY_IN') and.push({ carryInServices: { gt: 0 }, outsideCalls: { lte: 0 } });
    if (query.source === 'BOTH') and.push({ outsideCalls: { gt: 0 }, carryInServices: { gt: 0 } });
    if (query.dateField && query.from && query.to) and.push({ [query.dateField]: { gte: query.from, lte: query.to } });
    return { AND: and };
}

function orderBy(sort: CustomerListQuery['sort'], dir: 'asc' | 'desc'): Prisma.CustomerOrderByWithRelationInput[] {
    if (!sort || sort === 'status') return LEGACY_ORDER;
    if (sort === 'lastActivityDate') return [{ lastActivityDate: { sort: dir, nulls: dir === 'asc' ? 'first' : 'last' } }, { id: dir }];
    return [{ [SORTS[sort]]: dir } as Prisma.CustomerOrderByWithRelationInput, { id: dir }];
}

export async function listCustomers(prisma: PrismaClient, query: CustomerListQuery) {
    const where = customerWhere(query);
    // rowsOnly ("Load more"): only the next rows and the filtered total. Counters, filter lists and select-all ids
    // do not depend on the offset, and the client keeps those from the first page.
    // The plain page query runs alongside the counts (one round trip instead of two).
    const plainPage = query.sort === 'status' ? null
        : prisma.customer.findMany({ where, select: SELECT, orderBy: orderBy(query.sort, query.dir), skip: query.offset, take: query.limit });
    const [total, aggregate, plainItems] = await Promise.all([
        prisma.customer.count({ where }),
        query.rowsOnly ? Promise.resolve(null) : prisma.customer.aggregate({ _count: { _all: true }, _sum: { outsideCalls: true, carryInServices: true, totalInteractions: true } }),
        plainPage,
    ]);
    let items;
    if (plainItems) {
        items = plainItems;
    } else {
        // Stable sort by 'Active'/'Inactive' over the legacy order = two legacy-ordered segments.
        const [first, second] = query.dir === 'asc' ? [active(query.activeSince), inactive(query.activeSince)] : [inactive(query.activeSince), active(query.activeSince)];
        const firstWhere = { AND: [where, first] };
        const firstCount = await prisma.customer.count({ where: firstWhere });
        const fromFirst = query.offset < firstCount
            ? await prisma.customer.findMany({ where: firstWhere, select: SELECT, orderBy: LEGACY_ORDER, skip: query.offset, take: query.limit })
            : [];
        const remaining = query.limit - fromFirst.length;
        const fromSecond = remaining > 0
            ? await prisma.customer.findMany({ where: { AND: [where, second] }, select: SELECT, orderBy: LEGACY_ORDER, skip: Math.max(0, query.offset - firstCount), take: remaining })
            : [];
        items = [...fromFirst, ...fromSecond];
    }
    if (!aggregate) return { items, total, offset: query.offset, limit: query.limit, rowsOnly: true as const };
    return {
        items, total, offset: query.offset, limit: query.limit,
        // Cards: every customer, as before (not the filtered set).
        summary: { customers: aggregate._count._all, outsideCalls: aggregate._sum.outsideCalls ?? 0, carryInServices: aggregate._sum.carryInServices ?? 0, totalInteractions: aggregate._sum.totalInteractions ?? 0 },
    };
}
