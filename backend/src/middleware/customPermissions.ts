import type { RequestHandler } from 'express';
import type { RouteDefinition, RouteDependencies } from '../types/dependencies.js';

export async function getPermissions(prisma: RouteDependencies['prisma'], user: { role: string; workspaceId?: number }) {
    if (!user.workspaceId) return {};
    const [role] = await prisma.$queryRaw<{ permissions: Record<string, string[]> }[]>`SELECT permissions FROM "WorkspaceRole" WHERE "workspaceId" = ${user.workspaceId} AND id = ${user.role}`;
    return role?.permissions ?? {};
}

function requirement(route: RouteDefinition): [string, string] | undefined {
    const { method, path } = route;
    let page: string;
    if (path === '/calls/dc' || path.endsWith('/complete-dc')) page = 'Challans';
    else if (path.startsWith('/calls')) page = 'Dashboard';
    else if (path.startsWith('/carry-in-services') || path.startsWith('/carry-in-customers')) page = 'Carry-in service';
    else if (path.startsWith('/orders')) page = 'Orders';
    else if (path.startsWith('/sales-')) page = 'Sales dashboard';
    else if (path.startsWith('/analytics')) page = 'Engineer performance';
    else if (path.startsWith('/customers')) page = 'Customers';
    else if (path.startsWith('/brands')) page = 'Brands';
    else if (/^\/(service-)?categories/.test(path)) page = 'Categories';
    else if (/^\/(locations|cities|areas)/.test(path)) page = 'Locations';
    else return;

    if (path === '/sales-logs/full') return [page, 'Export'];
    if (method === 'get' || path.endsWith('/check-duplicate')) return [page, 'View'];
    if (method === 'delete' || path.endsWith('/bulk-delete')) return [page, 'Delete'];
    if (method === 'post' && (!path.includes('/:') || path.endsWith('/products'))) return [page, 'Create'];
    return [page, 'Edit'];
}

export function guardCustomRole(route: RouteDefinition, { prisma }: RouteDependencies): RequestHandler {
    return async (req, res, next) => {
        if (!req.user?.role.startsWith('custom:')) return next();
        // Business records currently belong to the original workspace.
        const rule = req.user.workspaceId === 1 ? requirement(route) : undefined;
        if (!rule && /^\/(auth|notifications)(\/|$)/.test(route.path)) return next();
        try {
            const permissions = rule && await getPermissions(prisma, req.user);
            const actions = rule && permissions && permissions[rule[0]];
            if (rule && Array.isArray(actions) && actions.includes('View') && actions.includes(rule[1])) {
                req.customPermissionGranted = true;
                return next();
            }
            res.status(403).json({ error: 'Your role does not allow this action.' });
        } catch (error) { next(error); }
    };
}
