import { createCustomersController } from '../controllers/customers.controller.js';
import type { RouteDefinition, RouteDependencies } from '../types/dependencies.js';

export function customersRoutes(dependencies: RouteDependencies): RouteDefinition[] {
    const controller = createCustomersController(dependencies);
    const { authMiddleware, requireRole } = dependencies;
    return [
        { id: 'API-029', order: 28, method: 'get', path: '/customers/:id/history', handlers: [authMiddleware, controller.getCustomersIdHistory] },
        { id: 'API-030', order: 29, method: 'get', path: '/customers', handlers: [authMiddleware, controller.getCustomers] },
        { id: 'API-031', order: 30, method: 'get', path: '/customers/phone/:phone', handlers: [authMiddleware, controller.getCustomersPhonePhone] },
        { id: 'API-032', order: 31, method: 'get', path: '/carry-in-customers/phone/:phone', handlers: [authMiddleware, controller.getCarryInCustomersPhonePhone] },
        { id: 'API-033', order: 32, method: 'get', path: '/customers/analytics', handlers: [authMiddleware, requireRole(['HOST']), controller.getCustomersAnalytics] },
        { id: 'API-034', order: 33, method: 'get', path: '/customers/directory', handlers: [authMiddleware, controller.getCustomersDirectory] },
        { id: 'API-035', order: 34, method: 'put', path: '/customers/:id', handlers: [authMiddleware, requireRole(['HOST', 'ADMIN']), controller.putCustomersId] },
    ];
}
