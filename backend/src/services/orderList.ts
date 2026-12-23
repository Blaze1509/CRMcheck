import type { Prisma, PrismaClient } from '@prisma/client';
import { orderScope, type SessionUser } from '../policies/authorization.js';
import { InputError, parseDateRange } from '../validators/queryFilters.js';

/**
 * A01: bounded order list. Reproduces, on the server, exactly what OrdersPage computes in the browser from the full
 * list (filters, search, status stats, creator list, sort), and returns one page of rows. Used only when the request
 * carries `limit`; without it GET /orders keeps its legacy full-array response (exports, older clients).
 */
export const ORDER_STATUSES = ['PENDING', 'ON_HOLD', 'BILLED', 'COMPLETED', 'CANCELLED'] as const;
const PERSONAL_ORDER_ROLES = ['SALES_EXECUTIVE', 'COMPANY_PAYROLL'];
const SORT_KEYS = ['date', 'firm', 'remark', 'calledBy', 'status', 'createdBy'] as const;
export const MAX_ORDER_PAGE = 100;

export type OrderListQuery = {
    rowsOnly?: boolean;
    limit: number; offset: number; status?: string; createdBy?: string; q?: string;
    sort?: typeof SORT_KEYS[number]; dir: 'asc' | 'desc'; startDate?: string; endDate?: string;
};

const single = (value: unknown, name: string) => {
    if (value === undefined || value === '') return undefined;
    if (typeof value !== 'string') throw new InputError(`Invalid ${name}`);
    return value;
};
const integer = (value: unknown, name: string, min: number, max: number, fallback: number) => {
    const text = single(value, name);
    if (text === undefined) return fallback;
    if (!/^\d+$/.test(text)) throw new InputError(`Invalid ${name}`);
    const parsed = Number(text);
    if (parsed < min || parsed > max) throw new InputError(`Invalid ${name}`);
    return parsed;
};

export function parseOrderListQuery(query: Record<string, unknown>): OrderListQuery {
    const status = single(query.status, 'status');
    if (status && status !== 'ALL' && !(ORDER_STATUSES as readonly string[]).includes(status)) throw new InputError('Invalid order status');
    const sort = single(query.sort, 'sort');
    if (sort && !(SORT_KEYS as readonly string[]).includes(sort)) throw new InputError('Invalid sort');
    const dir = single(query.dir, 'dir') ?? 'desc';
    if (dir !== 'asc' && dir !== 'desc') throw new InputError('Invalid dir');
    const createdBy = single(query.createdBy, 'createdBy');
    const q = single(query.q, 'q')?.trim();
    const startDate = single(query.startDate, 'startDate');
    const endDate = single(query.endDate, 'endDate');
    return {
        limit: integer(query.limit, 'limit', 1, MAX_ORDER_PAGE, 50),
        offset: integer(query.offset, 'offset', 0, 1_000_000, 0),
        ...(single(query.rowsOnly, 'rowsOnly') === '1' ? { rowsOnly: true } : {}),
        ...(status && status !== 'ALL' ? { status } : {}),
        ...(createdBy && createdBy !== 'ALL' ? { createdBy } : {}),
        ...(q ? { q } : {}),
        ...(sort ? { sort: sort as NonNullable<OrderListQuery['sort']> } : {}),
        dir,
        ...(startDate ? { startDate } : {}),
        ...(endDate ? { endDate } : {}),
    };
}

// Same rule as frontend OrderRemarkDisplay.parseOrderRemark.
export function parseOrderRemark(remark: string | null | undefined): { items: Array<{ code?: unknown; configuration?: unknown }> } | null {
    if (!remark) return null;
    try {
        const parsed = JSON.parse(remark);
        if (parsed && parsed.type === 'table' && Array.isArray(parsed.items)) return parsed;
    } catch { /* plain-text remark */ }
    return null;
}

type SearchableOrder = {
    orderRemark: string | null; calledBy: string | null; createdBy: string | null; status: string | null;
    billingRemark: string | null; billedBy: string | null; completionRemark: string | null; completedBy: string | null;
    salesEntry: { firmName: string | null; city: string | null; area: string | null; gstNo: string | null; contactPerson1Name: string | null; contactPerson1Number: string | null } | null;
    holds: Array<{ remark: string | null; heldBy: string | null }>;
};

/** Exact replica of OrdersPage's search predicate (lower-cased query, same fields, parsed-remark rule). */
export function orderMatchesSearch(order: SearchableOrder, rawQuery: string): boolean {
    const q = rawQuery.toLowerCase();
    const has = (value: string | null | undefined) => !!value && value.toLowerCase().includes(q);
    const parsed = parseOrderRemark(order.orderRemark);
    const remarkMatch = parsed
        ? parsed.items.some(item => String(item.code).toLowerCase().includes(q) || String(item.configuration).toLowerCase().includes(q))
        : has(order.orderRemark);
    return has(order.salesEntry?.firmName) || has(order.salesEntry?.city) || has(order.salesEntry?.area) || has(order.salesEntry?.gstNo) ||
        has(order.salesEntry?.contactPerson1Name) || (order.salesEntry?.contactPerson1Number?.includes(q) ?? false) ||
        remarkMatch || has(order.calledBy) || has(order.createdBy) || has(order.status) || has(order.billingRemark) ||
        has(order.billedBy) || has(order.completionRemark) || has(order.completedBy) ||
        order.holds.some(h => has(h.remark) || has(h.heldBy));
}

