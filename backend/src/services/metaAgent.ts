import type { Prisma, PrismaClient } from '@prisma/client';
import { ORDER_READ_ROLES } from '../constants/roles.js';
import { orderScope, type SessionUser } from '../policies/authorization.js';
import { callScope } from './callList.js';
import { parseOrderRemark } from './orderList.js';

/**
 * Read-only queries for the WhatsApp assistant (META bridge). Every operation mirrors what the same user can see on
 * the website: page access by role (App.jsx/Navbar.jsx) or custom-role "View" permission, and the record scope the
 * website applies (engineers: own calls; personal order roles: own orders; brand-based access: own brand).
 * Results are small (at most 10 rows), field-allowlisted and truncated. Nothing here writes.
 */

const ALL_ROLES = ['HOST', 'ADMIN', 'ENGINEER', 'SALES_EXECUTIVE', 'SALES_ADMIN', 'TALLY_CALLER', 'ACCOUNTANT', 'COMPANY_PAYROLL', 'COMPANY_BASED_ACCESS'];
const BUILT_IN_PAGES: Record<string, string[]> = {
    Dashboard: ['HOST', 'ADMIN', 'ENGINEER'],
    Challans: ['HOST', 'ADMIN'],
    'Carry-in service': ['HOST', 'ADMIN', 'ENGINEER'],
    Orders: ORDER_READ_ROLES,
    'Sales dashboard': ['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN'],
    Profile: ALL_ROLES,
    'Team & access': ['HOST'],
    'Engineer performance': ['HOST'],
    Customers: ['HOST'],
    Categories: ['HOST'],
    Brands: ['HOST'],
    Locations: ['HOST'],
    Configuration: ['HOST'],
};
/** Pages a custom role can be granted in the Configuration page (Configuration itself stays HOST-only). */
const CUSTOM_PAGES = Object.keys(BUILT_IN_PAGES).filter(page => page !== 'Configuration');
/** Mirrors the guard for GET /sales-logs/full (cross-firm logs with remarks). */
const FULL_SALES_LOG_ROLES = ['HOST', 'SALES_ADMIN'];
const PERSONAL_ORDER_ROLES = ['SALES_EXECUTIVE', 'COMPANY_PAYROLL'];

export class AgentQueryError extends Error {
    constructor(readonly status: 400 | 403 | 404, message: string) { super(message); }
}

/** Website pages the user can open, by built-in role or by the custom role's current "View" permissions. */
export function visiblePages(role: string, permissions: Record<string, unknown> = {}): string[] {
    if (role.startsWith('custom:')) {
        const granted = CUSTOM_PAGES.filter(page => Array.isArray(permissions[page]) && (permissions[page] as unknown[]).includes('View'));
        return granted.includes('Profile') ? granted : ['Profile', ...granted];
    }
    return Object.keys(BUILT_IN_PAGES).filter(page => BUILT_IN_PAGES[page]!.includes(role));
}

// ---- argument validation (the model's tool arguments are untrusted input) ----

