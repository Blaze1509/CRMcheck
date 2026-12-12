import { createUsersController } from '../controllers/users.controller.js';
import type { RouteDefinition, RouteDependencies } from '../types/dependencies.js';

export function usersRoutes(dependencies: RouteDependencies): RouteDefinition[] {
    const controller = createUsersController(dependencies);
    const { authMiddleware, requireRole } = dependencies;
    return [
        { id: 'API-015', order: 14, method: 'get', path: '/users', handlers: [authMiddleware, requireRole(['HOST', 'ADMIN', 'SPECIAL_ADMIN', 'SALES_ADMIN', 'ACCOUNTANT']), controller.getUsers] },
        { id: 'API-016', order: 15, method: 'post', path: '/users', handlers: [authMiddleware, requireRole(['HOST', 'SPECIAL_ADMIN']), controller.postUsers] },
        { id: 'API-017', order: 16, method: 'put', path: '/users/:id', handlers: [authMiddleware, requireRole(['HOST', 'SPECIAL_ADMIN']), controller.putUsersId] },
        { id: 'API-018', order: 17, method: 'delete', path: '/users/:id', handlers: [authMiddleware, requireRole(['HOST', 'SPECIAL_ADMIN']), controller.deleteUsersId] },
    ];
}
