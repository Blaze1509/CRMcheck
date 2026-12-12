import { createCarryInController } from '../controllers/carryIn.controller.js';
import type { RouteDefinition, RouteDependencies } from '../types/dependencies.js';

export function carryInRoutes(dependencies: RouteDependencies): RouteDefinition[] {
    const controller = createCarryInController(dependencies);
    const { authMiddleware, requireRole } = dependencies;
    return [
        { id: 'API-065', order: 64, method: 'get', path: '/carry-in-services', handlers: [authMiddleware, controller.getCarryInServices] },
        { id: 'API-066', order: 65, method: 'post', path: '/carry-in-services', handlers: [authMiddleware, controller.postCarryInServices] },
        { id: 'API-067', order: 66, method: 'put', path: '/carry-in-services/:id', handlers: [authMiddleware, requireRole(['HOST', 'ADMIN']), controller.putCarryInServicesId] },
        { id: 'API-068', order: 67, method: 'post', path: '/carry-in-services/:id/complete', handlers: [authMiddleware, controller.postCarryInServicesIdComplete] },
        { id: 'API-069', order: 68, method: 'post', path: '/carry-in-services/:id/deliver', handlers: [authMiddleware, controller.postCarryInServicesIdDeliver] },
        { id: 'API-070', order: 69, method: 'post', path: '/carry-in-services/:id/check', handlers: [authMiddleware, controller.postCarryInServicesIdCheck] },
        { id: 'API-071', order: 70, method: 'post', path: '/carry-in-services/:id/warranty', handlers: [authMiddleware, controller.postCarryInServicesIdWarranty] },
        { id: 'API-072', order: 71, method: 'post', path: '/carry-in-services/:id/repairing', handlers: [authMiddleware, controller.postCarryInServicesIdRepairing] },
        { id: 'API-073', order: 72, method: 'post', path: '/carry-in-services/bulk-delete', handlers: [authMiddleware, controller.postCarryInServicesBulkDelete] },
    ];
}
