import { createSalesController } from '../controllers/sales.controller.js';
import type { RouteDefinition, RouteDependencies } from '../types/dependencies.js';

export function salesRoutes(dependencies: RouteDependencies): RouteDefinition[] {
    const controller = createSalesController(dependencies);
    const { authMiddleware, requireRole } = dependencies;
    return [
        { id: 'API-087', order: 86, method: 'get', path: '/sales-logs', handlers: [authMiddleware, requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']), controller.getSalesLogs] },
        { id: 'API-088', order: 87, method: 'get', path: '/sales-logs/full', handlers: [authMiddleware, requireRole(['HOST', 'SALES_ADMIN']), controller.getSalesLogsFull] },
        { id: 'API-089', order: 88, method: 'get', path: '/sales-entries', handlers: [authMiddleware, requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']), controller.getSalesEntries] },
        { id: 'API-090', order: 89, method: 'get', path: '/sales-entries/search', handlers: [authMiddleware, controller.getSalesEntriesSearch] },
        { id: 'API-091', order: 90, method: 'get', path: '/sales-entries/:id', handlers: [authMiddleware, requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']), controller.getSalesEntriesId] },
        { id: 'API-092', order: 91, method: 'post', path: '/sales-entries', handlers: [authMiddleware, requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']), controller.postSalesEntries] },
        { id: 'API-093', order: 92, method: 'post', path: '/sales-entries/:id/visit', handlers: [authMiddleware, requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']), controller.postSalesEntriesIdVisit] },
        { id: 'API-094', order: 93, method: 'post', path: '/sales-entries/:id/call', handlers: [authMiddleware, requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']), controller.postSalesEntriesIdCall] },
        { id: 'API-095', order: 94, method: 'put', path: '/sales-entries/:id', handlers: [authMiddleware, requireRole(['HOST', 'SALES_ADMIN']), controller.putSalesEntriesId] },
    ];
}
