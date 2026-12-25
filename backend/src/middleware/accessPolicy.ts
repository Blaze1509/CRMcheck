import type { PrismaClient } from '@prisma/client';
import type { RequestHandler } from 'express';
import { checkRateLimit, recordFailedAttempt } from '../services/auth/rateLimit.js';
import type { RouteDefinition } from '../types/dependencies.js';
import { requireRole } from './requireRole.js';

/**
 * Role limits for routes whose own row has none. They repeat what the screens already allow (App.jsx, Navbar.jsx), so
 * a role can no longer read or change through the API what it has no page for. Custom roles are decided earlier by
 * guardCustomRole.
 */
const SERVICE = ['HOST', 'ADMIN', 'ENGINEER'];
const CUSTOMER_DIRECTORY = ['HOST', 'ADMIN'];
const SALES = ['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN'];
const ROUTE_ROLES: Record<string, string[]> = {
    // Calls: create, complete, visited, duplicate check, repeat count. The list is limited by callScope instead.
    'API-020': SERVICE, 'API-023': SERVICE, 'API-024': SERVICE, 'API-027': SERVICE, 'API-028': SERVICE,
    // Customers: history, full list and directory belong to the Customers page; phone lookup to the call/service forms.
    'API-029': CUSTOMER_DIRECTORY, 'API-030': CUSTOMER_DIRECTORY, 'API-034': CUSTOMER_DIRECTORY,
    'API-031': SERVICE, 'API-032': SERVICE,
    // Workshop: list, create, complete, deliver, check, warranty, repairing.
    'API-065': SERVICE, 'API-066': SERVICE, 'API-068': SERVICE, 'API-069': SERVICE, 'API-070': SERVICE, 'API-071': SERVICE, 'API-072': SERVICE,
    // Public form links.
    'API-077': SERVICE, 'API-078': SERVICE, 'API-079': SALES,
};

/** Routes that check the account's secret password themselves (bulk deletes, brands, locations, order revert). */
const SECRET_ROUTES = new Set(['API-039', 'API-073', 'API-097', 'API-098', 'API-099', 'API-104', 'API-105', 'API-106', 'API-114']);

/** The value every account without its own secret password used to get. It is in the source code, so it opens nothing. */
export const PUBLIC_DEFAULT_SECRET = 'DEFAULTSECRET';

/** Wrong secret passwords count towards the same lockout as POST /auth/verify-secret. */
export function limitSecretAttempts(prisma: PrismaClient): RequestHandler {
    return async (req, res, next) => {
        const identifier = req.user!.username;
        const check = await checkRateLimit(prisma, 'verify-secret', identifier, req);
        if (check.isLocked) {
            return res.status(429).json({ error: check.message, isLocked: true, retryAfterSeconds: check.retryAfterSeconds, lockedUntil: check.lockedUntil });
        }
        const send = res.json.bind(res);
        res.json = ((body: unknown) => {
            if (res.statusCode !== 401) return send(body);
            void recordFailedAttempt(prisma, 'verify-secret', identifier, req).finally(() => send(body));
            return res;
        }) as typeof res.json;
        if (req.body?.secretPassword === PUBLIC_DEFAULT_SECRET) return res.status(401).json({ error: 'Invalid secret password' });
        next();
    };
}

/** Extra handlers for a route, placed after authentication and the custom-role guard. */
export function accessHandlers(route: Pick<RouteDefinition, 'id'>, prisma: PrismaClient): RequestHandler[] {
    const roles = ROUTE_ROLES[route.id];
    return [...(roles ? [requireRole(roles) as RequestHandler] : []), ...(SECRET_ROUTES.has(route.id) ? [limitSecretAttempts(prisma)] : [])];
}
