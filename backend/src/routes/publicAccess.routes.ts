import { createPublicAccessController } from '../controllers/publicAccess.controller.js';
import type { RouteDefinition, RouteDependencies } from '../types/dependencies.js';

export function publicAccessRoutes(dependencies: RouteDependencies): RouteDefinition[] {
    const controller = createPublicAccessController(dependencies);
    const { validatePublicAccess } = dependencies;
    return [
        { id: 'API-074', order: 73, method: 'get', path: '/api/public/cities', handlers: [validatePublicAccess, controller.getApiPublicCities] },
        { id: 'API-075', order: 74, method: 'get', path: '/api/public/areas', handlers: [validatePublicAccess, controller.getApiPublicAreas] },
        { id: 'API-076', order: 75, method: 'post', path: '/api/public/create-access-token', handlers: [controller.postApiPublicCreateAccessToken] },
    ];
}
