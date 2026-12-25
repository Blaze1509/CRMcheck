import { Prisma, type PrismaClient } from '@prisma/client';
import type { SessionUser } from '../policies/authorization.js';
import { InputError } from '../validators/queryFilters.js';
import { boundedDatabaseRead } from '../utils/boundedDatabaseRead.js';
import { isoTimestamp } from './jsonRows.js';

/**
 * A01: bounded call list. Reproduces on the server what Dashboard.jsx/CallTable.jsx computed from the full list:
 * role scope (engineers see calls they created or are assigned), tab rules (role-specific PENDING/COMPLETED for
 * engineers), search, status/category/user/date filters, sort, the four counter cards (engineer variants count
 * only calls assigned to them; "today" uses the browser's day boundaries), the user dropdown, the ids "select all"
 * selects (every COMPLETED call in the filtered set) and the Profile counters. Used only when `limit` is present;
 * otherwise GET /calls keeps its legacy full array.
 */
const TABS = ['ALL', 'MY_CALLS', 'MY_TASKS', 'MY_CREATED', 'ASSIGNED_TO_ME', 'ASSIGNED_AND_PENDING', 'PENDING', 'COMPLETED'] as const;
const STATUSES = ['PENDING', 'ASSIGNED', 'VISITED', 'COMPLETED'] as const;
const USER_FIELDS = { CREATED_BY: 'createdBy', ASSIGNED_BY: 'assignedBy', ASSIGNED_TO: 'assignedTo', COMPLETED_BY: 'completedBy' } as const;
const DATE_FIELDS = ['createdAt', 'assignedAt', 'completedAt', 'lastCalledAt'] as const;
const SORT_FIELDS = { customer: 'customerName', phone: 'phone', category: 'category', problem: 'problem', status: 'status', assignment: 'createdBy', date: 'createdAt', engineerRemark: 'engineerRemark', completionRemark: 'remark' } as const;
const NULLABLE_SORT = new Set(['engineerRemark', 'remark']);
export const MAX_CALL_PAGE = 100;

