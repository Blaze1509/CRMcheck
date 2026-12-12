import { createAnalyticsController } from '../controllers/analytics.controller.js';
import type { RouteDefinition, RouteDependencies } from '../types/dependencies.js';

export function analyticsRoutes(dependencies: RouteDependencies): RouteDefinition[] {
    const controller = createAnalyticsController(dependencies);
    const { authMiddleware, requireRole } = dependencies;
    return [
        { id: 'API-036', order: 35, method: 'get', path: '/analytics/engineers', handlers: [authMiddleware, requireRole(['HOST']), controller.getAnalyticsEngineers] },
        { id: 'API-037', order: 36, method: 'get', path: '/analytics/deletion-history', handlers: [authMiddleware, requireRole(['HOST']), controller.getAnalyticsDeletionHistory] },
        { id: 'API-038', order: 37, method: 'get', path: '/analytics/service-deletion-history', handlers: [authMiddleware, requireRole(['HOST']), controller.getAnalyticsServiceDeletionHistory] },
    ];
}
