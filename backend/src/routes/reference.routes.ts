import { createReferenceController } from '../controllers/reference.controller.js';
import type { RouteDefinition, RouteDependencies } from '../types/dependencies.js';

export function referenceRoutes(dependencies: RouteDependencies): RouteDefinition[] {
    const controller = createReferenceController(dependencies);
    const { authMiddleware, requireRole } = dependencies;
    return [
        { id: 'API-045', order: 44, method: 'get', path: '/cities', handlers: [controller.getCities] },
        { id: 'API-046', order: 45, method: 'get', path: '/cities/protected', handlers: [authMiddleware, controller.getCitiesProtected] },
        { id: 'API-047', order: 46, method: 'post', path: '/cities', handlers: [authMiddleware, requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']), controller.postCities] },
        { id: 'API-048', order: 47, method: 'put', path: '/cities/:id', handlers: [authMiddleware, requireRole(['HOST']), controller.putCitiesId] },
        { id: 'API-049', order: 48, method: 'delete', path: '/cities/:id', handlers: [authMiddleware, requireRole(['HOST']), controller.deleteCitiesId] },
        { id: 'API-050', order: 49, method: 'get', path: '/areas', handlers: [controller.getAreas] },
        { id: 'API-051', order: 50, method: 'get', path: '/areas/protected', handlers: [authMiddleware, controller.getAreasProtected] },
        { id: 'API-052', order: 51, method: 'post', path: '/areas', handlers: [authMiddleware, requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']), controller.postAreas] },
        { id: 'API-053', order: 52, method: 'put', path: '/areas/:id', handlers: [authMiddleware, requireRole(['HOST']), controller.putAreasId] },
        { id: 'API-054', order: 53, method: 'delete', path: '/areas/:id', handlers: [authMiddleware, requireRole(['HOST']), controller.deleteAreasId] },
        { id: 'API-055', order: 54, method: 'get', path: '/categories', handlers: [controller.getCategories] },
        { id: 'API-056', order: 55, method: 'get', path: '/categories/protected', handlers: [authMiddleware, controller.getCategoriesProtected] },
        { id: 'API-057', order: 56, method: 'post', path: '/categories', handlers: [authMiddleware, requireRole(['HOST']), controller.postCategories] },
        { id: 'API-058', order: 57, method: 'put', path: '/categories/:id', handlers: [authMiddleware, requireRole(['HOST']), controller.putCategoriesId] },
        { id: 'API-059', order: 58, method: 'delete', path: '/categories/:id', handlers: [authMiddleware, requireRole(['HOST']), controller.deleteCategoriesId] },
        { id: 'API-060', order: 59, method: 'get', path: '/service-categories', handlers: [controller.getServiceCategories] },
        { id: 'API-061', order: 60, method: 'get', path: '/service-categories/protected', handlers: [authMiddleware, controller.getServiceCategoriesProtected] },
        { id: 'API-062', order: 61, method: 'post', path: '/service-categories', handlers: [authMiddleware, requireRole(['HOST']), controller.postServiceCategories] },
        { id: 'API-063', order: 62, method: 'put', path: '/service-categories/:id', handlers: [authMiddleware, requireRole(['HOST']), controller.putServiceCategoriesId] },
        { id: 'API-064', order: 63, method: 'delete', path: '/service-categories/:id', handlers: [authMiddleware, requireRole(['HOST']), controller.deleteServiceCategoriesId] },
    ];
}
