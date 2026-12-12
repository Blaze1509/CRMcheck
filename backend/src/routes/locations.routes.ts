import { createLocationsController } from '../controllers/locations.controller.js';
import type { RouteDefinition, RouteDependencies } from '../types/dependencies.js';

export function locationsRoutes(dependencies: RouteDependencies): RouteDefinition[] {
    const controller = createLocationsController(dependencies);
    const { authMiddleware, requireRole } = dependencies;
    return [
        { id: 'API-103', order: 102, method: 'get', path: '/locations', handlers: [authMiddleware, controller.getLocations] },
        { id: 'API-104', order: 103, method: 'post', path: '/locations', handlers: [authMiddleware, requireRole(['HOST']), controller.postLocations] },
        { id: 'API-105', order: 104, method: 'put', path: '/locations/:id', handlers: [authMiddleware, requireRole(['HOST']), controller.putLocationsId] },
        { id: 'API-106', order: 105, method: 'delete', path: '/locations/:id', handlers: [authMiddleware, requireRole(['HOST']), controller.deleteLocationsId] },
    ];
}