type Args = Record<string, unknown>;
const text = (args: Args, name: string, max = 100) => {
    const value = args[name];
    if (value === undefined || value === null || value === '') return undefined;
    if (typeof value !== 'string' || value.length > max) throw new AgentQueryError(400, `Invalid ${name}`);
    return value.trim() || undefined;
};
const choice = <T extends string>(args: Args, name: string, values: readonly T[]) => {
    const value = text(args, name, 40)?.toUpperCase();
    if (value === undefined) return undefined;
    if (!(values as readonly string[]).includes(value)) throw new AgentQueryError(400, `Invalid ${name}`);
    return value as T;
};
const id = (args: Args, name: string) => {
    const value = args[name];
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1 || value > 2147483647) throw new AgentQueryError(400, `Invalid ${name}`);
    return value;
};
const limit = (args: Args) => {
    const value = args.limit;
    if (value === undefined || value === null) return 5;
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 10) throw new AgentQueryError(400, 'Invalid limit');
    return value;
};
/** A YYYY-MM-DD calendar day in India time, as [start, end]. */
const day = (args: Args, name: string, edge: 'start' | 'end') => {
    const value = text(args, name, 10);
    if (value === undefined) return undefined;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new AgentQueryError(400, `Invalid ${name}`);
    const date = new Date(`${value}T${edge === 'start' ? '00:00:00.000' : '23:59:59.999'}+05:30`);
    if (Number.isNaN(date.getTime())) throw new AgentQueryError(400, `Invalid ${name}`);
    return date;
};
const range = (args: Args, from: string, to: string) => {
    const gte = day(args, from, 'start'), lte = day(args, to, 'end');
    return gte || lte ? { ...(gte ? { gte } : {}), ...(lte ? { lte } : {}) } : undefined;
};
const contains = (value: string) => ({ contains: value, mode: 'insensitive' as const });
const clip = (value: unknown, max = 160) => {
    if (value === null || value === undefined) return value;
    const textValue = String(value);
    return textValue.length > max ? textValue.slice(0, max - 1) + '…' : textValue;
};

function requirePage(pages: string[], page: string) {
    if (!pages.includes(page)) throw new AgentQueryError(403, `No access to ${page}`);
}

// ---- calls ----

const CALL_STATUSES = ['PENDING', 'ASSIGNED', 'VISITED', 'COMPLETED', 'OPEN'] as const;

function callFilters(user: SessionUser, pages: string[], args: Args): Prisma.CallWhereInput {
    const and: Prisma.CallWhereInput[] = [callScope(user)];
    const status = choice(args, 'status', CALL_STATUSES);
    if (status === 'OPEN') and.push({ status: { not: 'COMPLETED' } });
    else if (status) and.push({ status });
    const assigned = text(args, 'assignedTo', 50);
    if (assigned?.toLowerCase() === 'me') and.push({ assignedTo: user.username });
    else if (assigned?.toLowerCase() === 'unassigned') and.push({ OR: [{ assignedTo: null }, { assignedTo: '' }] });
    else if (assigned) and.push({ assignedTo: { equals: assigned, mode: 'insensitive' } });
    if (args.createdByMe === true) and.push({ createdBy: user.username });
    const search = text(args, 'search');
    if (search) and.push({ OR: [{ customerName: contains(search) }, { phone: { contains: search } }, { category: contains(search) }, { problem: contains(search) }, { address: contains(search) }] });
    const category = text(args, 'category', 80);
    if (category) and.push({ category: contains(category) });
    const created = range(args, 'createdFrom', 'createdTo');
    if (created) and.push({ createdAt: created });
    const completed = range(args, 'completedFrom', 'completedTo');
    if (completed) and.push({ completedAt: completed });
    const dc = choice(args, 'dcStatus', ['PENDING', 'COMPLETED'] as const);
    if (dc) {
        requirePage(pages, 'Challans');
        and.push({ dcRequired: true, dcStatus: dc });
    }
    return { AND: and };
}

async function searchCalls(prisma: PrismaClient, user: SessionUser, pages: string[], args: Args) {
    requirePage(pages, 'Dashboard');
    const where = callFilters(user, pages, args);
    const [rows, total] = await Promise.all([
        prisma.call.findMany({
            where, take: limit(args), orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            select: { id: true, status: true, category: true, customerName: true, phone: true, problem: true, assignedTo: true, createdAt: true, completedAt: true, dcRequired: true, dcStatus: true, callCount: true },
        }),
        prisma.call.count({ where }),
    ]);
    return { total, shown: rows.length, calls: rows.map(row => ({ ...row, problem: clip(row.problem, 120) })) };
}

