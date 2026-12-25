import cookieParser from 'cookie-parser';
import type { Express, NextFunction, Request, Response } from 'express';
import express from 'express';
import { createHttpCors } from '../config/cors.js';

const SERVER_ERROR = 'Something went wrong on the server. Please try again.';

/**
 * Server errors must not describe the database or the code. Many handlers answer 500 with String(err), so the text is
 * replaced here, in one place: the cause goes to the server log and the browser gets a plain sentence. Messages written
 * for people ("Failed to fetch calls") pass through.
 */
function hideServerErrors(req: Request, res: Response, next: NextFunction) {
    const send = res.json.bind(res);
    res.json = ((body: any) => {
        if (res.statusCode < 500 || !body || typeof body !== 'object') return send(body);
        const { details, stack, ...safe } = body;
        const technical = typeof safe.error === 'string' && /^\w*Error\b/.test(safe.error);
        // Prisma puts the reason on the last line and the query, with its values, above it. Only the reason is logged.
        const cause = details ?? (technical ? safe.error : undefined);
        if (cause !== undefined) console.error(`${req.method} ${req.route?.path ?? ''} failed:`, String(cause).trim().split('\n').pop());
        return send(technical ? { ...safe, error: SERVER_ERROR } : safe);
    }) as typeof res.json;
    next();
}

function securityHeaders(_req: Request, res: Response, next: NextFunction) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    // This server only answers with data; nothing it sends may run or be framed as a page.
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    if (process.env.NODE_ENV === 'production' || process.env.RENDER) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    next();
}

export function registerHttpMiddleware(app: Express) {
    app.disable('x-powered-by');
    app.use(securityHeaders, hideServerErrors);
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

        res.status(500).json({ error: 'Internal server error' });
    });
    app.use('*', (req: Request, res: Response) => {
        res.status(404).json({ error: 'Route not found' });
    });
}
