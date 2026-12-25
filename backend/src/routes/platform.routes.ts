import type { Express, Request, RequestHandler } from 'express';
import { HttpError } from '../errors/HttpError.js';
import type { Platform } from '../services/platform/index.js';

const HOUR_MS = 60 * 60 * 1000;
const MAX_PER_HOUR = 5;

/** Fair use per visitor. The address can be faked; the daily cap in the service is the hard limit. */
function visitorLimit() {
    const visits = new Map<string, number[]>();
    return (req: Request) => {
        const now = Date.now();
        const forwarded = String(req.headers['x-forwarded-for'] ?? '').split(',')[0]!.trim();
        const visitor = (forwarded || req.ip || 'unknown').slice(0, 64);
        if (visits.size > 5000) visits.clear();
        const recent = (visits.get(visitor) ?? []).filter(at => now - at < HOUR_MS);
        if (recent.length >= MAX_PER_HOUR) throw new HttpError(429, 'Too many requests. Please try again in an hour.');
        visits.set(visitor, [...recent, now]);
    };
}

function handle(action: (req: Request) => Promise<unknown>, status = 200): RequestHandler {
    return async (req, res) => {
        try { res.status(status).json(await action(req) ?? { success: true }); }
        catch (error) {
            if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
            console.error('Platform request failed:', error);
            res.status(503).json({ error: 'Something went wrong. Please try again in a few minutes.' });
        }
    };
}

const fields = (req: Request): Record<string, unknown> => req.body && typeof req.body === 'object' ? req.body : {};
const linkToken = (req: Request) => (req.get('Authorization') ?? '').replace(/^Bearer /, '');

/** Company-level routes, outside any organisation's CRM. Review and activation routes are guarded by the emailed link's token. */
export function registerPlatformRoutes(app: Express, { demoRequests, provisioner }: Platform) {
    const checkVisitor = visitorLimit();
    app.post('/platform/demo-requests', handle(async req => {
        // "website" is hidden from people; only bots fill it in. They get the normal answer.
        if (fields(req).website) return;
        checkVisitor(req);
        await demoRequests.submit(fields(req));
    }, 201));
    app.get('/platform/review', handle(req => demoRequests.review(linkToken(req))));
    app.post('/platform/review', handle(req => demoRequests.decide(linkToken(req), fields(req))));
    app.get('/platform/activate', handle(req => provisioner.invitation(linkToken(req))));
    app.post('/platform/activate', handle(req => provisioner.activate(linkToken(req), fields(req))));
}
