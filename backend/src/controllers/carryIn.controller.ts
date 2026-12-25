import bcrypt from 'bcryptjs';
import type { Request, Response } from "express";
import { createCarryInService } from '../services/carryIn.service.js';
import { createServiceWithCustomer, isRetryableTransactionError } from '../services/interactions.js';
import { jsonWithRows } from '../services/jsonRows.js';
import { listDeliveredServiceIds, listServiceInsights, listServices, parseServiceListQuery } from '../services/serviceList.js';
import type { ControllerDependencies } from '../types/dependencies.js';
import { enqueueEmail, outboxEnabled } from '../services/emailOutbox.js';
import { actorWorkspace } from '../services/notifications.service.js';
import { InputError } from '../validators/queryFilters.js';



/** HTTP adapters extracted without changing the audited validation, response or workflow order. */
export function createCarryInController(dependencies: Pick<ControllerDependencies, 'prisma' | 'sendServiceDeletionNotificationEmail' | 'emitToAll'>) {
    const { prisma, sendServiceDeletionNotificationEmail, emitToAll } = dependencies;
    const workflows = createCarryInService(prisma);
    return {
        /** API-065: GET /carry-in-services; original index.ts:2602. */
        getCarryInServices: async (req: Request, res: Response) => {
            try {
                // A01: `limit` opts into the bounded page; without it the legacy full array below is unchanged.
                if (req.query.limit !== undefined) {
                    const query = parseServiceListQuery(req.query);
                    return res.json(query.idsOnly ? { deliveredIds: await listDeliveredServiceIds(prisma, query) } : await listServices(prisma, query));
                }
                // Workshop charts: only the tickets and fields they read (see listServiceInsights).
                if (req.query.view === 'insights') {
                    const { fields, rowsJson } = await listServiceInsights(prisma, req.query);
                    return res.type('application/json').send(jsonWithRows(fields, rowsJson));
                }
                const services = await prisma.carryInService.findMany({
                    orderBy: { createdAt: 'desc' }
                });
                res.json(services);
            } catch (err: any) {
                if (err instanceof InputError) return res.status(400).json({ error: err.message });
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-066: POST /carry-in-services; original index.ts:2613. */
        postCarryInServices: async (req: Request, res: Response) => {
            const { customerName, phone, email, address, category, serviceDescription } = req.body as {
                customerName: string;
                phone: string;
                email?: string;
                address: string;
                category: string;
                serviceDescription?: string;
            };

            if (!customerName || !phone || !address || !category) {
                return res.status(400).json({ error: 'Customer name, phone, address, and category are required' });
            }

            try {
                const service = await createServiceWithCustomer(prisma, {
                    customerName,
                    phone,
                    email: email || null,
                    address: address,
                    category,
                    serviceDescription: serviceDescription || null,
                    createdBy: req.user?.username || 'system'
                });

                emitToAll('service_created', service);
                res.status(201).json(service);
            } catch (err: any) {
                if (isRetryableTransactionError(err)) return res.set('Retry-After', '1').status(503).json({ error: 'This customer is being updated by another request. Please try again.', retryable: true });
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-067: PUT /carry-in-services/:id; original index.ts:2645. */
        putCarryInServicesId: async (req: Request, res: Response) => {
            const serviceId = parseInt(req.params.id || '');
            if (isNaN(serviceId)) {
                return res.status(400).json({ error: 'Invalid service ID' });
            }

            try {
                const existingService = await prisma.carryInService.findUnique({ where: { id: serviceId } });
                if (!existingService) {
                    return res.status(404).json({ error: 'Service not found' });
                }
                if (existingService.status !== 'PENDING') {
                    return res.status(400).json({ error: 'Cannot edit completed services' });
                }

                const { customerName, phone, email, address, category, serviceDescription } = req.body as {
                    customerName: string;
                    phone: string;
                    email?: string;
                    address?: string;
                    category: string;
                    serviceDescription?: string;
                };

                if (!customerName || !phone || !address || !category) {
                    return res.status(400).json({ error: 'Customer name, phone, address, and category are required' });
                }

                const service = await prisma.carryInService.update({
                    where: { id: serviceId },
                    data: {
                        customerName,
                        phone,
                        email: email || null,
                        address: address || null,
                        category,
                        serviceDescription: serviceDescription || null
                    }
                });

                emitToAll('service_updated', service);
                res.json(service);
            } catch (error: any) {
                res.status(500).json({ error: 'Failed to update service' });
            }
        },

        /** API-068: POST /carry-in-services/:id/complete; original index.ts:2692. */
        postCarryInServicesIdComplete: async (req: Request, res: Response) => {
            const serviceId = parseInt(req.params.id || '');
            const { completeRemark } = req.body as { completeRemark?: string };

            if (!req.user?.username) {
                return res.status(401).json({ error: 'User not authenticated' });
            }

            try {
                // Check if service exists and is in PENDING status
                const existingService = await prisma.carryInService.findUnique({ where: { id: serviceId } });
                if (!existingService) {
                    return res.status(404).json({ error: 'Service not found' });
                }

                if (existingService.status !== 'PENDING') {
                    return res.status(400).json({ error: 'Service must be in PENDING status to complete' });
                }

                const service = await prisma.carryInService.update({
                    where: { id: serviceId },
                    data: {
                        status: 'COMPLETED_NOT_COLLECTED',
                        completedBy: req.user.username,
                        completedAt: new Date(),
                        completeRemark: completeRemark || null
                    }
                });

                emitToAll('service_updated', service);
                res.json(service);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-069: POST /carry-in-services/:id/deliver; original index.ts:2728. */
        postCarryInServicesIdDeliver: async (req: Request, res: Response) => {
            const serviceId = parseInt(req.params.id || '');
            const { deliverRemark } = req.body as { deliverRemark?: string };

            if (!req.user?.username) {
                return res.status(401).json({ error: 'User not authenticated' });
            }

            try {
                // Check if service exists and is in COMPLETED_NOT_COLLECTED status
                const existingService = await prisma.carryInService.findUnique({ where: { id: serviceId } });
                if (!existingService) {
                    return res.status(404).json({ error: 'Service not found' });
                }

                if (existingService.status !== 'COMPLETED_NOT_COLLECTED') {
                    return res.status(400).json({ error: 'Service must be completed before delivery' });
                }

                const service = await prisma.carryInService.update({
                    where: { id: serviceId },
                    data: {
                        status: 'COMPLETED_AND_COLLECTED',
                        deliveredBy: req.user.username,
                        deliveredAt: new Date(),
                        deliverRemark: deliverRemark || null
                    }
                });

                emitToAll('service_updated', service);
                res.json(service);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-070: POST /carry-in-services/:id/check; original index.ts:2764. */
        postCarryInServicesIdCheck: async (req: Request, res: Response) => {
            const serviceId = parseInt(req.params.id || '');
            const { checkRemark } = req.body as { checkRemark: string };

            if (!req.user?.username) {
                return res.status(401).json({ error: 'User not authenticated' });
            }

            if (!req.customPermissionGranted && !['HOST', 'ADMIN', 'ENGINEER'].includes(req.user.role)) {
                return res.status(403).json({ error: 'Insufficient permissions' });
            }

            if (!checkRemark || !checkRemark.trim()) {
                return res.status(400).json({ error: 'Check remark is required' });
            }

            try {
                const existingService = await prisma.carryInService.findUnique({ where: { id: serviceId } });
                if (!existingService) {
                    return res.status(404).json({ error: 'Service not found' });
                }

                if (existingService.status !== 'PENDING') {
                    return res.status(400).json({ error: 'Can only check services in PENDING status' });
                }

                const timestamp = new Date().toLocaleString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true
                });
                const newCheckEntry = `${req.user.username} (${timestamp}): ${checkRemark.trim()}`;
                const updatedCheckRemark = existingService.checkRemark
                    ? `${existingService.checkRemark}\n${newCheckEntry}`
                    : newCheckEntry;

                const service = await prisma.carryInService.update({
                    where: { id: serviceId },
                    data: {
                        checkRemark: updatedCheckRemark,
                        checkedBy: req.user.username,
                        checkedAt: new Date()
                    }
                });

                emitToAll('service_updated', service);
                res.json(service);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-071: POST /carry-in-services/:id/warranty; original index.ts:2818. */
        postCarryInServicesIdWarranty: async (req: Request, res: Response) => {
            const serviceId = parseInt(req.params.id || '');
            const { warrantyRemark } = req.body as { warrantyRemark: string };
            if (!req.user?.username) return res.status(401).json({ error: 'User not authenticated' });
            if (!warrantyRemark || !warrantyRemark.trim()) return res.status(400).json({ error: 'Warranty remark is required' });
            try {
                const existingService = await prisma.carryInService.findUnique({ where: { id: serviceId } });
                if (!existingService) return res.status(404).json({ error: 'Service not found' });
                if (existingService.status !== 'PENDING') return res.status(400).json({ error: 'Can only mark PENDING services as warranty' });
                const service = await prisma.carryInService.update({
                    where: { id: serviceId },
                    data: { warrantyRemark: warrantyRemark.trim(), warrantyBy: req.user.username, warrantyAt: new Date(), repairingRemark: null, repairingBy: null, repairingAt: null }
                });
                emitToAll('service_updated', service);
                res.json(service);
            } catch (err: any) { res.status(500).json({ error: String(err) }); }
        },

        /** API-072: POST /carry-in-services/:id/repairing; original index.ts:2836. */
        postCarryInServicesIdRepairing: async (req: Request, res: Response) => {
            const serviceId = parseInt(req.params.id || '');
            const { repairingRemark } = req.body as { repairingRemark: string };
            if (!req.user?.username) return res.status(401).json({ error: 'User not authenticated' });
            if (!repairingRemark || !repairingRemark.trim()) return res.status(400).json({ error: 'Repairing remark is required' });
            try {
                const existingService = await prisma.carryInService.findUnique({ where: { id: serviceId } });
                if (!existingService) return res.status(404).json({ error: 'Service not found' });
                if (existingService.status !== 'PENDING') return res.status(400).json({ error: 'Can only mark PENDING services as repairing' });
                const service = await prisma.carryInService.update({
                    where: { id: serviceId },
                    data: { repairingRemark: repairingRemark.trim(), repairingBy: req.user.username, repairingAt: new Date(), warrantyRemark: null, warrantyBy: null, warrantyAt: null }
                });
                emitToAll('service_updated', service);
                res.json(service);
            } catch (err: any) { res.status(500).json({ error: String(err) }); }
        },

        /** API-073: POST /carry-in-services/bulk-delete; original index.ts:2855. */
        postCarryInServicesBulkDelete: async (req: Request, res: Response) => {
            const { serviceIds, secretPassword } = req.body as { serviceIds: number[]; secretPassword: string };
            const user = req.user;

            if (!serviceIds || !Array.isArray(serviceIds) || serviceIds.length === 0) {
                return res.status(400).json({ error: 'Service IDs are required' });
            }

            if (!secretPassword) {
                return res.status(400).json({ error: 'Secret password is required' });
            }

            // Check if user is HOST
            if (!req.customPermissionGranted && user?.role !== 'HOST') {
                return res.status(403).json({ error: 'Only HOST users can delete services' });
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

                // Fetch services to delete (only COMPLETED_AND_COLLECTED)
                const servicesToDelete = await prisma.carryInService.findMany({
                    where: {
                        id: { in: serviceIds },
                        status: 'COMPLETED_AND_COLLECTED'
                    }
                });

                if (servicesToDelete.length === 0) {
                    return res.status(400).json({ error: 'No delivered services found to delete' });
                }

                // Delete services and create history record in transaction
                // A12: with EMAIL_OUTBOX=1 the notification email is queued in the same transaction as the deletion.
                const outbox = outboxEnabled();
                const queuedHosts = outbox ? await prisma.user.findMany({ where: { role: 'HOST', ...actorWorkspace(user) }, select: { username: true, email: true } }) : null;
                const outboxRows = queuedHosts && queuedHosts.length > 0
                    ? [enqueueEmail(prisma, 'SERVICES_BULK_DELETED', { to: queuedHosts.map(h => h.email), deletedBy: user!.username, deletedAt: new Date().toISOString(), count: servicesToDelete.length })]
                    : [];
                await workflows.deleteDeliveredServices(servicesToDelete, user!, outboxRows);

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
                            message: `${user!.username} deleted ${servicesToDelete.length} delivered services`,
                            type: 'SERVICE_BULK_DELETION',
                            isRead: false
                        }))
                    });
                }

                // Always sent (after the notifications exist): removes the rows on every open screen and refreshes the bell.
                emitToAll('services_bulk_deleted', {
                    deletedBy: user!.username,
                    deletedAt: new Date(),
                    count: servicesToDelete.length,
                    serviceIds: servicesToDelete.map(s => s.id)
                });

                if (hosts.length > 0 && !outbox) await sendServiceDeletionNotificationEmail(
                    hosts.map(h => h.email),
                    user!.username,
                    new Date(),
                    servicesToDelete.length
                );

                res.json({
                    success: true,
                    deletedCount: servicesToDelete.length,
                    ...(outbox ? { notificationEmail: outboxRows.length ? 'queued' : 'none' } : {}),
                    servicesData: servicesToDelete
                });
            } catch (err: any) {
                console.error('Service bulk delete error:', err);
                res.status(500).json({ error: 'Failed to delete services' });
            }
        },
    };
}
