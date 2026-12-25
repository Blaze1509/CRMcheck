import bcrypt from 'bcryptjs';
import type { Request, Response } from "express";
import { createCallsService } from '../services/calls.service.js';
import { createCallWithCustomer, isRetryableTransactionError } from '../services/interactions.js';
import { listCallInsights, listCalls, listDcCalls, parseCallListQuery, parseDcListQuery } from '../services/callList.js';
import { jsonWithRows } from '../services/jsonRows.js';
import type { ControllerDependencies } from '../types/dependencies.js';
import { enqueueEmail, outboxEnabled } from '../services/emailOutbox.js';
import { InputError } from '../validators/queryFilters.js';
import { actorWorkspace, notifyCallAssigned } from '../services/notifications.service.js';



/** HTTP adapters extracted without changing the audited validation, response or workflow order. */
export function createCallsController(dependencies: Pick<ControllerDependencies, 'prisma' | 'sendDeletionNotificationEmail' | 'emitToAll'>) {
    const { prisma, sendDeletionNotificationEmail, emitToAll } = dependencies;
    const workflows = createCallsService(prisma);
    return {
        /** API-019: GET /calls; original index.ts:1322. */
        getCalls: async (req: Request, res: Response) => {
            try {
                // A01: `limit` opts into the bounded page; without it the legacy full array below is unchanged.
                if (req.query.limit !== undefined && req.user) return res.json(await listCalls(prisma, req.user, parseCallListQuery(req.query)));
                // Dashboard overview: the legacy scope with only the fields the charts read (see listCallInsights).
                if (req.query.view === 'insights' && req.user) {
                    const { fields, rowsJson } = await listCallInsights(prisma, req.user);
                    return res.type('application/json').send(jsonWithRows(fields, rowsJson));
                }
                const userRole = req.user?.role;
                const username = req.user?.username;

                let whereClause = {};
                if (userRole === 'ENGINEER') {
                    whereClause = {
                        OR: [
                            { createdBy: username },
                            { assignedTo: username }
                        ]
                    };
                }

                const findArgs: any = {};
                if (Object.keys(whereClause).length > 0) findArgs.where = whereClause;
                const calls = await prisma.call.findMany(findArgs);
                res.json(calls);
            } catch (err: any) {
                if (err instanceof InputError) return res.status(400).json({ error: err.message });
                res.status(500).json({ error: 'Failed to fetch calls', details: String(err) });
            }
        },

        /** API-020: POST /calls; original index.ts:1347. */
        postCalls: async (req: Request, res: Response) => {
            const { customerName, phone, email, address, problem, category, assignedTo, engineerRemark, createdBy } = req.body as {
                customerName: string;
                phone: string;
                email?: string;
                address: string;
                problem: string;
                category: string;
                assignedTo?: string;
                engineerRemark?: string;
                createdBy?: string;
            };

            if (!customerName || !phone || !address || !problem || !category) {
                return res.status(400).json({ error: 'Customer name, phone, address, problem, and category are required' });
            }

            try {
                const call = await createCallWithCustomer(prisma, {
                    customerName,
                    phone,
                    email: email || null,
                    address: address,
                    problem,
                    category,
                    status: assignedTo ? 'ASSIGNED' : 'PENDING',
                    assignedTo: assignedTo || null,
                    assignedAt: assignedTo ? new Date() : null,
                    assignedBy: assignedTo ? (req.user?.username || 'system') : null,
                    engineerRemark: engineerRemark || null,
                    createdBy: req.user?.username || createdBy || 'system',
                });

                emitToAll('call_created', call);
                await notifyCallAssigned(prisma, emitToAll, call, req.user);
                res.status(201).json(call);
            } catch (err: any) {
                if (isRetryableTransactionError(err)) return res.set('Retry-After', '1').status(503).json({ error: 'This customer is being updated by another request. Please try again.', retryable: true });
                res.status(500).json({ error: 'Failed to create call' });
            }
        },

        /** API-021: PUT /calls/:id; original index.ts:1388. */
        putCallsId: async (req: Request, res: Response) => {
            const callId = parseInt(req.params.id || '');
            if (isNaN(callId)) {
                return res.status(400).json({ error: 'Invalid call ID' });
            }

            try {
                const existingCall = await prisma.call.findUnique({ where: { id: callId } });
                if (!existingCall) {
                    return res.status(404).json({ error: 'Call not found' });
                }
                if (existingCall.status === 'COMPLETED') {
                    return res.status(400).json({ error: 'Cannot edit completed calls' });
                }
                // Completion has its own endpoint (assignee/HOST/ADMIN check, completedBy/At, challan step).
                if (req.body.status !== undefined && !['PENDING', 'ASSIGNED', 'VISITED'].includes(req.body.status)) {
                    return res.status(400).json({ error: 'Invalid call status' });
                }

                const { problem, category, status, assignedTo, customerName, phone, email, address } = req.body as {
                    problem: string;
                    category: string;
                    status?: string;
                    assignedTo?: string;
                    customerName: string;
                    phone: string;
                    email?: string;
                    address?: string;
                };

                const updateData: any = {
                    customerName,
                    phone,
                    email: email || null,
                    address: address || null,
                    problem,
                    category,
                    status: assignedTo !== undefined && assignedTo ? (existingCall.status === 'VISITED' ? 'VISITED' : 'ASSIGNED') : (assignedTo === null || assignedTo === '' ? 'PENDING' : status),
                };

                if (assignedTo !== undefined) {
                    updateData.assignedTo = assignedTo || null;
                    if ((assignedTo || null) !== existingCall.assignedTo) {
                        updateData.assignedAt = assignedTo ? new Date() : null;
                        updateData.assignedBy = assignedTo ? (req.user?.username || 'system') : null;
                    }
                }

                const call = await prisma.call.update({
                    where: { id: callId },
                    data: updateData
                });

                emitToAll('call_updated', call);
                await notifyCallAssigned(prisma, emitToAll, call, req.user, existingCall.assignedTo);
                res.json(call);
            } catch (error: any) {
                res.status(500).json({ error: 'Failed to update call' });
            }
        },

        /** API-022: POST /calls/:id/assign; original index.ts:1440. */
        postCallsIdAssign: async (req: Request, res: Response) => {
            const callId = parseInt(req.params.id || '');
            const { assignee, engineerRemark } = req.body as { assignee: string; engineerRemark?: string };

            if (!assignee) {
                return res.status(400).json({ error: 'Assignee is required' });
            }

            try {
                const existingCall = await prisma.call.findUnique({ where: { id: callId } });

                if (!existingCall) {
                    return res.status(404).json({ error: 'Call not found' });
                }

                if (existingCall.status === 'COMPLETED') {
                    return res.status(400).json({ error: 'Cannot assign a completed call' });
                }

                const updateData = {
                    assignedTo: assignee,
                    assignedAt: new Date(),
                    assignedBy: req.user?.username || 'system',
                    status: existingCall.status === 'VISITED' ? 'VISITED' : 'ASSIGNED',
                    engineerRemark: engineerRemark || null
                };

                const call = await prisma.call.update({
                    where: { id: callId },
                    data: updateData,
                    include: { customer: true }
                });

                emitToAll('call_assigned', call);
                await notifyCallAssigned(prisma, emitToAll, call, req.user, existingCall.assignedTo);
                res.json(call);
            } catch (err: any) {
                res.status(500).json({ error: 'Failed to assign call' });
            }
        },

        /** API-023: POST /calls/:id/complete; original index.ts:1480. */
        postCallsIdComplete: async (req: Request, res: Response) => {
            const callId = parseInt(req.params.id || '');
            const { remark, engineerRemark, dcRequired, dcRemark } = req.body as {
                remark?: string;
                engineerRemark?: string;
                dcRequired?: boolean;
                dcRemark?: string;
            };
            const user = req.user;

            try {
                const call = await prisma.call.findUnique({ where: { id: callId } });
                if (!call) {
                    return res.status(404).json({ error: 'Call not found' });
                }

                const canComplete = call.assignedTo === user?.username || ['HOST', 'ADMIN'].includes(user?.role || '');
                if (!canComplete) {
                    return res.status(403).json({ error: 'Cannot complete this call' });
                }
                // Completing twice would replace who/when it was completed and reopen a finished challan.
                if (call.status === 'COMPLETED') {
                    return res.status(400).json({ error: 'Call is already completed' });
                }

                const updateData: any = {
                    status: 'COMPLETED',
                    completedBy: user?.username || 'system',
                    completedAt: new Date(),
                    remark: remark || null,
                    engineerRemark: engineerRemark !== undefined ? engineerRemark : call.engineerRemark,
                    dcRequired: dcRequired === true,
                    dcRemark: dcRequired === true ? (dcRemark || null) : null,
                    dcStatus: dcRequired === true ? 'PENDING' : null
                };

                const updatedCall = await prisma.call.update({
                    where: { id: callId },
                    data: updateData,
                    include: { customer: true }
                });

                emitToAll('call_completed', updatedCall);
                res.json(updatedCall);
            } catch (err: any) {
                res.status(500).json({ error: 'Failed to complete call' });
            }
        },

        /** API-024: POST /calls/:id/visited; original index.ts:1525. */
        postCallsIdVisited: async (req: Request, res: Response) => {
            const callId = parseInt(req.params.id || '');
            const { visitedRemark } = req.body as { visitedRemark: string };
            const user = req.user;

            if (!visitedRemark || !visitedRemark.trim()) {
                return res.status(400).json({ error: 'Visited remark is required' });
            }

            try {
                const call = await prisma.call.findUnique({ where: { id: callId } });
                if (!call) {
                    return res.status(404).json({ error: 'Call not found' });
                }

                // Check permissions: assigned engineer OR HOST/ADMIN
                const canMarkVisited = call.assignedTo === user?.username || ['HOST', 'ADMIN'].includes(user?.role || '');
                if (!canMarkVisited) {
                    return res.status(403).json({ error: 'Cannot mark this call as visited' });
                }
                if (call.status === 'COMPLETED') {
                    return res.status(400).json({ error: 'Call is already completed' });
                }

                // Format new visit entry with timestamp and username
                const timestamp = new Date().toLocaleString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true
                });
                const newVisitEntry = `${user?.username} (${timestamp}): ${visitedRemark.trim()}`;

                // Append to existing visited remarks or create new
                const updatedVisitedRemark = call.visitedRemark
                    ? `${call.visitedRemark}\n${newVisitEntry}`
                    : newVisitEntry;

                const updatedCall = await prisma.call.update({
                    where: { id: callId },
                    data: {
                        status: 'VISITED',
                        visitedRemark: updatedVisitedRemark,
                        visitedBy: user?.username || 'system',
                        visitedAt: new Date()
                    },
                    include: { customer: true }
                });

                emitToAll('call_visited', updatedCall);
                res.json(updatedCall);
            } catch (err: any) {
                res.status(500).json({ error: 'Failed to mark call as visited' });
            }
        },

        /** API-025: GET /calls/dc; original index.ts:1580. */
        getCallsDc: async (req: Request, res: Response) => {
            const { status } = req.query as { status?: string };

            try {
                // A01: `limit` opts into the bounded page; without it the legacy full array below is unchanged.
                if (req.query.limit !== undefined) return res.json(await listDcCalls(prisma, parseDcListQuery(req.query)));
                const whereClause: any = { dcRequired: true };

                if (status === 'pending') {
                    whereClause.dcStatus = 'PENDING';
                } else if (status === 'completed') {
                    whereClause.dcStatus = 'COMPLETED';
                }

                const dcCalls = await prisma.call.findMany({
                    where: whereClause,
                    orderBy: { completedAt: 'desc' }
                });

                res.json(dcCalls);
            } catch (err: any) {
                if (err instanceof InputError) return res.status(400).json({ error: err.message });
                res.status(500).json({ error: 'Failed to fetch DC calls' });
            }
        },

        /** API-026: POST /calls/:id/complete-dc; original index.ts:1603. */
        postCallsIdCompleteDc: async (req: Request, res: Response) => {
            const callId = parseInt(req.params.id || '');
            const user = req.user;

            try {
                const call = await prisma.call.findUnique({ where: { id: callId } });
                if (!call) {
                    return res.status(404).json({ error: 'Call not found' });
                }

                if (!call.dcRequired) {
                    return res.status(400).json({ error: 'This call does not require DC' });
                }

                if (call.dcStatus === 'COMPLETED') {
                    return res.status(400).json({ error: 'DC already completed' });
                }

                const updatedCall = await prisma.call.update({
                    where: { id: callId },
                    data: {
                        dcStatus: 'COMPLETED',
                        dcCompletedBy: user?.username || 'system',
                        dcCompletedAt: new Date()
                    }
                });

                emitToAll('dc_completed', updatedCall);
                res.json(updatedCall);
            } catch (err: any) {
                res.status(500).json({ error: 'Failed to complete DC' });
            }
        },

        /** API-027: POST /calls/check-duplicate; original index.ts:1638. */
        postCallsCheckDuplicate: async (req: Request, res: Response) => {
            const { phone, category } = req.body as { phone: string; category: string };

            if (!phone || !category) {
                return res.status(400).json({ error: 'Phone and category are required' });
            }

            try {
                const existingCall = await prisma.call.findFirst({
                    where: {
                        phone,
                        category,
                        status: { in: ['PENDING', 'ASSIGNED', 'VISITED'] }
                    },
                    select: {
                        id: true,
                        customerName: true,
                        phone: true,
                        category: true,
                        problem: true,
                        status: true,
                        assignedTo: true,
                        createdAt: true,
                        createdBy: true,
                        callCount: true
                    }
                });

                res.json({ duplicate: !!existingCall, existingCall });
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-028: PUT /calls/:id/increment; original index.ts:1673. */
        putCallsIdIncrement: async (req: Request, res: Response) => {
            const callId = Number(req.params.id);
            if (!Number.isSafeInteger(callId) || callId < 1) return res.status(400).json({ error: 'Invalid call ID' });
            const user = req.user;

            try {
                const updatedCall = await prisma.call.update({
                    where: { id: callId },
                    data: {
                        callCount: { increment: 1 },
                        lastCalledAt: new Date()
                    }
                });

                const call = updatedCall;
                emitToAll('call_updated', updatedCall);

                // Create notifications only if the call is assigned or has a creator
                try {
                    const notificationUsers = new Set();

                    // Notify original creator if different from current user
                    if (call.createdBy && call.createdBy !== user?.username) {
                        notificationUsers.add(call.createdBy);
                    }

                    // Notify assigned engineer if different from current user and call is assigned
                    if (call.assignedTo && call.assignedTo !== user?.username) {
                        notificationUsers.add(call.assignedTo);
                    }

                    // Notify all HOSTs and ADMINs
                    const admins = await prisma.user.findMany({
                        where: { role: { in: ['HOST', 'ADMIN'] }, ...actorWorkspace(user) },
                        select: { username: true }
                    });

                    admins.forEach(admin => {
                        if (admin.username !== user?.username) {
                            notificationUsers.add(admin.username);
                        }
                    });

                    // Create notifications for unique users
                    if (notificationUsers.size > 0) {
                        const isVisitedCall = !!call.visitedRemark;
                        const visitCount = isVisitedCall ? call.visitedRemark?.split('\n').length : 0;

                        const notificationType = isVisitedCall ? 'VISITED_DUPLICATE_CALL' : 'DUPLICATE_CALL';
                        const message = isVisitedCall
                            ? `${call.customerName} (${call.phone}) - Visited call repeated (${call.category}) - ${visitCount} visits`
                            : `${call.customerName} (${call.phone}) - Repeat call (${call.category})`;

                        const notifications = Array.from(notificationUsers).map(userId => ({
                            userId: userId as string,
                            message,
                            type: notificationType,
                            callId: call.id
                        }));

                        await prisma.notification.createMany({ data: notifications });

                        // Emit notification events
                        notifications.forEach(notification => {
                            emitToAll('notification_created', notification);
                        });
                    }
                } catch (notificationError) {
                    console.error('Failed to create notifications:', notificationError);
                }

                res.json(updatedCall);
            } catch (err: any) {
                if (err.code === 'P2025') return res.status(404).json({ error: 'Call not found' });
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-039: POST /calls/bulk-delete; original index.ts:1929. */
        postCallsBulkDelete: async (req: Request, res: Response) => {
            const { callIds, secretPassword } = req.body as { callIds: number[]; secretPassword: string };
            const user = req.user;

            if (!callIds || !Array.isArray(callIds) || callIds.length === 0) {
                return res.status(400).json({ error: 'Call IDs are required' });
            }

            if (!secretPassword) {
                return res.status(400).json({ error: 'Secret password is required' });
            }

            try {
                // Verify secret password
                const dbUser = await prisma.user.findUnique({
                    where: { id: user!.id },
                    select: { secretPassword: true, username: true, email: true }
                });

                if (!dbUser) {
                    return res.status(404).json({ error: 'User not found' });
                }

                const isValidSecret = await bcrypt.compare(secretPassword, dbUser.secretPassword);
                if (!isValidSecret) {
                    return res.status(401).json({ error: 'Invalid secret password' });
                }

                // Fetch calls to delete (only COMPLETED and either NO DC or DC COMPLETED)
                const callsToDelete = await prisma.call.findMany({
                    where: {
                        id: { in: callIds },
                        status: 'COMPLETED',
                        OR: [
                            { dcRequired: false },
                            { dcRequired: true, dcStatus: 'COMPLETED' }
                        ]
                    }
                });

                if (callsToDelete.length === 0) {
                    return res.status(400).json({ error: 'Some selected calls require DC completion and cannot be deleted' });
                }

                // Delete calls and create history record in transaction
                // A12: with EMAIL_OUTBOX=1 the notification email is queued in the same transaction as the deletion.
                const outbox = outboxEnabled();
                const queuedHosts = outbox ? await prisma.user.findMany({ where: { role: 'HOST', ...actorWorkspace(user) }, select: { username: true, email: true } }) : null;
                const outboxRows = queuedHosts && queuedHosts.length > 0
                    ? [enqueueEmail(prisma, 'CALLS_BULK_DELETED', { to: queuedHosts.map(h => h.email), deletedBy: user!.username, deletedAt: new Date().toISOString(), count: callsToDelete.length })]
                    : [];
                await workflows.deleteCompletedCalls(callsToDelete, user!, outboxRows);

                // Get all other HOSTs
                // All HOSTs of the workspace, the one who deleted included, get the bell notification and the email.
                const hosts = queuedHosts ?? await prisma.user.findMany({
                    where: {
                        role: 'HOST',
                        ...actorWorkspace(user)
                    },
                    select: { username: true, email: true }
                });

                if (hosts.length > 0) {
                    await prisma.notification.createMany({
                        data: hosts.map(host => ({
                            userId: host.username,
                            message: `${user!.username} deleted ${callsToDelete.length} completed calls`,
                            type: 'BULK_DELETION',
                            isRead: false
                        }))
                    });
                }

                // Always sent (after the notifications exist): removes the rows on every open screen and refreshes the bell.
                emitToAll('calls_bulk_deleted', {
                    deletedBy: user!.username,
                    deletedAt: new Date(),
                    count: callsToDelete.length,
                    deletedIds: callsToDelete.map(c => c.id)
                });

                if (hosts.length > 0 && !outbox) await sendDeletionNotificationEmail(
                    hosts.map(h => h.email),
                    user!.username,
                    new Date(),
                    callsToDelete.length
                );

                res.json({
                    success: true,
                    deletedCount: callsToDelete.length,
                    ...(outbox ? { notificationEmail: outboxRows.length ? 'queued' : 'none' } : {}),
                    callsData: callsToDelete
                });
            } catch (err: any) {
                console.error('Bulk delete error:', err);
                res.status(500).json({ error: 'Failed to delete calls' });
            }
        },
    };
}
