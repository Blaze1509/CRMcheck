import { createShareController } from '../controllers/share.controller.js';
import type { RouteDefinition, RouteDependencies } from '../types/dependencies.js';

export function shareRoutes(dependencies: RouteDependencies): RouteDefinition[] {
    const controller = createShareController(dependencies);
    const { authMiddleware } = dependencies;
    return [
        { id: 'API-077', order: 76, method: 'post', path: '/share/create-link', handlers: [authMiddleware, controller.postShareCreateLink] },
        { id: 'API-078', order: 77, method: 'post', path: '/share/create-service-link', handlers: [authMiddleware, controller.postShareCreateServiceLink] },
        { id: 'API-079', order: 78, method: 'post', path: '/share/create-sales-link', handlers: [authMiddleware, controller.postShareCreateSalesLink] },
        { id: 'API-080', order: 79, method: 'get', path: '/share/:linkId', handlers: [controller.getShareLinkId] },
        { id: 'API-081', order: 80, method: 'get', path: '/share/sales/:linkId', handlers: [controller.getShareSalesLinkId] },
        { id: 'API-082', order: 81, method: 'post', path: '/share/sales/:linkId/submit', handlers: [controller.postShareSalesLinkIdSubmit] },
        { id: 'API-083', order: 82, method: 'get', path: '/share-service/:linkId', handlers: [controller.getShareServiceLinkId] },
        { id: 'API-084', order: 83, method: 'post', path: '/share/:linkId/submit', handlers: [controller.postShareLinkIdSubmit] },
        { id: 'API-085', order: 84, method: 'post', path: '/share/:linkId/submit-service', handlers: [controller.postShareLinkIdSubmitService] },
        { id: 'API-086', order: 85, method: 'post', path: '/share-service/:linkId/submit', handlers: [controller.postShareServiceLinkIdSubmit] },
    ];
}