async function summarizeCalls(prisma: PrismaClient, user: SessionUser, pages: string[], args: Args) {
    requirePage(pages, 'Dashboard');
    const where = callFilters(user, pages, { ...args, status: undefined, dcStatus: undefined });
    const groups = await prisma.call.groupBy({ by: ['status'], where, _count: { _all: true } });
    const byStatus = Object.fromEntries(groups.map(group => [group.status, group._count._all]));
    const total = groups.reduce((sum, group) => sum + group._count._all, 0);
    const result: Record<string, unknown> = { total, open: total - (byStatus.COMPLETED ?? 0), byStatus };
    if (pages.includes('Challans')) {
        result.dcPending = await prisma.call.count({ where: { AND: [where, { dcRequired: true, dcStatus: 'PENDING' }] } });
    }
    return result;
}

async function callDetails(prisma: PrismaClient, user: SessionUser, pages: string[], args: Args) {
    requirePage(pages, 'Dashboard');
    const callId = id(args, 'callId');
    const challans = pages.includes('Challans');
    const call = await prisma.call.findFirst({
        where: { AND: [callScope(user), { id: callId }] },
        select: {
            id: true, status: true, category: true, problem: true, customerName: true, phone: true, email: true, address: true,
            createdBy: true, createdAt: true, assignedTo: true, assignedBy: true, assignedAt: true, engineerRemark: true,
            visitedAt: true, visitedBy: true, visitedRemark: true, completedAt: true, completedBy: true, remark: true,
            callCount: true, lastCalledAt: true, dcRequired: true, dcStatus: true,
            ...(challans ? { dcRemark: true, dcCompletedAt: true, dcCompletedBy: true } : {}),
        },
    });
    if (!call) throw new AgentQueryError(404, 'Call not found');
    return { ...call, problem: clip(call.problem, 500), visitedRemark: clip(call.visitedRemark, 500), remark: clip(call.remark, 300), engineerRemark: clip(call.engineerRemark, 300) };
}

// ---- carry-in (workshop) services ----

const SERVICE_STATUSES = ['PENDING', 'COMPLETED_NOT_COLLECTED', 'COMPLETED_AND_COLLECTED'] as const;

function serviceFilters(args: Args): Prisma.CarryInServiceWhereInput {
    const and: Prisma.CarryInServiceWhereInput[] = [];
    const status = choice(args, 'status', SERVICE_STATUSES);
    if (status) and.push({ status });
    const stage = choice(args, 'stage', ['CHECKED', 'WARRANTY', 'REPAIRING'] as const);
    if (stage) and.push({ status: 'PENDING', ...(stage === 'CHECKED' ? { checkedAt: { not: null } } : stage === 'WARRANTY' ? { warrantyAt: { not: null } } : { repairingAt: { not: null } }) });
    const search = text(args, 'search');
    if (search) and.push({ OR: [{ customerName: contains(search) }, { phone: { contains: search } }, { category: contains(search) }, { serviceDescription: contains(search) }] });
    const category = text(args, 'category', 80);
    if (category) and.push({ category: contains(category) });
    const created = range(args, 'createdFrom', 'createdTo');
    if (created) and.push({ createdAt: created });
    return { AND: and };
}

const stageFlags = (row: { checkedAt: Date | null; warrantyAt: Date | null; repairingAt: Date | null }) =>
    ({ checked: !!row.checkedAt, warranty: !!row.warrantyAt, repairing: !!row.repairingAt });

async function searchServices(prisma: PrismaClient, pages: string[], args: Args) {
    requirePage(pages, 'Carry-in service');
    const where = serviceFilters(args);
    const [rows, total] = await Promise.all([
        prisma.carryInService.findMany({
            where, take: limit(args), orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            select: { id: true, status: true, customerName: true, phone: true, category: true, serviceDescription: true, createdAt: true, createdBy: true, completedAt: true, deliveredAt: true, checkedAt: true, warrantyAt: true, repairingAt: true },
        }),
        prisma.carryInService.count({ where }),
    ]);
    return {
        total, shown: rows.length,
        services: rows.map(({ checkedAt, warrantyAt, repairingAt, ...row }) => ({ ...row, serviceDescription: clip(row.serviceDescription, 120), ...stageFlags({ checkedAt, warrantyAt, repairingAt }) })),
    };
}

