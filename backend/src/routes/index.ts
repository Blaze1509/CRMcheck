import { getPermissions, guardCustomRole } from '../middleware/customPermissions.js';
import { accessHandlers } from '../middleware/accessPolicy.js';
import { randomUUID } from 'node:crypto';
import type { Express, RequestHandler } from 'express';
import type { RouteDependencies } from '../types/dependencies.js';
import { analyticsRoutes } from './analytics.routes.js';
import { authRoutes } from './auth.routes.js';
import { brandsRoutes } from './brands.routes.js';
import { callsRoutes } from './calls.routes.js';
import { carryInRoutes } from './carryIn.routes.js';
import { customersRoutes } from './customers.routes.js';
import { healthRoutes } from './health.routes.js';
import { locationsRoutes } from './locations.routes.js';
import { notificationsRoutes } from './notifications.routes.js';
import { ordersRoutes } from './orders.routes.js';
import { publicAccessRoutes } from './publicAccess.routes.js';
import { referenceRoutes } from './reference.routes.js';
import { salesRoutes } from './sales.routes.js';
import { shareRoutes } from './share.routes.js';
import { usersRoutes } from './users.routes.js';
import { observesWhatsAppActivity, whatsappActivity } from '../middleware/whatsappActivity.js';
import type { createWhatsAppService } from '../integrations/whatsapp.js';
import { describeConfigurationChanges, type WorkspaceSettings } from '../services/configurationHistory.js';

/** Express 4 ignores a rejected async handler; unforwarded, one failed query outside a try block stops the process. */
function forwardRejection(handler: RequestHandler): RequestHandler {
    return (req, res, next) => {
        const result = handler(req, res, next) as unknown;
        if (result instanceof Promise) result.catch(next);
    };
}

