import cors from 'cors';
import type { ServerOptions } from 'socket.io';

/** Organisation addresses: https://<slug>.<ORG_DOMAIN>, one level deep, on the same scheme and port as the main app. */
export function orgOriginPattern(env: NodeJS.ProcessEnv = process.env): RegExp | undefined {
    const domain = env.ORG_DOMAIN?.trim().toLowerCase();
    if (!domain) return undefined;
    let main: URL;
    try { main = new URL(env.FRONTEND_ORIGIN || 'http://localhost:5173'); } catch { return undefined; }
    return new RegExp(`^${main.protocol}//[a-z0-9-]+\\.${domain.replace(/\./g, '\\.')}${main.port ? `:${main.port}` : ''}$`);
}
const LOCAL_ORIGIN = /^https?:\/\/(([a-z0-9-]+\.)?localhost|127\.0\.0\.1)(:\d+)?$/;

export function createHttpCors() {
    const orgOrigins = orgOriginPattern();
    const allowedOrigins = [
        process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
        'http://localhost:5173',
        'http://localhost:5174',
        'http://localhost:5175',
        'http://localhost:5176',
        'http://localhost:5177',
        'http://localhost:5178',
        'http://localhost:5179',
        'http://localhost:5180',
        'http://localhost:3000',
        'http://localhost:3001',
        'http://localhost:3002',
        'http://localhost:4000',
        'http://localhost:4001',
        'http://localhost:8000',
        'http://localhost:8080',
        'http://127.0.0.1:5173',
        'http://127.0.0.1:5174',
        'http://127.0.0.1:5175',
        'http://127.0.0.1:5176',
        'http://127.0.0.1:5177',
        'http://127.0.0.1:5178',
        'http://127.0.0.1:5179',
        'http://127.0.0.1:5180',
        'http://127.0.0.1:3000',
        'http://127.0.0.1:3001',
        'http://127.0.0.1:3002',
        'http://127.0.0.1:4000',
        'http://127.0.0.1:4001',
        'http://127.0.0.1:8000',
        'http://127.0.0.1:8080'
    ];
    // The marketing site (mainpage/) is deployed separately and posts the demo form here.
    if (process.env.LANDING_ORIGIN) allowedOrigins.push(...process.env.LANDING_ORIGIN.split(',').map(origin => origin.trim()).filter(Boolean));
    return cors({
        origin: (origin, callback) => {
            // Allow requests with no origin (mobile apps, Postman, etc.)
            if (!origin) return callback(null, true);

            // Check if origin is in allowed list
            if (allowedOrigins.includes(origin) || orgOrigins?.test(origin)) return callback(null, true);

            // Allow localhost and 127.0.0.1 with any port in development
            if (process.env.NODE_ENV !== 'production') {
                if (LOCAL_ORIGIN.test(origin)) {
                    return callback(null, true);
                }
            }

            console.warn('CORS blocked origin: [REDACTED]');
            return callback(new Error('Not allowed by CORS'));
        },
        methods: ["GET", "POST", "PUT", "DELETE"],
        credentials: true,
        optionsSuccessStatus: 200,
        maxAge: 600
    });
}

export function socketOptions(): Partial<ServerOptions> {
    const orgOrigins = orgOriginPattern();
    return {
        cors: {
            origin: [
                process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
                'http://localhost:5173',
                'http://localhost:5174',
                'http://localhost:5175',
                'http://localhost:5176',
                'http://localhost:5177',
                'http://localhost:5178',
                'http://localhost:5179',
                'http://localhost:5180',
                'http://localhost:3000',
                'http://localhost:3001',
                'http://localhost:3002',
                'http://localhost:4000',
                'http://localhost:4001',
                'http://localhost:8000',
                'http://localhost:8080',
                'http://127.0.0.1:5173',
                'http://127.0.0.1:5174',
                'http://127.0.0.1:5175',
                'http://127.0.0.1:5176',
                'http://127.0.0.1:5177',
                'http://127.0.0.1:5178',
                'http://127.0.0.1:5179',
                'http://127.0.0.1:5180',
                'http://127.0.0.1:3000',
                'http://127.0.0.1:3001',
                'http://127.0.0.1:3002',
                'http://127.0.0.1:4000',
                'http://127.0.0.1:4001',
                'http://127.0.0.1:8000',
                'http://127.0.0.1:8080',
                ...(orgOrigins ? [orgOrigins] : []),
                ...(process.env.NODE_ENV !== 'production' ? [LOCAL_ORIGIN] : []),
            ],
            methods: ["GET", "POST"],
            credentials: true,
            maxAge: 600
        }
    };
}