export type CallListQuery = {
    rowsOnly?: boolean; compact?: boolean; idsOnly?: boolean;
    limit: number; offset: number; tab: typeof TABS[number]; q?: string; status?: string; category?: string;
    userField?: typeof USER_FIELDS[keyof typeof USER_FIELDS]; user?: string;
    dateField?: typeof DATE_FIELDS[number]; from?: Date; to?: Date;
    sort?: keyof typeof SORT_FIELDS; dir: 'asc' | 'desc'; todayFrom?: Date; todayTo?: Date;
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

export function parseCallListQuery(query: Record<string, unknown>): CallListQuery {
    const tab = single(query.tab, 'tab') ?? 'ALL';
    if (!(TABS as readonly string[]).includes(tab)) throw new InputError('Invalid tab');
    const status = single(query.status, 'status');
    if (status && status !== 'ALL_STATUS' && !(STATUSES as readonly string[]).includes(status)) throw new InputError('Invalid status');
    const userType = single(query.userType, 'userType');
    if (userType && userType !== 'ALL_USERS' && !(userType in USER_FIELDS)) throw new InputError('Invalid userType');
    const dateField = single(query.dateField, 'dateField');
    if (dateField && !(DATE_FIELDS as readonly string[]).includes(dateField)) throw new InputError('Invalid dateField');
    const sort = single(query.sort, 'sort');
    if (sort && !(sort in SORT_FIELDS)) throw new InputError('Invalid sort');
    const dir = single(query.dir, 'dir') ?? 'asc';
    if (dir !== 'asc' && dir !== 'desc') throw new InputError('Invalid dir');
    const user = single(query.user, 'user');
    const category = single(query.category, 'category');
    const q = single(query.q, 'q')?.trim();
    const from = instant(query.from, 'from');
    const to = instant(query.to, 'to');
    const todayFrom = instant(query.todayFrom, 'todayFrom');
    const todayTo = instant(query.todayTo, 'todayTo');
    const result: CallListQuery = { limit: integer(query.limit, 'limit', 1, MAX_CALL_PAGE, 50), offset: integer(query.offset, 'offset', 0, 1_000_000, 0), tab: tab as CallListQuery['tab'], dir };
    if (q) result.q = q;
    if (status && status !== 'ALL_STATUS') result.status = status;
    if (category && category !== 'ALL_CATEGORIES') result.category = category;
    if (userType && userType !== 'ALL_USERS' && user && user !== 'ALL') { result.userField = USER_FIELDS[userType as keyof typeof USER_FIELDS]; result.user = user; }
    if (dateField && from && to) { result.dateField = dateField as NonNullable<CallListQuery['dateField']>; result.from = from; result.to = to; }
    if (sort) result.sort = sort as keyof typeof SORT_FIELDS;
    if (todayFrom && todayTo) { result.todayFrom = todayFrom; result.todayTo = todayTo; }
    if (single(query.rowsOnly, 'rowsOnly') === '1') result.rowsOnly = true;
    // compact: the number of completed calls instead of all their ids; idsOnly: just those ids ("select all").
    if (single(query.compact, 'compact') === '1') result.compact = true;
    if (single(query.idsOnly, 'idsOnly') === '1') result.idsOnly = true;
    return result;
}

/**
 * HOST and ADMIN work with every call; custom roles are limited by their own permissions. Everyone else gets the calls
 * they created or were given: engineers for their work, the other roles only for the counters on their profile.
 */
const seesAllCalls = (user: SessionUser) => user.role === 'HOST' || user.role === 'ADMIN' || user.role.startsWith('custom:');
const ownCallsSql = (user: SessionUser) => seesAllCalls(user) ? Prisma.sql`TRUE` : Prisma.sql`("createdBy" = ${user.username} OR "assignedTo" = ${user.username})`;

/** Which calls a user may read. */
export function callScope(user: SessionUser): Prisma.CallWhereInput {
    return !seesAllCalls(user) ? { OR: [{ createdBy: user.username }, { assignedTo: user.username }] } : {};
}

/**
 * Dashboard overview (`GET /calls?view=insights`): the same calls the legacy full list returns (same role scope, same
 * unordered read), but only the fields the browser's computeInsights/ActivityChart read, as one array per call in
 * CALL_INSIGHT_FIELDS order. About a sixth of the legacy bytes.
 * PostgreSQL builds the JSON (`rowsJson`), so no per-row JavaScript objects are created on the event loop. Values parse
 * to exactly what the full list serializes: timestamp(3) columns hold UTC, formatted like Date#toJSON.
 */
export const CALL_INSIGHT_FIELDS = ['status', 'assignedTo', 'createdAt', 'completedAt', 'dcRequired', 'dcStatus', 'callCount', 'category', 'completedBy', 'customerName'] as const;
/** Calls created and completed longer ago than this no longer appear one by one on any chart (the longest shows 30 days). */
const SETTLED_AFTER_DAYS = 40;
export type SettledCalls = { assignedTo: string | null; category: string | null; count: number; resolved: number; resolutionDays: number };

/**
 * With `compact`, finished calls that are too old for the day charts come as totals per engineer and category
 * (`settled`), so the answer grows with recent work and not with the whole history.
 */
export async function listCallInsights(prisma: PrismaClient, user: SessionUser, compact = false) {
    const own = ownCallsSql(user);
    const before = new Date(Date.now() - SETTLED_AFTER_DAYS * 86_400_000);
    const isSettled = Prisma.sql`(status = 'COMPLETED' AND "createdAt" < (${before}::timestamptz AT TIME ZONE 'UTC')
        AND ("completedAt" IS NULL OR "completedAt" < (${before}::timestamptz AT TIME ZONE 'UTC'))
        AND NOT ("dcRequired" AND "dcStatus" IS DISTINCT FROM 'COMPLETED'))`;
    const scope = compact ? Prisma.sql`WHERE ${own} AND NOT ${isSettled}` : Prisma.sql`WHERE ${own}`;
    const readSettled = async () => compact ? boundedDatabaseRead(prisma, () => prisma.$queryRaw<SettledCalls[]>(Prisma.sql`
        SELECT "assignedTo", category, COUNT(*)::int AS count,
            COUNT(*) FILTER (WHERE "completedAt" >= "createdAt")::int AS resolved,
            coalesce(SUM(EXTRACT(EPOCH FROM "completedAt" - "createdAt")) FILTER (WHERE "completedAt" >= "createdAt"), 0)::float8 / 86400 AS "resolutionDays"
        FROM "Call" WHERE ${own} AND ${isSettled} GROUP BY "assignedTo", category
    `)) : undefined;
    const [[result], settled] = await Promise.all([boundedDatabaseRead(prisma, () => prisma.$queryRaw<Array<{ rows: string }>>(Prisma.sql`
        SELECT coalesce(json_agg(json_build_array(status, "assignedTo", ${isoTimestamp('createdAt')}, ${isoTimestamp('completedAt')},
            "dcRequired", "dcStatus", "callCount", category, "completedBy", "customerName")), '[]')::text AS rows
        FROM "Call" ${scope}
    `)), readSettled()]);
    return { fields: CALL_INSIGHT_FIELDS, rowsJson: result!.rows, settled };
}

function tabWhere(tab: CallListQuery['tab'], user: SessionUser): Prisma.CallWhereInput {
    const engineer = user.role === 'ENGINEER';
    const notCompleted = { status: { not: 'COMPLETED' } };
    switch (tab) {
        case 'MY_CALLS': case 'MY_CREATED': return { createdBy: user.username };
        case 'MY_TASKS': case 'ASSIGNED_TO_ME': return { assignedTo: user.username };
        // `call.assignedTo && …`: assigned means a non-empty assignee.
        case 'ASSIGNED_AND_PENDING': return { AND: [{ assignedTo: { not: null } }, { assignedTo: { not: '' } }, notCompleted] };
        case 'PENDING': return engineer ? { assignedTo: user.username, ...notCompleted } : { OR: [{ assignedTo: null }, { assignedTo: '' }], ...notCompleted };
        case 'COMPLETED': return engineer ? { assignedTo: user.username, status: 'COMPLETED' } : { status: 'COMPLETED' };
        default: return {};
    }
}

export function callWhere(user: SessionUser, query: CallListQuery): Prisma.CallWhereInput {
    const and: Prisma.CallWhereInput[] = [callScope(user), tabWhere(query.tab, user)];
    if (query.q) {
        const contains = { contains: query.q, mode: 'insensitive' as const };
        and.push({ OR: [{ customerName: contains }, { phone: contains }, { category: contains }, { problem: contains }] });
    }
    if (query.status) and.push({ status: query.status });
    if (query.category) and.push({ category: query.category });
    if (query.userField && query.user) and.push({ [query.userField]: query.user });
    if (query.dateField && query.from && query.to) and.push({ [query.dateField]: { gte: query.from, lte: query.to } });
    return { AND: and };
}

function orderBy(sort: CallListQuery['sort'], dir: 'asc' | 'desc'): Prisma.CallOrderByWithRelationInput[] {
    // Legacy GET /calls has no ORDER BY (rows come back in storage order, which follows insertion); id ascending is
    // the deterministic equivalent. Sorted views break ties on id; missing text sorts as '' (first ascending).
    if (!sort) return [{ id: 'asc' }];
    const field = SORT_FIELDS[sort];
    if (NULLABLE_SORT.has(field)) return [{ [field]: { sort: dir, nulls: dir === 'asc' ? 'first' : 'last' } } as Prisma.CallOrderByWithRelationInput, { id: dir }];
    return [{ [field]: dir } as Prisma.CallOrderByWithRelationInput, { id: dir }];
}

/** "Select all": the ids of every COMPLETED call in the filtered set. */
export async function listCompletedCallIds(prisma: PrismaClient, user: SessionUser, query: CallListQuery): Promise<number[]> {
    const where = { AND: [callWhere(user, query), { status: 'COMPLETED' }] };
    return (await boundedDatabaseRead(prisma, () => prisma.call.findMany({ where, select: { id: true }, orderBy: { id: 'asc' } }))).map(row => row.id);
}

export async function listCalls(prisma: PrismaClient, user: SessionUser, query: CallListQuery) {
    const scope = callScope(user);
    const where = callWhere(user, query);
    const run = <T>(operation: () => PromiseLike<T>) => boundedDatabaseRead(prisma, operation);
    const distinctUsers = (field: 'createdBy' | 'assignedBy' | 'completedBy') =>
        run(() => prisma.call.groupBy({ where: field === 'createdBy' ? scope : { AND: [scope, { [field]: { not: null } }] }, by: [field] }));
    const engineer = user.role === 'ENGINEER';
    const sqlScope = ownCallsSql(user);
    const cardScope = engineer ? Prisma.sql`"assignedTo" = ${user.username}` : Prisma.sql`TRUE`;
    const today = query.todayFrom && query.todayTo ? Prisma.sql`"createdAt" >= ${query.todayFrom} AND "createdAt" < ${query.todayTo}` : Prisma.sql`FALSE`;
    const completedWhere = { AND: [where, { status: 'COMPLETED' }] };
    // rowsOnly ("Load more"): only the next rows and the filtered total. Counters, filter lists and select-all ids
    // do not depend on the offset, and the client keeps those from the first page.
    if (query.rowsOnly) {
        const [total, items] = await Promise.all([
            run(() => prisma.call.count({ where })),
            run(() => prisma.call.findMany({ where, orderBy: orderBy(query.sort, query.dir), skip: query.offset, take: query.limit })),
        ]);
        return { items, total, offset: query.offset, limit: query.limit, rowsOnly: true as const };
    }
    type Counts = { scopeTotal: number; total: number; today: number; pending: number; completed: number; mineCreated: number; mineAssigned: number; mineCompleted: number; minePending: number };
    const [total, items, completed, aggregate, created, assignedBy, completedBy] = await Promise.all([
        run(() => prisma.call.count({ where })),
        run(() => prisma.call.findMany({ where, orderBy: orderBy(query.sort, query.dir), skip: query.offset, take: query.limit })),
        query.compact ? run(() => prisma.call.count({ where: completedWhere })) : listCompletedCallIds(prisma, user, query),
        run(() => prisma.$queryRaw<Counts[]>(Prisma.sql`
            SELECT COUNT(*)::int AS "scopeTotal",
                COUNT(*) FILTER (WHERE ${cardScope})::int AS total,
                COUNT(*) FILTER (WHERE ${cardScope} AND ${today})::int AS today,
                COUNT(*) FILTER (WHERE ${cardScope} AND status IN ('PENDING', 'ASSIGNED', 'VISITED'))::int AS pending,
                COUNT(*) FILTER (WHERE ${cardScope} AND status = 'COMPLETED')::int AS completed,
                COUNT(*) FILTER (WHERE "createdBy" = ${user.username})::int AS "mineCreated",
                COUNT(*) FILTER (WHERE "assignedTo" = ${user.username})::int AS "mineAssigned",
                COUNT(*) FILTER (WHERE "assignedTo" = ${user.username} AND status = 'COMPLETED')::int AS "mineCompleted",
                COUNT(*) FILTER (WHERE "assignedTo" = ${user.username} AND status <> 'COMPLETED')::int AS "minePending"
            FROM "Call" WHERE ${sqlScope}
        `)),
        distinctUsers('createdBy'), distinctUsers('assignedBy'), distinctUsers('completedBy'),
    ]);
    const counters = aggregate[0]!;
    const users = new Set<string>();
    for (const row of created) if (row.createdBy && row.createdBy !== 'Share Link') users.add(row.createdBy);
    for (const row of assignedBy) if (row.assignedBy && row.assignedBy !== 'Share Link') users.add(row.assignedBy);
    for (const row of completedBy) if (row.completedBy && row.completedBy !== 'Share Link') users.add(row.completedBy);
    return {
        items, total, offset: query.offset, limit: query.limit,
        // Dashboard cards: engineers count only calls assigned to them; others count every call in scope.
        counters: { total: counters.total, today: counters.today, pending: counters.pending, completed: counters.completed },
        users: [...users].sort(),
        completedIds: typeof completed === 'number' ? undefined : completed,
        completedCount: typeof completed === 'number' ? completed : undefined,
        scopeTotal: counters.scopeTotal,
        // Profile page cards (previously computed from whatever list Dashboard had loaded).
        mine: { created: counters.mineCreated, assigned: counters.mineAssigned, completed: counters.mineCompleted, pending: counters.minePending },
    };
}

/**
 * A01: bounded DC list (calls with dcRequired). Same rules as DCPage.jsx: tab PENDING/COMPLETED on dcStatus,
 * search on customer name/phone/email, counters over every DC call, legacy order (completedAt desc, nulls first as
 * PostgreSQL orders them) with an id tiebreak.
 */
export function parseDcListQuery(query: Record<string, unknown>) {
    const tab = single(query.tab, 'tab') ?? 'ALL';
    if (!['ALL', 'PENDING', 'COMPLETED'].includes(tab)) throw new InputError('Invalid tab');
    const q = single(query.q, 'q')?.trim();
    return { limit: integer(query.limit, 'limit', 1, MAX_CALL_PAGE, 50), offset: integer(query.offset, 'offset', 0, 1_000_000, 0), tab, ...(q ? { q } : {}) } as { limit: number; offset: number; tab: string; q?: string };
}

export async function listDcCalls(prisma: PrismaClient, query: ReturnType<typeof parseDcListQuery>) {
    const and: Prisma.CallWhereInput[] = [{ dcRequired: true }];
    if (query.tab !== 'ALL') and.push({ dcStatus: query.tab });
    if (query.q) {
        const contains = { contains: query.q, mode: 'insensitive' as const };
        and.push({ OR: [{ customerName: contains }, { phone: contains }, { email: contains }] });
    }
    const where = { AND: and };
    const [total, items, grouped] = await Promise.all([
        prisma.call.count({ where }),
        prisma.call.findMany({ where, orderBy: [{ completedAt: { sort: 'desc', nulls: 'first' } }, { id: 'desc' }], skip: query.offset, take: query.limit }),
        prisma.call.groupBy({ by: ['dcStatus'], where: { dcRequired: true }, _count: { _all: true } }),
    ]);
    const count = (status: string) => grouped.find(g => g.dcStatus === status)?._count._all ?? 0;
    return { items, total, offset: query.offset, limit: query.limit, counts: { ALL: grouped.reduce((sum, g) => sum + g._count._all, 0), PENDING: count('PENDING'), COMPLETED: count('COMPLETED') } };
}