export function registerRoutes(app: Express, dependencies: RouteDependencies, whatsapp?: ReturnType<typeof createWhatsAppService>) {
    const { prisma, authMiddleware, requireRole } = dependencies;
    // The current installation has one organisation. Publish branding only for sign-in screens.
    app.get('/branding', async (_req, res, next) => {
        try {
            const [branding] = await prisma.$queryRaw<{ name: string | null; logo: string | null }[]>`SELECT settings->>'name' AS name, settings->>'logo' AS logo FROM "WorkspaceConfiguration" WHERE id = 1`;
            // Revalidated on every read (never served stale); an unchanged logo comes back as a body-less 304 via the ETag.
            res.setHeader('Cache-Control', 'private, no-cache');
            res.json({ name: branding?.name || 'My Organisation', logo: branding?.logo || '' });
        } catch (error) { next(error); }
    });
    app.get('/branding/me', authMiddleware, async (req, res, next) => {
        try {
            const [branding] = await prisma.$queryRaw<{ name: string | null; logo: string | null }[]>`SELECT settings->>'name' AS name, settings->>'logo' AS logo FROM "WorkspaceConfiguration" WHERE id = (SELECT "workspaceId" FROM "User" WHERE id = ${req.user!.id})`;
            // Revalidated on every read (never served stale); an unchanged logo comes back as a body-less 304 via the ETag.
            res.setHeader('Cache-Control', 'private, no-cache');
            res.json({ name: branding?.name || 'My Organisation', logo: branding?.logo || '' });
        } catch (error) { next(error); }
    });
    app.get('/roles', authMiddleware, requireRole(['HOST', 'ADMIN', 'SPECIAL_ADMIN', 'SALES_ADMIN', 'ACCOUNTANT']), async (req, res, next) => {
        try {
            const roles = await prisma.$queryRaw<{ id: string; name: string }[]>`SELECT id, name FROM "WorkspaceRole" WHERE "workspaceId" = ${req.user!.workspaceId ?? 1} ORDER BY name`;
            res.setHeader('Cache-Control', 'no-store');
            res.json(roles);
        } catch (error) { next(error); }
    });
    app.get('/permissions/me', authMiddleware, async (req, res, next) => {
        try {
            res.setHeader('Cache-Control', 'no-store');
            res.json(req.user!.role.startsWith('custom:') ? await getPermissions(prisma, req.user!) : {});
        } catch (error) { next(error); }
    });
    const configurationAccess = [authMiddleware, requireRole(['HOST'])];
    app.get('/configuration', ...configurationAccess, async (req, res, next) => {
        try {
            const [configuration] = await prisma.$queryRaw<object[]>`SELECT revision, settings, history FROM "WorkspaceConfiguration" WHERE id = (SELECT "workspaceId" FROM "User" WHERE id = ${req.user!.id})`;
            res.setHeader('Cache-Control', 'no-store');
            res.json(configuration);
        } catch (error) { next(error); }
    });
    app.put('/configuration', ...configurationAccess, async (req, res, next) => {
        const { revision, settings } = req.body;
        if (!Number.isInteger(revision) || typeof settings?.name !== 'string' || !settings.name.trim() || settings.name.length > 160 || !Array.isArray(settings.roles)) {
            res.status(400).json({ error: 'Enter an organisation name and valid roles.' });
            return;
        }
        const roles = settings.roles;
        if (roles.some((role: any) => !role || typeof role.name !== 'string' || !role.name.trim() ||
            !role.permissions || typeof role.permissions !== 'object' ||
            (role.id && !/^custom:[0-9a-f-]{36}$/.test(role.id)))) {
            return res.status(400).json({ error: 'Invalid role definition' });
        }
        if (new Set(roles.map((role: any) => role.name.trim().toLowerCase())).size !== roles.length) {
            return res.status(400).json({ error: 'Role names must be unique' });
        }
        const nextSettings = { ...settings, roles: roles.map((role: any) => ({ ...role, id: role.id || `custom:${randomUUID()}`, name: role.name.trim() })) };
        try {
            const user = req.user!;
            const [previous] = await prisma.$queryRaw<{ id: number; settings: WorkspaceSettings }[]>`
                SELECT id, settings FROM "WorkspaceConfiguration"
                WHERE id = (SELECT "workspaceId" FROM "User" WHERE id = ${user.id}) AND revision = ${revision}
            `;
            if (!previous) { res.sendStatus(409); return; }

            const changes = describeConfigurationChanges(previous.settings, nextSettings);
            // The revision check ensures the audit compares against the exact settings being replaced.
            const count = await prisma.$executeRaw`
                UPDATE "WorkspaceConfiguration"
                SET settings = ${JSON.stringify(nextSettings)}::jsonb,
                    history = history || jsonb_build_array(jsonb_build_object(
                        'actor', ${user.username}::text, 'actorId', ${user.id}::int, 'at', CURRENT_TIMESTAMP,
                        'revision', revision + 1, 'changes', ${JSON.stringify(changes)}::jsonb
                    )),
                    revision = revision + 1
                WHERE id = ${previous.id} AND revision = ${revision}
                    AND id = (SELECT "workspaceId" FROM "User" WHERE id = ${user.id})
            `;
            if (count) dependencies.io.to(`workspace:${previous.id}`).emit('workspace_configuration_changed');
            res.sendStatus(count ? 204 : 409);
        } catch (error) {
            if (['23503', '23001'].includes((error as { meta?: { code?: string } }).meta?.code ?? '')) {
                return res.status(409).json({ error: 'Reassign users before deleting this role.' });
            }
            next(error);
        }
    });
    const routes = [...healthRoutes(dependencies), ...authRoutes(dependencies), ...usersRoutes(dependencies), ...callsRoutes(dependencies), ...customersRoutes(dependencies), ...analyticsRoutes(dependencies), ...notificationsRoutes(dependencies), ...referenceRoutes(dependencies), ...carryInRoutes(dependencies), ...publicAccessRoutes(dependencies), ...shareRoutes(dependencies), ...salesRoutes(dependencies), ...brandsRoutes(dependencies), ...locationsRoutes(dependencies), ...ordersRoutes(dependencies)].sort((a, b) => a.order - b.order);
    for (const route of routes) {
        const handlers = [...route.handlers];
        const authIndex = handlers.indexOf(authMiddleware);
        if (authIndex >= 0) handlers.splice(authIndex + 1, 0, guardCustomRole(route, dependencies), ...accessHandlers(route, prisma));
        // Nothing calls this any more (share links hand out their own token), and open to all it let anyone fill the table.
        if (route.id === 'API-076') handlers.unshift(authMiddleware);
        if (whatsapp && observesWhatsAppActivity(route)) handlers.splice(handlers.length - 1, 0, whatsappActivity(dependencies.prisma, whatsapp, route));
        app[route.method](route.path, ...handlers.map(forwardRejection));
    }
    return routes;
}
