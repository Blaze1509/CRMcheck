import { Prisma, type PrismaClient } from '@prisma/client';
import { isoTimestamp } from './jsonRows.js';
import { InputError } from '../validators/queryFilters.js';

/**
 * A01: bounded carry-in service list. Reproduces on the server what CarryInService.jsx computed from the full list:
 * search, status/category/user/date filters, sort, status counters (over all services), the user dropdown, and the
 * ids that "select all" selects (every COMPLETED_AND_COLLECTED service in the filtered set, not just loaded rows).
 * Used only when the request carries `limit`; otherwise GET /carry-in-services keeps its legacy full array.
 */
export const SERVICE_STATUSES = ['PENDING', 'COMPLETED_NOT_COLLECTED', 'COMPLETED_AND_COLLECTED'] as const;
const SORT_FIELDS = { customer: 'customerName', phone: 'phone', category: 'category', description: 'serviceDescription', status: 'status', users: 'createdBy' } as const;
const USER_FIELDS = { CREATED_BY: 'createdBy', COMPLETED_BY: 'completedBy', DELIVERED_BY: 'deliveredBy' } as const;
const DATE_FIELDS = ['createdAt', 'completedAt', 'deliveredAt'] as const;
export const MAX_SERVICE_PAGE = 100;

export type ServiceListQuery = {
    rowsOnly?: boolean; compact?: boolean; idsOnly?: boolean;
    limit: number; offset: number; q?: string; status?: string; category?: string;
    userField?: typeof USER_FIELDS[keyof typeof USER_FIELDS]; user?: string;
    dateField?: typeof DATE_FIELDS[number]; from?: Date; to?: Date;
    sort?: keyof typeof SORT_FIELDS; dir: 'asc' | 'desc';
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

export function parseServiceListQuery(query: Record<string, unknown>): ServiceListQuery {
    const status = single(query.status, 'status');
    if (status && status !== 'ALL_STATUS' && !(SERVICE_STATUSES as readonly string[]).includes(status)) throw new InputError('Invalid status');
    const sort = single(query.sort, 'sort');
    if (sort && !(sort in SORT_FIELDS)) throw new InputError('Invalid sort');
    const dir = single(query.dir, 'dir') ?? 'desc';
    if (dir !== 'asc' && dir !== 'desc') throw new InputError('Invalid dir');
    const userType = single(query.userType, 'userType');
    if (userType && userType !== 'ALL_USERS' && !(userType in USER_FIELDS)) throw new InputError('Invalid userType');
    const user = single(query.user, 'user');
    const dateField = single(query.dateField, 'dateField');
    if (dateField && !(DATE_FIELDS as readonly string[]).includes(dateField)) throw new InputError('Invalid dateField');
    const from = instant(query.from, 'from');
    const to = instant(query.to, 'to');
    const category = single(query.category, 'category');
    const q = single(query.q, 'q')?.trim();
    const result: ServiceListQuery = { limit: integer(query.limit, 'limit', 1, MAX_SERVICE_PAGE, 50), offset: integer(query.offset, 'offset', 0, 1_000_000, 0), dir };
    if (q) result.q = q;
    if (status && status !== 'ALL_STATUS') result.status = status;
    if (category && category !== 'ALL_CATEGORIES') result.category = category;
    // Same rule as the page: a user filter applies only when both a type and a user are chosen.
    if (userType && userType !== 'ALL_USERS' && user && user !== 'ALL') { result.userField = USER_FIELDS[userType as keyof typeof USER_FIELDS]; result.user = user; }
    // Same rule as the page: the date filter applies only when field, start and end are all set.
    if (dateField && from && to) { result.dateField = dateField as ServiceListQuery['dateField'] & string; result.from = from; result.to = to; }
    if (sort) result.sort = sort as keyof typeof SORT_FIELDS;
    if (single(query.rowsOnly, 'rowsOnly') === '1') result.rowsOnly = true;
    // compact: the number of delivered tickets instead of all their ids; idsOnly: just those ids ("select all").
    if (single(query.compact, 'compact') === '1') result.compact = true;
    if (single(query.idsOnly, 'idsOnly') === '1') result.idsOnly = true;
    return result;
}

export function serviceWhere(query: ServiceListQuery): Prisma.CarryInServiceWhereInput {
    const where: Prisma.CarryInServiceWhereInput = {};
    const and: Prisma.CarryInServiceWhereInput[] = [];
    if (query.q) {
        const contains = { contains: query.q, mode: 'insensitive' as const };
        and.push({ OR: [{ customerName: contains }, { phone: contains }, { category: contains }, { serviceDescription: contains }] });
    }
    if (query.status) where.status = query.status;
    if (query.category) where.category = query.category;
    if (query.userField && query.user) and.push({ [query.userField]: query.user });
    if (query.dateField && query.from && query.to) and.push({ [query.dateField]: { gte: query.from, lte: query.to } });
    if (and.length) where.AND = and;
    return where;
}

function orderBy(sort: ServiceListQuery['sort'], dir: 'asc' | 'desc'): Prisma.CarryInServiceOrderByWithRelationInput[] {
    if (!sort) return [{ createdAt: 'desc' }, { id: 'desc' }];
    const field = SORT_FIELDS[sort];
    // Missing text sorts as '' (first ascending), as with localeCompare in the page; ties break on id.
    return field === 'serviceDescription'
        ? [{ serviceDescription: { sort: dir, nulls: dir === 'asc' ? 'first' : 'last' } }, { id: dir }]
        : [{ [field]: dir } as Prisma.CarryInServiceOrderByWithRelationInput, { id: dir }];
}

/**
 * Workshop charts (`GET /carry-in-services?view=insights&from=&to=`): every ticket received or repaired in the range, or
 * waiting for pickup, with only the fields the charts read. One statement; PostgreSQL builds the JSON (see listCallInsights).
 */
export const SERVICE_INSIGHT_FIELDS = ['status', 'createdAt', 'completedAt'] as const;
export async function listServiceInsights(prisma: PrismaClient, query: Record<string, unknown>) {
    const from = instant(query.from, 'from');
    const to = instant(query.to, 'to');
    if (!from || !to) throw new InputError('from and to are required');
    // The columns hold UTC without a zone; a bare Date parameter would be read in the database session's time zone.
    const range = Prisma.sql`BETWEEN (${from}::timestamptz AT TIME ZONE 'UTC') AND (${to}::timestamptz AT TIME ZONE 'UTC')`;
    const [result] = await prisma.$queryRaw<Array<{ rows: string }>>(Prisma.sql`
        SELECT coalesce(json_agg(json_build_array(status, ${isoTimestamp('createdAt')}, ${isoTimestamp('completedAt')})), '[]')::text AS rows
        FROM "CarryInService"
        WHERE status = 'COMPLETED_NOT_COLLECTED' OR "createdAt" ${range} OR "completedAt" ${range}
    `);
    return { fields: SERVICE_INSIGHT_FIELDS, rowsJson: result!.rows };
}

/** "Select all": the ids of every delivered ticket in the filtered set. */
export async function listDeliveredServiceIds(prisma: PrismaClient, query: ServiceListQuery): Promise<number[]> {
    const where = { AND: [serviceWhere(query), { status: 'COMPLETED_AND_COLLECTED' }] };
    return (await prisma.carryInService.findMany({ where, select: { id: true }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] })).map(row => row.id);
}

