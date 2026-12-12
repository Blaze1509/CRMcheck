import { createAuthController } from '../controllers/auth.controller.js';
import type { RouteDefinition, RouteDependencies } from '../types/dependencies.js';

export function authRoutes(dependencies: RouteDependencies): RouteDefinition[] {
    const controller = createAuthController(dependencies);
    const { authMiddleware } = dependencies;
    return [
        { id: 'API-003', order: 2, method: 'get', path: '/auth/rate-limit-status', handlers: [controller.getAuthRateLimitStatus] },
        { id: 'API-004', order: 3, method: 'post', path: '/auth/login', handlers: [controller.postAuthLogin] },
        { id: 'API-005', order: 4, method: 'get', path: '/auth/me', handlers: [authMiddleware, controller.getAuthMe] },
        { id: 'API-006', order: 5, method: 'post', path: '/auth/verify-secret', handlers: [authMiddleware, controller.postAuthVerifySecret] },
        { id: 'API-007', order: 6, method: 'post', path: '/auth/special-admin-login', handlers: [controller.postAuthSpecialAdminLogin] },
        { id: 'API-008', order: 7, method: 'post', path: '/auth/special-admin-verify-secret', handlers: [controller.postAuthSpecialAdminVerifySecret] },
        { id: 'API-009', order: 8, method: 'post', path: '/auth/special-admin-request-otp', handlers: [controller.postAuthSpecialAdminRequestOtp] },
        { id: 'API-010', order: 9, method: 'post', path: '/auth/special-admin-verify-otp', handlers: [controller.postAuthSpecialAdminVerifyOtp] },
        { id: 'API-011', order: 10, method: 'post', path: '/auth/special-admin-update-credentials', handlers: [controller.postAuthSpecialAdminUpdateCredentials] },
        { id: 'API-012', order: 11, method: 'post', path: '/auth/forgot-password', handlers: [authMiddleware, controller.postAuthForgotPassword] },
        { id: 'API-013', order: 12, method: 'post', path: '/auth/verify-otp', handlers: [authMiddleware, controller.postAuthVerifyOtp] },
        { id: 'API-014', order: 13, method: 'post', path: '/auth/reset-password', handlers: [authMiddleware, controller.postAuthResetPassword] },
    ];
}
