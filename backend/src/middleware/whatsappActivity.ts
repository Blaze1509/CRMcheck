import type { PrismaClient } from '@prisma/client';
import type { Request, RequestHandler } from 'express';
import type { RouteDefinition } from '../types/dependencies.js';
import { createWhatsAppService, whatsappText } from '../integrations/whatsapp.js';

type Service = ReturnType<typeof createWhatsAppService>;
const deletionModels: Record<string, { model: string; label: string; field: string }> = {
    '/users/:id': { model: 'user', label: 'User', field: 'username' },
    '/cities/:id': { model: 'city', label: 'City (and its areas)', field: 'name' },
    '/areas/:id': { model: 'area', label: 'Area', field: 'name' },
    '/categories/:id': { model: 'category', label: 'Category', field: 'name' },
    '/service-categories/:id': { model: 'serviceCategory', label: 'Service category', field: 'name' },
    '/brands/:id': { model: 'brand', label: 'Brand', field: 'name' },
    '/locations/:id': { model: 'location', label: 'Location', field: 'name' },
    '/notifications/:id': { model: 'notification', label: 'Notification', field: 'message' },
};

export function observesWhatsAppActivity(route: Pick<RouteDefinition, 'method' | 'path'>) {
    return route.method === 'delete' || route.path.endsWith('/bulk-delete') ||
        (route.path === '/calls' && route.method === 'post') ||
        (route.path === '/calls/:id' && route.method === 'put') ||
        route.path === '/calls/:id/assign' ||
        (route.path === '/brands/:brandName/products' && route.method === 'post');
}

/** Runs after authentication/role checks, before the final controller. Never reads request secrets into alerts. */
export function whatsappActivity(prisma: PrismaClient, service: Service, route: RouteDefinition): RequestHandler {
    return async (req, res, next) => {
        if (!service.config.enabled || !req.user) return next();
        let previous: any = null;
        let snapshot: any[] = [];
        try {
            if (route.path.startsWith('/calls/:id') && route.method !== 'delete') {
                const id = Number(req.params.id);
                if (Number.isInteger(id)) previous = await prisma.call.findUnique({ where: { id }, select: { assignedTo: true } });
            }
            const descriptor = deletionModels[route.path];
            if (route.method === 'delete' && descriptor) {
                const id = Number(req.params.id);
                if (Number.isInteger(id)) {
                    const where: any = { id };
                    if (descriptor.model === 'notification') where.userId = req.user.username;
                    const model = (prisma as any)[descriptor.model];
                    snapshot = await model.findMany({ where, select: { id: true, [descriptor.field]: true } });
                }
            }
            if (route.path === '/notifications/bulk-delete' && Array.isArray(req.body?.notificationIds)) {
                snapshot = await prisma.notification.findMany({
                    where: { id: { in: req.body.notificationIds.filter((id: unknown) => Number.isInteger(id)) }, userId: req.user.username },
                    select: { id: true, message: true },
                });
            }
            if (route.path === '/brands/:brandName/products' && (route.method === 'delete' || req.body?.mode === 'replace')) {
                snapshot = await prisma.brandProduct.findMany({
                    where: { brandName: String(req.params.brandName) }, select: { id: true, code: true },
                });
            }
        } catch {
            console.error('WhatsApp activity snapshot unavailable; alert will contain operation identifiers only');
        }
        const originalJson = res.json.bind(res);
        let handled = false;
        res.json = ((body: any) => {
            if (handled || res.statusCode >= 400 || body?.success === false || body?.error) return originalJson(body);
            handled = true;
            // Persist before completing the response; network sending happens only in the worker.
            void queueActivity(req, body, previous, snapshot).catch(() => {
                console.error(`WhatsApp alert could not be queued for ${route.method} ${route.path}`);
            }).finally(() => { originalJson(body); });
            return res;
        }) as typeof res.json;
        next();

        async function queueActivity(request: Request, body: any, before: any, records: any[]) {
            const actor = whatsappText(request.user!.username, 80);
            const time = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }).format(new Date()) + ' IST';
            if (route.path === '/calls' || route.path === '/calls/:id' || route.path === '/calls/:id/assign') {
                if (!body?.id || !body.assignedTo) return;
                if (route.path === '/calls/:id' && (!before || before.assignedTo === body.assignedTo)) return;
                if (route.path === '/calls/:id/assign' && before?.assignedTo === body.assignedTo) return;
                await service.enqueue(service.config.assignment, [
                    String(body.id), whatsappText(body.customerName), whatsappText(body.phone, 30),
                    whatsappText(body.address, 300), whatsappText(body.category, 80), whatsappText(body.problem, 400),
                    whatsappText(body.engineerRemark, 300), actor, whatsappText(body.assignedTo, 80), time,
                    service.config.website.replace(/\/$/, '') + '/',
                ], body.assignedTo, request.user!.workspaceId);
                return;
            }
            let label = deletionModels[route.path]?.label || route.path.split('/')[1] || 'Record';
            let count: number | undefined = body?.deletedCount;
            if (route.path === '/calls/bulk-delete') { records = body.callsData || []; label = 'Call'; }
            if (route.path === '/carry-in-services/bulk-delete') { records = body.servicesData || []; label = 'Carry-in service'; }
            if (route.path === '/brands/:brandName/products') {
                if (route.method === 'post' && request.body?.mode !== 'replace') return;
                label = `Brand product (${whatsappText(request.params.brandName, 80)})`;
                if (route.method === 'post') count = records.length;
            }
            count ??= records.length || 1;
            if (!count) return;
            // Split large deletions so every selected record is represented, without overlong parameters.
            const summaries = records.map(record => whatsappText(
                `#${record.id}: ${record.customerName || record.username || record.name || record.code || record.message || 'Record'}` +
                (record.phone ? `; phone ${record.phone}` : '') +
                (record.problem || record.serviceDescription ? `; work ${record.problem || record.serviceDescription}` : '') +
                (record.assignedTo ? `; assigned to ${record.assignedTo}` : ''), 350));
            if (!summaries.length) summaries.push(`Record ID ${whatsappText(request.params.id || request.params.brandName, 80)}`);
            for (let i = 0; i < summaries.length; i += 2) {
                await service.enqueue(service.config.deletion, [
                    whatsappText(label, 120), actor, time, String(count),
                    summaries.slice(i, i + 2).join(' | ') + (summaries.length > 2 ? ` (part ${Math.floor(i / 2) + 1}/${Math.ceil(summaries.length / 2)})` : ''),
                    service.config.website.replace(/\/$/, '') + '/',
                ], undefined, request.user!.workspaceId);
            }
        }
    };
}