export async function listServices(prisma: PrismaClient, query: ServiceListQuery) {
    const where = serviceWhere(query);
    // rowsOnly ("Load more"): only the next rows and the filtered total. Counters, filter lists and select-all ids
    // do not depend on the offset, and the client keeps those from the first page.
    if (query.rowsOnly) {
        const [total, items] = await Promise.all([
            prisma.carryInService.count({ where }),
            prisma.carryInService.findMany({ where, orderBy: orderBy(query.sort, query.dir), skip: query.offset, take: query.limit }),
        ]);
        return { items, total, offset: query.offset, limit: query.limit, rowsOnly: true as const };
    }
    // SQL GROUP BY (Prisma's `distinct` reads every row and de-duplicates in memory); the names are sorted below.
    const distinctUsers = (field: 'createdBy' | 'completedBy' | 'deliveredBy') =>
        prisma.carryInService.groupBy({ by: [field], ...(field === 'createdBy' ? {} : { where: { [field]: { not: null } } }) });
    const [total, items, grouped, delivered, created, completed, deliveredBy] = await Promise.all([
        prisma.carryInService.count({ where }),
        prisma.carryInService.findMany({ where, orderBy: orderBy(query.sort, query.dir), skip: query.offset, take: query.limit }),
        prisma.carryInService.groupBy({ by: ['status'], _count: { _all: true } }),
        query.compact ? prisma.carryInService.count({ where: { AND: [where, { status: 'COMPLETED_AND_COLLECTED' }] } }) : listDeliveredServiceIds(prisma, query),
        distinctUsers('createdBy'), distinctUsers('completedBy'), distinctUsers('deliveredBy'),
    ]);
    const count = (status: string) => grouped.find(g => g.status === status)?._count._all ?? 0;
    const users = new Set<string>();
    for (const row of [...created, ...completed, ...deliveredBy] as Array<Record<string, string | null>>) {
        for (const value of Object.values(row)) if (value && value !== 'Share Link') users.add(value);
    }
    return {
        items, total, offset: query.offset, limit: query.limit,
        counts: { ALL: grouped.reduce((sum, g) => sum + g._count._all, 0), PENDING: count('PENDING'), COMPLETED_NOT_COLLECTED: count('COMPLETED_NOT_COLLECTED'), COMPLETED_AND_COLLECTED: count('COMPLETED_AND_COLLECTED') },
        users: [...users].sort(),
        // "Select all" ids: delivered services in the whole filtered set (the bulk-delete request is unchanged).
        deliveredIds: typeof delivered === 'number' ? undefined : delivered,
        deliveredCount: typeof delivered === 'number' ? delivered : undefined,
    };
}
