import type { NextFunction, Request, Response } from 'express';

export function requireRole(roles: string[]) {
    return (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) return res.status(401).json({ error: 'Unauthenticated' });
            if (!req.customPermissionGranted && !roles.includes(req.user.role)) {
                return res.status(403).json({ error: 'Insufficient permissions' });
            }
            next();
        } catch (err: any) {
            console.error('Authorization error:', err);
            res.status(500).json({ error: 'Authorization failed' });
        }
    };
}
