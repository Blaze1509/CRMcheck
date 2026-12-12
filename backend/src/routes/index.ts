import type { Express } from 'express';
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

export function registerRoutes(app: Express, dependencies: RouteDependencies) {
    const routes = [...healthRoutes(dependencies), ...authRoutes(dependencies), ...usersRoutes(dependencies), ...callsRoutes(dependencies), ...customersRoutes(dependencies), ...analyticsRoutes(dependencies), ...notificationsRoutes(dependencies), ...referenceRoutes(dependencies), ...carryInRoutes(dependencies), ...publicAccessRoutes(dependencies), ...shareRoutes(dependencies), ...salesRoutes(dependencies), ...brandsRoutes(dependencies), ...locationsRoutes(dependencies), ...ordersRoutes(dependencies)].sort((a, b) => a.order - b.order);
    for (const route of routes) app[route.method](route.path, ...route.handlers);
    return routes;
}
