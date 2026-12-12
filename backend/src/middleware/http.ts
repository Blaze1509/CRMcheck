import cookieParser from 'cookie-parser';
import type { Express, NextFunction, Request, Response } from 'express';
import express from 'express';
import { createHttpCors } from '../config/cors.js';

export function registerHttpMiddleware(app: Express) {
    app.use(express.json());
    app.use(cookieParser());
    app.use((_req: Request, res: Response, next: NextFunction) => {
        res.setHeader('Cache-Control', 'private, no-store');
        next();
    });
    app.use(createHttpCors());
}

export function registerErrorHandlers(app: Express) {
    app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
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
