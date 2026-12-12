import { createOrdersController } from '../controllers/orders.controller.js';
import type { RouteDefinition, RouteDependencies } from '../types/dependencies.js';

export function ordersRoutes(dependencies: RouteDependencies): RouteDefinition[] {
    const controller = createOrdersController(dependencies);
    const { authMiddleware, requireRole } = dependencies;
    return [
        { id: 'API-107', order: 106, method: 'get', path: '/orders', handlers: [authMiddleware, controller.getOrders] },
        { id: 'API-108', order: 107, method: 'post', path: '/orders', handlers: [authMiddleware, controller.postOrders] },
        { id: 'API-109', order: 108, method: 'put', path: '/orders/:id', handlers: [authMiddleware, requireRole(['HOST']), controller.putOrdersId] },
        { id: 'API-110', order: 109, method: 'post', path: '/orders/:id/hold', handlers: [authMiddleware, controller.postOrdersIdHold] },
        { id: 'API-111', order: 110, method: 'post', path: '/orders/:id/bill', handlers: [authMiddleware, controller.postOrdersIdBill] },
        { id: 'API-112', order: 111, method: 'post', path: '/orders/:id/complete', handlers: [authMiddleware, controller.postOrdersIdComplete] },
        { id: 'API-113', order: 112, method: 'post', path: '/orders/:id/cancel', handlers: [authMiddleware, controller.postOrdersIdCancel] },
        { id: 'API-114', order: 113, method: 'post', path: '/orders/:id/revert', handlers: [authMiddleware, requireRole(['HOST']), controller.postOrdersIdRevert] },
    ];
}
