import type { Prisma, PrismaClient } from '@prisma/client';
import { InputError } from '../validators/queryFilters.js';

/**
 * A01: bounded customer directory. Reproduces CustomerDirectory.jsx: search (name/phone/email/address), status
 * filter (active = lastActivityDate on/after `activeSince`, which the browser computes from its activity window),
 * date range on lastActivityDate/createdAt, sort (including the status sort, which the browser's stable sort
 * produced as two segments in legacy order), and the four cards summed over all customers. Used only with `limit`.
 */
const SORTS = { name: 'name', phone: 'phone', outsideCalls: 'outsideCalls', carryInServices: 'carryInServices', totalInteractions: 'totalInteractions', createdAt: 'createdAt', lastActivityDate: 'lastActivityDate', status: 'status' } as const;
const DATE_FIELDS = ['lastActivityDate', 'createdAt'] as const;
const SELECT = { id: true, name: true, phone: true, email: true, address: true, outsideCalls: true, carryInServices: true, totalInteractions: true, lastActivityDate: true, createdAt: true } as const;
export const MAX_CUSTOMER_PAGE = 100;

export type CustomerListQuery = {
    limit: number; offset: number; q?: string; status?: 'ACTIVE' | 'INACTIVE'; activeSince: Date;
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
    const from = instant(query.from, 'from'); const to = instant(query.to, 'to');
    if (dateField && from && to) { result.dateField = dateField as NonNullable<CustomerListQuery['dateField']>; result.from = from; result.to = to; }
    if (sort) result.sort = sort as keyof typeof SORTS;
    return result;
}

const active = (since: Date): Prisma.CustomerWhereInput => ({ lastActivityDate: { gte: since } });
const inactive = (since: Date): Prisma.CustomerWhereInput => ({ OR: [{ lastActivityDate: null }, { lastActivityDate: { lt: since } }] });
// Legacy order of GET /customers/directory (lastActivityDate desc; PostgreSQL puts nulls first) + id tiebreak.
const LEGACY_ORDER: Prisma.CustomerOrderByWithRelationInput[] = [{ lastActivityDate: { sort: 'desc', nulls: 'first' } }, { id: 'desc' }];

export function customerWhere(query: CustomerListQuery): Prisma.CustomerWhereInput {
    const and: Prisma.CustomerWhereInput[] = [];
    if (query.q) {
        const contains = { contains: query.q, mode: 'insensitive' as const };
        and.push({ OR: [{ name: contains }, { phone: contains }, { email: contains }, { address: contains }] });
    }
    if (query.status === 'ACTIVE') and.push(active(query.activeSince));
    if (query.status === 'INACTIVE') and.push(inactive(query.activeSince));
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
    const [total, aggregate] = await Promise.all([
        prisma.customer.count({ where }),
        prisma.customer.aggregate({ _count: { _all: true }, _sum: { outsideCalls: true, carryInServices: true, totalInteractions: true } }),
    ]);
    let items;
    if (query.sort === 'status') {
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
    } else {
        items = await prisma.customer.findMany({ where, select: SELECT, orderBy: orderBy(query.sort, query.dir), skip: query.offset, take: query.limit });
    }
    return {
        items, total, offset: query.offset, limit: query.limit,
        // Cards: every customer, as before (not the filtered set).
        summary: { customers: aggregate._count._all, outsideCalls: aggregate._sum.outsideCalls ?? 0, carryInServices: aggregate._sum.carryInServices ?? 0, totalInteractions: aggregate._sum.totalInteractions ?? 0 },
    };
}
