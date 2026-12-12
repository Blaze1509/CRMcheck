import type { PrismaClient } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';

export function createPublicAccessMiddleware(prisma: PrismaClient) {
    function validatePublicAccess(req: Request, res: Response, next: NextFunction) {
        const token = (req.query.token as string) || req.cookies?.publicAccessToken;

        if (!token) {
            return res.status(401).json({ error: 'Access token required' });
        }

        // Validate token in database
        prisma.publicAccessToken.findFirst({
            where: {
                token,
                expiresAt: { gt: new Date() },
                used: false
            }
        }).then(tokenRecord => {
            if (!tokenRecord) {
                return res.status(401).json({ error: 'Invalid or expired access token' });
            }
            next();
        }).catch(err => {
            console.error('Token validation error:', err);
            res.status(500).json({ error: 'Token validation failed' });
        });
    }
    return validatePublicAccess;
}