const LIST_SALES_ENTRY = { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } } as const;

function orderBy(sort: OrderListQuery['sort'], dir: 'asc' | 'desc'): Prisma.OrderOrderByWithRelationInput[] {
    // Empty values sort first ascending, as '' does with localeCompare in the page. Database collation may order
    // letter case differently from localeCompare; ties always break on id for a deterministic page boundary.
    const nulls = dir === 'asc' ? 'first' : 'last';
    switch (sort) {
        case 'firm': return [{ salesEntry: { firmName: dir } }, { id: dir }];
        case 'remark': return [{ orderRemark: dir }, { id: dir }];
        case 'calledBy': return [{ calledBy: { sort: dir, nulls } }, { id: dir }];
        case 'status': return [{ status: dir }, { id: dir }];
        case 'createdBy': return [{ createdBy: dir }, { id: dir }];
        case 'date': return [{ createdAt: dir }, { id: dir }];
        default: return [{ createdAt: 'desc' }, { id: 'desc' }];
    }
}

export async function listOrders(prisma: PrismaClient, user: SessionUser, query: OrderListQuery) {
    const base: Prisma.OrderWhereInput = { ...orderScope(user), createdAt: parseDateRange(query.startDate, query.endDate) };
    // The page additionally hides other creators' orders from personal roles; keep that exact rule.
    if (PERSONAL_ORDER_ROLES.includes(user.role)) base.createdBy = user.username;
    const filtered: Prisma.OrderWhereInput = { ...base, ...(query.status ? { status: query.status } : {}), ...(query.createdBy ? { createdBy: query.createdBy } : {}) };

    let where: Prisma.OrderWhereInput = filtered;
    if (query.q) {
        const contains = { contains: query.q, mode: 'insensitive' as const };
        // Database prefilter is a superset of the exact predicate; the exact rule is applied below. A query containing
        // characters JSON escapes cannot be prefiltered on the stored remark text, so those searches scan the scope.
        const remarkCondition: Prisma.OrderWhereInput[] = /["\\\u0000-\u001f]/.test(query.q) ? [{}] : [{ orderRemark: contains }];
        const candidates = await prisma.order.findMany({
            where: { AND: [filtered, { OR: [
                { salesEntry: { OR: [{ firmName: contains }, { city: contains }, { area: contains }, { gstNo: contains }, { contactPerson1Name: contains }, { contactPerson1Number: { contains: query.q.toLowerCase() } }] } },
                ...remarkCondition,
                { calledBy: contains }, { createdBy: contains }, { status: contains }, { billingRemark: contains },
                { billedBy: contains }, { completionRemark: contains }, { completedBy: contains },
                { holds: { some: { OR: [{ remark: contains }, { heldBy: contains }] } } },
            ] }] },
            select: {
                id: true, orderRemark: true, calledBy: true, createdBy: true, status: true, billingRemark: true, billedBy: true,
                completionRemark: true, completedBy: true, salesEntry: LIST_SALES_ENTRY, holds: { select: { remark: true, heldBy: true } },
            },
        });
        where = { id: { in: candidates.filter(order => orderMatchesSearch(order, query.q!)).map(order => order.id) } };
    }

    // rowsOnly ("Load more"): only the next rows and the filtered total. Counters, filter lists and select-all ids
    // do not depend on the offset, and the client keeps those from the first page.
    const pageArgs = {
        where,
        include: { salesEntry: LIST_SALES_ENTRY, holds: { orderBy: { heldAt: 'asc' as const } } },
        orderBy: orderBy(query.sort, query.dir),
        skip: query.offset,
        take: query.limit,
    };
    if (query.rowsOnly) {
        const [total, items] = await Promise.all([prisma.order.count({ where }), prisma.order.findMany(pageArgs)]);
        return { items, total, offset: query.offset, limit: query.limit, rowsOnly: true as const };
    }
    const [total, grouped, creators, items, scopeTotal] = await Promise.all([
        prisma.order.count({ where }),
        prisma.order.groupBy({ by: ['status'], where, _count: { _all: true } }),
        // SQL GROUP BY in the same order (Prisma's `distinct` reads every row in scope and de-duplicates in memory).
        prisma.order.groupBy({ by: ['createdBy'], where: base, orderBy: { createdBy: 'asc' } }),
        prisma.order.findMany({
            where,
            include: { salesEntry: LIST_SALES_ENTRY, holds: { orderBy: { heldAt: 'asc' } } },
            orderBy: orderBy(query.sort, query.dir),
            skip: query.offset,
            take: query.limit,
        }),
        // Orders in scope and date range before status/creator/search filters (the page's "export all" count).
        prisma.order.count({ where: base }),
    ]);
    const count = (status: string) => grouped.find(g => g.status === status)?._count._all ?? 0;
    return {
        items, total, scopeTotal, offset: query.offset, limit: query.limit,
        stats: { total, pending: count('PENDING'), onHold: count('ON_HOLD'), billed: count('BILLED'), completed: count('COMPLETED'), cancelled: count('CANCELLED') },
        creators: creators.map(c => c.createdBy).filter(Boolean),
    };
}
