import type { PrismaClient } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { authenticateSession } from '../services/auth/sessions.js';

export function createAuthMiddleware(prisma: PrismaClient, JWT_SECRET: string) {
    async function authMiddleware(req: Request, res: Response, next: NextFunction) {
        const auth = req.headers.authorization;
        if (!auth?.startsWith('Bearer ') || auth.split(' ').length !== 2) {
            return res.status(401).json({ error: 'Missing or invalid Authorization header' });
        }
        try {
            const user = await authenticateSession(prisma, auth.slice(7), JWT_SECRET, profile => { req.accountProfile = profile; });
            if (!user) return res.status(401).json({ error: 'Invalid token' });
            req.user = user;
            next();
        } catch (error) {
            console.error('Session validation failed:', error);
            res.setHeader('Retry-After', '3');
            res.status(503).json({ error: 'Authentication is temporarily unavailable', code: 'AUTH_SERVICE_UNAVAILABLE', retryable: true });
        }
    }
    return authMiddleware;
}
