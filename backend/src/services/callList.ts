import type { Prisma, PrismaClient } from '@prisma/client';
import type { SessionUser } from '../policies/authorization.js';
import { InputError } from '../validators/queryFilters.js';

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
const USER_FIELDS = { CREATED_BY: 'createdBy', ASSIGNED_BY: 'assignedBy', COMPLETED_BY: 'completedBy' } as const;
const DATE_FIELDS = ['createdAt', 'assignedAt', 'completedAt', 'lastCalledAt'] as const;
const SORT_FIELDS = { customer: 'customerName', phone: 'phone', category: 'category', problem: 'problem', status: 'status', assignment: 'createdBy', date: 'createdAt', engineerRemark: 'engineerRemark', completionRemark: 'remark' } as const;
const NULLABLE_SORT = new Set(['engineerRemark', 'remark']);
export const MAX_CALL_PAGE = 100;

export type CallListQuery = {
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
    return result;
}

/** Same scope as the legacy GET /calls handler. */
export function callScope(user: SessionUser): Prisma.CallWhereInput {
    return user.role === 'ENGINEER' ? { OR: [{ createdBy: user.username }, { assignedTo: user.username }] } : {};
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

export async function listCalls(prisma: PrismaClient, user: SessionUser, query: CallListQuery) {
    const scope = callScope(user);
    const where = callWhere(user, query);
    const mine = user.role === 'ENGINEER' ? { assignedTo: user.username } : {};
    const count = (extra: Prisma.CallWhereInput) => prisma.call.count({ where: { AND: [scope, mine, extra] } });
    const distinctUsers = (field: 'createdBy' | 'assignedBy' | 'completedBy') =>
        prisma.call.findMany({ where: field === 'createdBy' ? scope : { AND: [scope, { [field]: { not: null } }] }, distinct: [field], select: { [field]: true } });
    const [total, items, completed, cardTotal, cardToday, cardPending, cardCompleted, created, assignedBy, completedBy, profile] = await Promise.all([
        prisma.call.count({ where }),
        prisma.call.findMany({ where, orderBy: orderBy(query.sort, query.dir), skip: query.offset, take: query.limit }),
        prisma.call.findMany({ where: { AND: [where, { status: 'COMPLETED' }] }, select: { id: true }, orderBy: { id: 'asc' } }),
        count({}),
        query.todayFrom && query.todayTo ? count({ createdAt: { gte: query.todayFrom, lt: query.todayTo } }) : Promise.resolve(0),
        count({ status: { in: ['PENDING', 'ASSIGNED', 'VISITED'] } }),
        count({ status: 'COMPLETED' }),
        distinctUsers('createdBy'), distinctUsers('assignedBy'), distinctUsers('completedBy'),
        Promise.all([
            prisma.call.count({ where: { AND: [scope, { createdBy: user.username }] } }),
            prisma.call.count({ where: { AND: [scope, { assignedTo: user.username }] } }),
            prisma.call.count({ where: { AND: [scope, { assignedTo: user.username, status: 'COMPLETED' }] } }),
            prisma.call.count({ where: { AND: [scope, { assignedTo: user.username, status: { not: 'COMPLETED' } }] } }),
        ]),
    ]);
    const users = new Set<string>();
    for (const row of [...created, ...assignedBy, ...completedBy] as Array<Record<string, string | null>>) {
        for (const value of Object.values(row)) if (value && value !== 'Share Link') users.add(value);
    }
    return {
        items, total, offset: query.offset, limit: query.limit,
        // Dashboard cards: engineers count only calls assigned to them; others count every call in scope.
        counters: { total: cardTotal, today: cardToday, pending: cardPending, completed: cardCompleted },
        users: [...users].sort(),
        completedIds: completed.map(row => row.id),
        scopeTotal: await prisma.call.count({ where: scope }),
        // Profile page cards (previously computed from whatever list Dashboard had loaded).
        mine: { created: profile[0], assigned: profile[1], completed: profile[2], pending: profile[3] },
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
