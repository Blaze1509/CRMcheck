import type { Express, NextFunction, Request, Response } from 'express';
import type { IncomingMessage, Server as HttpServer } from 'node:http';
import type { Duplex } from 'node:stream';
import type { Application, ApplicationOptions } from '../../app.js';
import { createHttpCors } from '../../config/cors.js';
import { createDatabaseClient } from '../../config/database.js';
import type { MailTransport } from '../../integrations/email.js';
import { removablePublicAccessTokens } from '../../jobs/index.js';
import { outboxEnabled } from '../emailOutbox.js';
import { decryptUrl, orgFrontend, orgJwtSecret, type ControlDatabase, type PlatformConfig } from './config.js';

/** Neon suspends a database after 5 idle minutes and drops its connections; ours are closed just before that. */
const DISCONNECT_AFTER_MS = 4 * 60_000;
const UNLOAD_AFTER_MS = 30 * 60_000;
const MAINTENANCE_EVERY_MS = 60 * 60_000;
const UNKNOWN_FOR_MS = 30_000;
/** Email outbox passes after a change: the first send, then its retry times. No polling, so idle databases sleep. */
const OUTBOX_DELAYS_MS = [2_000, 40_000, 110_000, 240_000, 500_000];
const SLUG = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;

interface Org {
    slug: string;
    runtime: Application;
    prisma: ReturnType<typeof createDatabaseClient>;
    active: number;
    idle?: NodeJS.Timeout | undefined;
    outbox?: NodeJS.Timeout | undefined;
    disconnecting?: Promise<void> | undefined;
    maintainedAt: number;
}

/**
 * Serves every customer organisation under /o/<slug>. Each has its own application object: database client, signing
 * key, socket server and caches. Nothing is shared between two organisations except the mail transport.
 */