async function summarizeServices(prisma: PrismaClient, pages: string[], args: Args) {
    requirePage(pages, 'Carry-in service');
    const groups = await prisma.carryInService.groupBy({ by: ['status'], where: serviceFilters({ ...args, status: undefined, stage: undefined }), _count: { _all: true } });
    return { total: groups.reduce((sum, group) => sum + group._count._all, 0), byStatus: Object.fromEntries(groups.map(group => [group.status, group._count._all])) };
}

async function serviceDetails(prisma: PrismaClient, pages: string[], args: Args) {
    requirePage(pages, 'Carry-in service');
    const service = await prisma.carryInService.findUnique({
        where: { id: id(args, 'serviceId') },
        select: {
            id: true, status: true, customerName: true, phone: true, email: true, address: true, category: true, serviceDescription: true,
            createdBy: true, createdAt: true, checkedAt: true, checkedBy: true, checkRemark: true, warrantyAt: true, warrantyBy: true, warrantyRemark: true,
            repairingAt: true, repairingBy: true, repairingRemark: true, completedAt: true, completedBy: true, completeRemark: true,
            deliveredAt: true, deliveredBy: true, deliverRemark: true,
        },
    });
    if (!service) throw new AgentQueryError(404, 'Service not found');
    return { ...service, serviceDescription: clip(service.serviceDescription, 500) };
}

// ---- orders ----

const ORDER_STATUSES = ['PENDING', 'ON_HOLD', 'BILLED', 'COMPLETED', 'CANCELLED'] as const;

/** Same scope as GET /orders (listOrders): orderScope plus the page's own-orders rule for personal roles. */
function orderBase(user: SessionUser): Prisma.OrderWhereInput {
    return { ...orderScope(user), ...(PERSONAL_ORDER_ROLES.includes(user.role) ? { createdBy: user.username } : {}) };
}

function orderFilters(user: SessionUser, args: Args): Prisma.OrderWhereInput {
    const and: Prisma.OrderWhereInput[] = [orderBase(user)];
    const status = choice(args, 'status', ORDER_STATUSES);
    if (status) and.push({ status });
    const search = text(args, 'search');
    if (search) and.push({ OR: [{ salesEntry: { OR: [{ firmName: contains(search) }, { city: contains(search) }, { gstNo: contains(search) }] } }, { orderRemark: contains(search) }, { brandName: contains(search) }] });
    if (args.createdByMe === true) and.push({ createdBy: user.username });
    const created = range(args, 'createdFrom', 'createdTo');
    if (created) and.push({ createdAt: created });
    return { AND: and };
}

async function searchOrders(prisma: PrismaClient, user: SessionUser, pages: string[], args: Args) {
    requirePage(pages, 'Orders');
    const where = orderFilters(user, args);
    const [rows, total] = await Promise.all([
        prisma.order.findMany({
            where, take: limit(args), orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            select: { id: true, status: true, brandName: true, createdBy: true, createdAt: true, billedAt: true, completedAt: true, salesEntry: { select: { firmName: true, city: true } } },
        }),
        prisma.order.count({ where }),
    ]);
    return { total, shown: rows.length, orders: rows };
}

async function summarizeOrders(prisma: PrismaClient, user: SessionUser, pages: string[], args: Args) {
    requirePage(pages, 'Orders');
    const groups = await prisma.order.groupBy({ by: ['status'], where: orderFilters(user, { ...args, status: undefined }), _count: { _all: true } });
    return { total: groups.reduce((sum, group) => sum + group._count._all, 0), byStatus: Object.fromEntries(groups.map(group => [group.status, group._count._all])) };
}

