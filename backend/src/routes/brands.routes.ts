import { createBrandsController } from '../controllers/brands.controller.js';
import type { RouteDefinition, RouteDependencies } from '../types/dependencies.js';

export function brandsRoutes(dependencies: RouteDependencies): RouteDefinition[] {
    const controller = createBrandsController(dependencies);
    const { authMiddleware, requireRole } = dependencies;
    return [
        { id: 'API-096', order: 95, method: 'get', path: '/brands', handlers: [authMiddleware, controller.getBrands] },
        { id: 'API-097', order: 96, method: 'post', path: '/brands', handlers: [authMiddleware, requireRole(['HOST']), controller.postBrands] },
        { id: 'API-098', order: 97, method: 'put', path: '/brands/:id', handlers: [authMiddleware, requireRole(['HOST']), controller.putBrandsId] },
        { id: 'API-099', order: 98, method: 'delete', path: '/brands/:id', handlers: [authMiddleware, requireRole(['HOST']), controller.deleteBrandsId] },
        { id: 'API-100', order: 99, method: 'get', path: '/brands/:brandName/products', handlers: [authMiddleware, controller.getBrandsBrandNameProducts] },
        { id: 'API-101', order: 100, method: 'post', path: '/brands/:brandName/products', handlers: [authMiddleware, requireRole(['HOST']), controller.postBrandsBrandNameProducts] },
        { id: 'API-102', order: 101, method: 'delete', path: '/brands/:brandName/products', handlers: [authMiddleware, requireRole(['HOST']), controller.deleteBrandsBrandNameProducts] },
    ];
}
