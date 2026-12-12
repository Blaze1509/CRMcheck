import type { Prisma, PrismaClient } from '@prisma/client';
import type { SessionUser } from '../policies/authorization.js';
import { HttpError } from '../errors/HttpError.js';

function integer(value: unknown, name: string, fallback?: number): number {
    if (value === undefined && fallback !== undefined) return fallback;
    if (typeof value !== 'string' || !/^\d+$/.test(value)) throw new HttpError(400, `${name} must be an integer`);
    const result = Number(value);
    if (!Number.isSafeInteger(result) || result < 0) throw new HttpError(400, `${name} must be a safe nonnegative integer`);
    return result;
}

function included(value: unknown, name: string): boolean {
    if (value === undefined || value === 'true') return true;
    if (value === 'false') return false;
    throw new HttpError(400, `${name} must be true or false`);
}

export async function customerHistory(prisma: PrismaClient, user: SessionUser, rawId: unknown, query: Record<string, unknown>) {
    const customerId = integer(rawId, 'customerId');
    const includeCalls = included(query.includeCalls, 'includeCalls');
    const includeServices = included(query.includeServices, 'includeServices');
    const requestedLimit = integer(query.limit, 'limit', 50);
    if (!customerId || !requestedLimit) throw new HttpError(400, 'customerId and limit must be positive');
    const limit = Math.min(requestedLimit, 100);
    const callCursor = query.callCursor === undefined ? undefined : integer(query.callCursor, 'callCursor');
    const serviceCursor = query.serviceCursor === undefined ? undefined : integer(query.serviceCursor, 'serviceCursor');
    const customer = await prisma.customer.findUnique({ where: { id: customerId }, select: { id: true, phone: true } });
    if (!customer) throw new HttpError(404, 'Customer not found');
    const callConditions: Prisma.CallWhereInput[] = [{ OR: [{ customerId }, { customerId: null, phone: customer.phone }] }];
    if (user.role === 'ENGINEER') callConditions.push({ OR: [{ createdBy: user.username }, { assignedTo: user.username }] });
    if (callCursor !== undefined) callConditions.push({ id: { lt: callCursor } });
    const serviceConditions: Prisma.CarryInServiceWhereInput[] = [{ OR: [{ customerId }, { customerId: null, phone: customer.phone }] }];
    if (serviceCursor !== undefined) serviceConditions.push({ id: { lt: serviceCursor } });
    const [calls, services] = await Promise.all([
        includeCalls ? prisma.call.findMany({ where: { AND: callConditions }, take: limit + 1, orderBy: { id: 'desc' } }) : Promise.resolve([]),
        includeServices ? prisma.carryInService.findMany({ where: { AND: serviceConditions }, take: limit + 1, orderBy: { id: 'desc' } }) : Promise.resolve([]),
    ]);
    return {
        calls: calls.slice(0, limit), services: services.slice(0, limit),
        nextCallCursor: calls.length > limit ? calls[limit - 1]!.id : null,
        nextServiceCursor: services.length > limit ? services[limit - 1]!.id : null,
    };
}