async function orderDetails(prisma: PrismaClient, user: SessionUser, pages: string[], args: Args) {
    requirePage(pages, 'Orders');
    const order = await prisma.order.findFirst({
        where: { AND: [orderBase(user), { id: id(args, 'orderId') }] },
        select: {
            id: true, status: true, brandName: true, orderRemark: true, calledBy: true, dispatchFrom: true, createdBy: true, createdAt: true,
            billingRemark: true, billedBy: true, billedAt: true, completionRemark: true, completedBy: true, completedAt: true,
            cancelledBy: true, cancelledAt: true,
            salesEntry: { select: { firmName: true, city: true, area: true, gstNo: true, contactPerson1Name: true, contactPerson1Number: true } },
            holds: { select: { remark: true, heldBy: true, heldAt: true }, orderBy: { heldAt: 'desc' }, take: 3 },
        },
    });
    if (!order) throw new AgentQueryError(404, 'Order not found');
    const table = parseOrderRemark(order.orderRemark);
    const items = table?.items.slice(0, 15).map(item => Object.fromEntries(Object.entries(item).map(([key, value]) => [key, clip(value, 80)])));
    const { orderRemark, ...rest } = order;
    return { ...rest, ...(items ? { items, itemCount: table!.items.length } : { orderRemark: clip(orderRemark, 500) }), holds: order.holds.map(hold => ({ ...hold, remark: clip(hold.remark, 200) })) };
}

// ---- sales firms and activity logs ----

async function searchFirms(prisma: PrismaClient, pages: string[], args: Args) {
    requirePage(pages, 'Sales dashboard');
    const and: Prisma.SalesEntryWhereInput[] = [];
    const search = text(args, 'search');
    if (search) and.push({ OR: [{ firmName: contains(search) }, { gstNo: contains(search) }, { contactPerson1Name: contains(search) }, { contactPerson1Number: { contains: search } }, { area: contains(search) }] });
    const city = text(args, 'city', 80);
    if (city) and.push({ city: contains(city) });
    const where = { AND: and };
    const [rows, total] = await Promise.all([
        prisma.salesEntry.findMany({
            where, take: limit(args), orderBy: [{ firmName: 'asc' }, { id: 'asc' }],
            select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true, lastActivityDate: true, reminderDate: true, createdBy: true },
        }),
        prisma.salesEntry.count({ where }),
    ]);
    return { total, shown: rows.length, firms: rows };
}

const logFields = { id: true, logType: true, callType: true, remark: true, loggedBy: true, loggedAt: true, latitude: true } as const;
type LogRow = { id: number; logType: string; callType: string | null; remark: string | null; loggedBy: string; loggedAt: Date; latitude: number | null };
const logView = (log: LogRow, withRemark: boolean) => {
    const { latitude, remark, ...rest } = log;
    // Coordinates are never returned; only whether a visit was recorded with a location.
    return { ...rest, withLocation: latitude !== null, ...(withRemark ? { remark: clip(remark, 200) } : {}) };
};

async function firmDetails(prisma: PrismaClient, pages: string[], args: Args) {
    requirePage(pages, 'Sales dashboard');
    const firm = await prisma.salesEntry.findUnique({
        where: { id: id(args, 'firmId') },
        select: {
            id: true, firmName: true, gstNo: true, address: true, landmark: true, area: true, city: true, pincode: true, email: true,
            contactPerson1Name: true, contactPerson1Number: true, contactPerson2Name: true, contactPerson2Number: true,
            accountContactName: true, accountContactNumber: true, whatsappNumber: true, createdBy: true, createdAt: true,
            lastActivityDate: true, reminderDate: true, delayCount: true,
            logs: { select: logFields, orderBy: [{ loggedAt: 'desc' }, { id: 'desc' }], take: 5 },
        },
    });
    if (!firm) throw new AgentQueryError(404, 'Firm not found');
    return { ...firm, logs: firm.logs.map(log => logView(log, true)) };
}