export function createOrgGateway(database: ControlDatabase, transport: MailTransport, config: PlatformConfig, createApplication: (options: ApplicationOptions) => Application) {
    const orgs = new Map<string, Promise<Org | null>>();

    async function load(slug: string): Promise<Org | null> {
        const row = await database.organization.findUnique({ where: { slug } });
        if (!row || row.status !== 'READY' || !row.databaseUrl) return null;
        const prisma = createDatabaseClient(decryptUrl(config.secret, row.databaseUrl));
        const runtime = createApplication({
            prisma, jwtSecret: orgJwtSecret(config, row.id), emailTransporter: transport, org: { frontendBase: orgFrontend(config, slug) },
        });
        return { slug, runtime, prisma, active: 0, maintainedAt: 0 };
    }

    async function find(slug: string): Promise<Org | null> {
        if (!SLUG.test(slug)) return null;
        let entry = orgs.get(slug);
        if (!entry) {
            entry = load(slug);
            orgs.set(slug, entry);
            const forget = () => { if (orgs.get(slug) === entry) orgs.delete(slug); };
            // An unknown address is remembered briefly, so guessing does not keep the control database busy.
            entry.then(org => { if (!org) setTimeout(forget, UNKNOWN_FOR_MS).unref(); }, forget);
        }
        return entry;
    }

    /** A new organisation may have been looked up, and remembered as unknown, before it was ready. */
    const recheck = (slug: string) => { void orgs.get(slug)?.then(org => { if (!org) orgs.delete(slug); }, () => {}); };

    async function unload(org: Org) {
        orgs.delete(org.slug);
        clearTimeout(org.idle);
        clearTimeout(org.outbox);
        await new Promise<void>(resolve => { void org.runtime.io.close(() => resolve()); });
        await org.prisma.$disconnect();
    }

    /** Marks the organisation busy; call the result when done. */
    async function enter(org: Org): Promise<() => void> {
        org.active++;
        clearTimeout(org.idle);
        await org.disconnecting;
        let left = false;
        return () => {
            if (left) return;
            left = true;
            if (--org.active === 0) rest(org);
        };
    }

    function rest(org: Org) {
        if (Date.now() - org.maintainedAt > MAINTENANCE_EVERY_MS) return void maintain(org);
        clearTimeout(org.idle);
        org.idle = setTimeout(() => {
            // Prisma reconnects by itself on the next query.
            org.disconnecting = org.prisma.$disconnect().catch(() => {}).finally(() => { org.disconnecting = undefined; });
            org.idle = setTimeout(() => {
                if (org.runtime.io.engine.clientsCount === 0) void unload(org).catch(error => console.error(`Unloading ${org.slug} failed:`, error));
            }, UNLOAD_AFTER_MS - DISCONNECT_AFTER_MS);
            org.idle.unref();
        }, DISCONNECT_AFTER_MS);
        org.idle.unref();
    }

    /** The scheduled clean-up of the main application, run after activity instead of on a clock. */
    async function maintain(org: Org) {
        org.maintainedAt = Date.now();
        const leave = await enter(org);
        try {
            org.runtime.jobs.cleanExpiredOTPs();
            org.runtime.jobs.cleanExpiredUsedTokens();
            await org.runtime.jobs.cleanupOldNotifications();
            await org.prisma.publicAccessToken.deleteMany({ where: removablePublicAccessTokens(new Date()) });
        } catch (error) { console.error(`Clean-up of ${org.slug} failed:`, error); }
        finally { leave(); }
    }

    function scheduleOutbox(org: Org, pass = 0) {
        clearTimeout(org.outbox);
        const delay = OUTBOX_DELAYS_MS[pass];
        if (delay === undefined || !outboxEnabled()) return;
        org.outbox = setTimeout(async () => {
            const leave = await enter(org);
            await org.runtime.jobs.processEmailOutbox().finally(leave);
            scheduleOutbox(org, pass + 1);
        }, delay);
        org.outbox.unref();
    }

    const errorCors = createHttpCors();
    async function serve(req: Request, res: Response, next: NextFunction) {
        const fail = (status: number, error: string) => errorCors(req, res, () => res.status(status).json({ error }));
        let org: Org | null;
        try { org = await find(req.params.slug!); }
        catch (error) {
            console.error('Organisation lookup failed:', error);
            return fail(503, 'The service is temporarily unavailable. Please try again.');
        }
        if (!org) return fail(404, 'This organisation address does not exist.');
        const leave = await enter(org);
        res.once('close', leave);
        if (req.method !== 'GET' && req.method !== 'OPTIONS') res.once('finish', () => scheduleOutbox(org));
        if (/^\/socket\.io\/?(\?|$)/.test(req.url)) return org.runtime.io.engine.handleRequest(req as any, res as any);
        org.runtime.app(req, res, next);
    }

    function mount(app: Express, httpServer: HttpServer) {
        app.use('/o/:slug', (req, res, next) => { serve(req, res, next).catch(next); });
        httpServer.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
            const url = req.url ?? '';
            if (/^\/socket\.io\/?(\?|$)/.test(url)) return; // the main application's own socket server
            const slug = /^\/o\/([^/?]+)\/socket\.io\/?(\?|$)/.exec(url)?.[1];
            socket.on('error', () => socket.destroy());
            if (!slug) return void socket.destroy();
            find(slug).then(async org => {
                if (!org) return socket.destroy();
                const leave = await enter(org);
                // The handshake reads the user; afterwards an open socket needs no database.
                setTimeout(leave, 15_000).unref();
                org.runtime.io.engine.handleUpgrade(req as any, socket as any, head);
            }).catch(error => { console.error('Organisation socket failed:', error); socket.destroy(); });
        });
    }

    async function stop() {
        const loaded = await Promise.allSettled(orgs.values());
        await Promise.allSettled(loaded.map(result => result.status === 'fulfilled' && result.value ? unload(result.value) : undefined));
    }
    return { mount, recheck, stop };
}
