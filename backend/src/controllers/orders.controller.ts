import { Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import { ORDER_WRITE_ROLES as ORDER_ACTION_ROLES, ORDER_READ_ROLES as ORDER_PAGE_ROLES } from '../constants/roles.js';
import { HttpError } from '../errors/HttpError.js';
import { orderScope } from '../policies/authorization.js';
import { verifyHostCredential } from '../services/auth/accountVerification.js';
import { createOrdersService } from '../services/orders.service.js';
import { listOrders, parseOrderListQuery } from '../services/orderList.js';
import type { ControllerDependencies } from '../types/dependencies.js';
import { InputError, parseDateRange } from '../validators/queryFilters.js';

/** Order.dispatchFrom is VarChar(50); without this check a longer list of locations fails as a raw database error. */
const MAX_DISPATCH_LENGTH = 50;
const DISPATCH_TOO_LONG = 'Too many dispatch locations: the combined names must be 50 characters or fewer';

/** HTTP adapters extracted without changing the audited validation, response or workflow order. */
export function createOrdersController(dependencies: Pick<ControllerDependencies, 'prisma' | 'emitToAll'>) {
    const { prisma, emitToAll } = dependencies;
    const workflows = createOrdersService(prisma);
    return {
        /** API-107: GET /orders; original index.ts:4114. */
        getOrders: async (req: Request, res: Response) => {
            if (!req.user || (!req.customPermissionGranted && !ORDER_PAGE_ROLES.includes(req.user.role))) {
                return res.status(403).json({ error: 'Insufficient permissions' });
            }
            const { status, startDate, endDate } = req.query as { status?: string; startDate?: string; endDate?: string };
            try {
                // A01: `limit` opts into the bounded page (filters, search, sort, stats and creators computed server-side).
                // Without it the legacy full array below is unchanged (exports and older clients).
                if (req.query.limit !== undefined) return res.json(await listOrders(prisma, req.user, parseOrderListQuery(req.query)));
                const where: Prisma.OrderWhereInput = { ...orderScope(req.user), createdAt: parseDateRange(startDate, endDate) };
                if (status && status !== 'ALL') {
                    if (!['PENDING', 'ON_HOLD', 'BILLED', 'COMPLETED', 'CANCELLED'].includes(status)) throw new InputError('Invalid order status');
                    where.status = status;
                }
                const orders = await prisma.order.findMany({
                    where,
                    include: {
                        salesEntry: {
                            select: {
                                id: true,
                                firmName: true,
                                city: true,
                                area: true,
                                contactPerson1Name: true,
                                contactPerson1Number: true,
                                gstNo: true
                            }
                        },
                        holds: { orderBy: { heldAt: 'asc' } }
                    },
                    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }]
                });
                res.json(orders);
            } catch (err: any) {
                if (err instanceof InputError) return res.status(400).json({ error: err.message });
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-108: POST /orders; original index.ts:4150. */
        postOrders: async (req: Request, res: Response) => {
            if (!req.user || (!req.customPermissionGranted && !ORDER_PAGE_ROLES.includes(req.user.role)) || req.user.role === 'COMPANY_BASED_ACCESS') {
                return res.status(403).json({ error: 'Insufficient permissions' });
            }
            const { salesEntryId, orderRemark, calledBy, dispatchFrom, brandName: orderBrandName } = req.body as {
                salesEntryId: number;
                orderRemark: string;
                calledBy?: string;
                dispatchFrom?: string;
                brandName?: string;
            };
            if (!salesEntryId || !orderRemark || !orderRemark.trim() || !dispatchFrom || !dispatchFrom.trim()) {
                return res.status(400).json({ error: 'salesEntryId, orderRemark and dispatchFrom are required' });
            }
            if (!orderBrandName || !orderBrandName.trim()) {
                return res.status(400).json({ error: 'brandName is required' });
            }
            if (dispatchFrom.trim().length > MAX_DISPATCH_LENGTH) return res.status(400).json({ error: DISPATCH_TOO_LONG });
            // Independent reads overlap. Precedence is unchanged: an invalid brand (400) wins over a missing entry
            // (404); a brand-query failure propagates as before; an entry-query failure still reaches the catch
            // below. The entry outcome is captured immediately so it can never become an unhandled rejection.
            const entryLookup = prisma.salesEntry.findUnique({ where: { id: Number(salesEntryId) } })
                .then(entry => ({ entry }), (error: unknown) => ({ error }));
            const brandExists = await prisma.brand.findFirst({ where: { name: orderBrandName.trim(), isActive: true } });
            if (!brandExists) return res.status(400).json({ error: 'Invalid or inactive brand' });
            try {
                const lookup = await entryLookup;
                if ('error' in lookup) throw lookup.error;
                const entry = lookup.entry;
                if (!entry) return res.status(404).json({ error: 'Sales entry not found' });

                const order = await prisma.order.create({
                    data: {
                        salesEntryId: Number(salesEntryId),
                        orderRemark: orderRemark.trim(),
                        calledBy: ORDER_ACTION_ROLES.includes(req.user.role) ? (calledBy || null) : null,
                        dispatchFrom: dispatchFrom.trim(),
                        brandName: orderBrandName!.trim(),
                        status: 'PENDING',
                        createdBy: req.user.username,
                        createdById: req.user.id
                    },
                    include: {
                        salesEntry: {
                            select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true }
                        },
                        holds: true
                    }
                });
                emitToAll('order_created', order);
                res.status(201).json(order);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-109: PUT /orders/:id; original index.ts:4198. */
        putOrdersId: async (req: Request, res: Response) => {
            const orderId = Number(req.params.id);
            if (!Number.isSafeInteger(orderId) || orderId < 1) return res.status(400).json({ error: 'Invalid order ID' });
            const { orderRemark, calledBy, brandName, dispatchFrom } = req.body as {
                orderRemark?: string;
                calledBy?: string;
                brandName?: string;
                dispatchFrom?: string;
            };
            if (dispatchFrom && dispatchFrom.length > MAX_DISPATCH_LENGTH) return res.status(400).json({ error: DISPATCH_TOO_LONG });
            try {
                const updated = await workflows.updateOrder(orderId, { orderRemark, calledBy, brandName, dispatchFrom });
                emitToAll('order_updated', updated);
                res.json(updated);
            } catch (err: any) {
                if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
                if (err.code === 'P2034') return res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' });
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-110: POST /orders/:id/hold; original index.ts:4238. */
        postOrdersIdHold: async (req: Request, res: Response) => {
            if (!req.user || (!req.customPermissionGranted && !ORDER_ACTION_ROLES.includes(req.user.role))) {
                return res.status(403).json({ error: 'Insufficient permissions' });
            }
            const orderId = Number(req.params.id);
            if (!Number.isSafeInteger(orderId) || orderId < 1) return res.status(400).json({ error: 'Invalid order ID' });
            const { remark } = req.body as { remark: string };
            if (!remark || !remark.trim()) {
                return res.status(400).json({ error: 'Hold remark is required' });
            }
            try {
                const updated = await workflows.holdOrder(orderId, remark, req.user!);
                emitToAll('order_updated', updated);
                res.json(updated);
            } catch (err: any) {
                if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
                if (err.code === 'P2034') return res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' });
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-111: POST /orders/:id/bill; original index.ts:4281. */
        postOrdersIdBill: async (req: Request, res: Response) => {
            if (!req.user || (!req.customPermissionGranted && !ORDER_ACTION_ROLES.includes(req.user.role))) {
                return res.status(403).json({ error: 'Insufficient permissions' });
            }
            const orderId = Number(req.params.id);
            if (!Number.isSafeInteger(orderId) || orderId < 1) return res.status(400).json({ error: 'Invalid order ID' });
            const { billingRemark } = req.body as { billingRemark: string };
            if (!billingRemark || !billingRemark.trim()) {
                return res.status(400).json({ error: 'Billing remark is required' });
            }
            try {
                const updated = await workflows.billOrder(orderId, billingRemark, req.user!);
                emitToAll('order_updated', updated);
                res.json(updated);
            } catch (err: any) {
                if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
                if (err.code === 'P2034') return res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' });
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-112: POST /orders/:id/complete; original index.ts:4321. */
        postOrdersIdComplete: async (req: Request, res: Response) => {
            if (!req.user || (!req.customPermissionGranted && !ORDER_ACTION_ROLES.includes(req.user.role))) {
                return res.status(403).json({ error: 'Insufficient permissions' });
            }
            const orderId = Number(req.params.id);
            if (!Number.isSafeInteger(orderId) || orderId < 1) return res.status(400).json({ error: 'Invalid order ID' });
            const { completionRemark } = req.body as { completionRemark: string };
            if (!completionRemark || !completionRemark.trim()) {
                return res.status(400).json({ error: 'Completion remark is required' });
            }
            try {
                const updated = await workflows.completeOrder(orderId, completionRemark, req.user!);
                emitToAll('order_updated', updated);
                res.json(updated);
            } catch (err: any) {
                if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
                if (err.code === 'P2034') return res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' });
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-113: POST /orders/:id/cancel; original index.ts:4361. */
        postOrdersIdCancel: async (req: Request, res: Response) => {
            if (!req.user || (!req.customPermissionGranted && !ORDER_PAGE_ROLES.includes(req.user.role))) {
                return res.status(403).json({ error: 'Insufficient permissions' });
            }
            const orderId = Number(req.params.id);
            if (!Number.isSafeInteger(orderId) || orderId < 1) return res.status(400).json({ error: 'Invalid order ID' });
            try {
                const updated = await workflows.cancelOrder(orderId, req.user!);
                emitToAll('order_updated', updated);
                res.json(updated);
            } catch (err: any) {
                if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
                if (err.code === 'P2034') return res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' });
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-114: POST /orders/:id/revert; original index.ts:4397. */
        postOrdersIdRevert: async (req: Request, res: Response) => {
            const orderId = Number(req.params.id);
            if (!Number.isSafeInteger(orderId) || orderId < 1) return res.status(400).json({ error: 'Invalid order ID' });
            const { secretPassword, targetStatus, remark } = req.body as { secretPassword: string; targetStatus: string; remark?: string };
            if (!secretPassword || !targetStatus) {
                return res.status(400).json({ error: 'secretPassword and targetStatus are required' });
            }
            if (!['ON_HOLD', 'BILLED', 'PENDING'].includes(targetStatus)) {
                return res.status(400).json({ error: 'targetStatus must be ON_HOLD, BILLED, or PENDING' });
            }
            try {
                const verifiedCredential = await verifyHostCredential(prisma, req.user!.id, secretPassword);
                const updated = await workflows.revertOrder(orderId, verifiedCredential, targetStatus, remark, req.user!);
                emitToAll('order_updated', updated);
                res.json(updated);
            } catch (err: any) {
                if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
                if (err.code === 'P2034') return res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' });
                res.status(500).json({ error: String(err) });
            }
        },
    };
}
