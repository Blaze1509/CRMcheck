import { createCallsController } from '../controllers/calls.controller.js';
import type { RouteDefinition, RouteDependencies } from '../types/dependencies.js';

export function callsRoutes(dependencies: RouteDependencies): RouteDefinition[] {
    const controller = createCallsController(dependencies);
    const { authMiddleware, requireRole } = dependencies;
    return [
        { id: 'API-019', order: 18, method: 'get', path: '/calls', handlers: [authMiddleware, controller.getCalls] },
        { id: 'API-020', order: 19, method: 'post', path: '/calls', handlers: [authMiddleware, controller.postCalls] },
        { id: 'API-021', order: 20, method: 'put', path: '/calls/:id', handlers: [authMiddleware, requireRole(['HOST', 'ADMIN']), controller.putCallsId] },
        { id: 'API-022', order: 21, method: 'post', path: '/calls/:id/assign', handlers: [authMiddleware, requireRole(['HOST', 'ADMIN']), controller.postCallsIdAssign] },
        { id: 'API-023', order: 22, method: 'post', path: '/calls/:id/complete', handlers: [authMiddleware, controller.postCallsIdComplete] },
        { id: 'API-024', order: 23, method: 'post', path: '/calls/:id/visited', handlers: [authMiddleware, controller.postCallsIdVisited] },
        { id: 'API-025', order: 24, method: 'get', path: '/calls/dc', handlers: [authMiddleware, requireRole(['HOST', 'ADMIN']), controller.getCallsDc] },
        { id: 'API-026', order: 25, method: 'post', path: '/calls/:id/complete-dc', handlers: [authMiddleware, requireRole(['HOST', 'ADMIN']), controller.postCallsIdCompleteDc] },
        { id: 'API-027', order: 26, method: 'post', path: '/calls/check-duplicate', handlers: [authMiddleware, controller.postCallsCheckDuplicate] },
        { id: 'API-028', order: 27, method: 'put', path: '/calls/:id/increment', handlers: [authMiddleware, controller.putCallsIdIncrement] },
        { id: 'API-039', order: 38, method: 'post', path: '/calls/bulk-delete', handlers: [authMiddleware, requireRole(['HOST']), controller.postCallsBulkDelete] },
    ];
}