async function salesLogs(prisma: PrismaClient, user: SessionUser, pages: string[], permissions: Record<string, unknown>, args: Args) {
    requirePage(pages, 'Sales dashboard');
    const and: Prisma.SalesLogWhereInput[] = [];
    const firmId = args.firmId === undefined || args.firmId === null ? undefined : id(args, 'firmId');
    if (firmId) and.push({ salesEntryId: firmId });
    const by = text(args, 'loggedBy', 50);
    if (by) and.push({ loggedBy: by.toLowerCase() === 'me' ? user.username : { equals: by, mode: 'insensitive' } });
    const type = choice(args, 'logType', ['VISIT', 'CALL'] as const);
    if (type) and.push({ logType: type });
    const logged = range(args, 'from', 'to');
    if (logged) and.push({ loggedAt: logged });
    const where = { AND: and };
    // Remarks across firms are the website's full log export (HOST/SALES_ADMIN, or custom Sales dashboard Export);
    // within one firm they are on the firm's own page.
    const exportAllowed = FULL_SALES_LOG_ROLES.includes(user.role) ||
        (user.role.startsWith('custom:') && Array.isArray(permissions['Sales dashboard']) && (permissions['Sales dashboard'] as unknown[]).includes('Export'));
    const withRemark = firmId !== undefined || exportAllowed;
    const [rows, total] = await Promise.all([
        prisma.salesLog.findMany({ where, take: limit(args), orderBy: [{ loggedAt: 'desc' }, { id: 'desc' }], select: { ...logFields, salesEntry: { select: { id: true, firmName: true } } } }),
        prisma.salesLog.count({ where }),
    ]);
    return { total, shown: rows.length, logs: rows.map(({ salesEntry, ...log }) => ({ ...logView(log, withRemark), firm: salesEntry })) };
}

export const AGENT_OPERATIONS = [
    'searchCalls', 'summarizeCalls', 'callDetails', 'searchServices', 'summarizeServices', 'serviceDetails',
    'searchOrders', 'summarizeOrders', 'orderDetails', 'searchFirms', 'firmDetails', 'salesLogs',
] as const;
export type AgentOperation = typeof AGENT_OPERATIONS[number];

export function isAgentOperation(value: unknown): value is AgentOperation {
    return typeof value === 'string' && (AGENT_OPERATIONS as readonly string[]).includes(value);
}

export async function runAgentQuery(prisma: PrismaClient, user: SessionUser, permissions: Record<string, unknown>, operation: AgentOperation, rawArgs: unknown) {
    if (rawArgs !== undefined && (rawArgs === null || typeof rawArgs !== 'object' || Array.isArray(rawArgs))) throw new AgentQueryError(400, 'Invalid arguments');
    const args = (rawArgs ?? {}) as Args;
    const pages = visiblePages(user.role, permissions);
    switch (operation) {
        case 'searchCalls': return searchCalls(prisma, user, pages, args);
        case 'summarizeCalls': return summarizeCalls(prisma, user, pages, args);
        case 'callDetails': return callDetails(prisma, user, pages, args);
        case 'searchServices': return searchServices(prisma, pages, args);
        case 'summarizeServices': return summarizeServices(prisma, pages, args);
        case 'serviceDetails': return serviceDetails(prisma, pages, args);
        case 'searchOrders': return searchOrders(prisma, user, pages, args);
        case 'summarizeOrders': return summarizeOrders(prisma, user, pages, args);
        case 'orderDetails': return orderDetails(prisma, user, pages, args);
        case 'searchFirms': return searchFirms(prisma, pages, args);
        case 'firmDetails': return firmDetails(prisma, pages, args);
        case 'salesLogs': return salesLogs(prisma, user, pages, permissions, args);
    }
}
