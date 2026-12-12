import { createHealthController } from '../controllers/health.controller.js';
import type { RouteDefinition, RouteDependencies } from '../types/dependencies.js';

export function healthRoutes(dependencies: RouteDependencies): RouteDefinition[] {
    const controller = createHealthController(dependencies);

    return [
        { id: 'API-001', order: 0, method: 'get', path: '/live', handlers: [controller.getLive] },
        { id: 'API-002', order: 1, method: 'get', path: '/health', handlers: [controller.getHealth] },
    ];
}
