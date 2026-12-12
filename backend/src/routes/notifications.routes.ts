import { createNotificationsController } from '../controllers/notifications.controller.js';
import type { RouteDefinition, RouteDependencies } from '../types/dependencies.js';

export function notificationsRoutes(dependencies: RouteDependencies): RouteDefinition[] {
    const controller = createNotificationsController(dependencies);
    const { authMiddleware } = dependencies;
    return [
        { id: 'API-040', order: 39, method: 'get', path: '/notifications', handlers: [authMiddleware, controller.getNotifications] },
        { id: 'API-041', order: 40, method: 'get', path: '/notifications/unread-count', handlers: [authMiddleware, controller.getNotificationsUnreadCount] },
        { id: 'API-042', order: 41, method: 'put', path: '/notifications/:id/read', handlers: [authMiddleware, controller.putNotificationsIdRead] },
        { id: 'API-043', order: 42, method: 'delete', path: '/notifications/:id', handlers: [authMiddleware, controller.deleteNotificationsId] },
        { id: 'API-044', order: 43, method: 'post', path: '/notifications/bulk-delete', handlers: [authMiddleware, controller.postNotificationsBulkDelete] },
    ];
}
