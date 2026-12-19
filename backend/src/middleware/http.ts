import cookieParser from 'cookie-parser';
import type { Express, NextFunction, Request, Response } from 'express';
import express from 'express';
import { createHttpCors } from '../config/cors.js';

export function registerHttpMiddleware(app: Express) {
    app.use(createHttpCors());
    app.use('/configuration', express.json({ limit: '1mb' }));
    app.use(express.json());
    app.use(cookieParser());
    app.use((_req: Request, res: Response, next: NextFunction) => {
        res.setHeader('Cache-Control', 'private, no-store');
        next();
    });
}

export function registerErrorHandlers(app: Express) {
    app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
        if ((err as Error & { type?: string }).type === 'entity.too.large') {
            return res.status(413).json({ error: 'The request is too large.' });
        }
        console.error('Unhandled error:', err);

        // Don't leak error details in production
        if (process.env.NODE_ENV === 'production') {
            res.status(500).json({ error: 'Internal server error' });
        } else {
            res.status(500).json({ error: err.message, stack: err.stack });
        }
    });
    app.use('*', (req: Request, res: Response) => {
        res.status(404).json({ error: 'Route not found' });
    });
}
