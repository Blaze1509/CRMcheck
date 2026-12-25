import jwt from 'jsonwebtoken';
import { demoRequestMail, type MailTransport } from '../../integrations/email.js';
import { HttpError } from '../../errors/HttpError.js';
import { orgFrontend, type ControlDatabase, type PlatformConfig } from './config.js';
import type { Provisioner } from './provisioner.js';

const REVIEW_DAYS = 14;
const MAX_SEND_ATTEMPTS = 8;
/** Caps what a bot can store and mail in a day, whatever address it claims to come from. */
export const MAX_REQUESTS_PER_DAY = 50;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Any fixed number; it names the database lock that lets one demo request in at a time. */
const SUBMIT_LOCK = 7_301_001;
const RESERVED_SLUGS = new Set([
    // Also subdomains, so names a company or mail server commonly uses on its own domain are kept free.
    'admin', 'api', 'app', 'auth', 'autodiscover', 'blog', 'cdn', 'dev', 'docs', 'email', 'ftp', 'help', 'imap', 'login', 'mail',
    'ns1', 'ns2', 'platform', 'pop', 'share', 'smtp', 'staging', 'static', 'status', 'support', 'webmail', 'www',
]);

function text(value: unknown, label: string, max: number, min = 1): string {
    const clean = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
    if (clean.length < min || clean.length > max) throw new HttpError(400, `Please check: ${label}`);
    return clean;
}
const optional = (value: unknown, label: string, max: number) =>
    value === undefined || value === null || (typeof value === 'string' && !value.trim()) ? null : text(value, label, max);

export function parseDemoRequest(body: Record<string, unknown>, now = new Date()) {
    let phone = text(body.phone, 'phone number', 20).replace(/\D/g, '');
    if (phone.length === 12 && phone.startsWith('91')) phone = phone.slice(2);
    if (phone.length !== 10) throw new HttpError(400, 'Please check: phone number');
    const email = text(body.email, 'email', 255).toLowerCase();
    if (!/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email)) throw new HttpError(400, 'Please check: email');
    const preferredDate = text(body.date, 'preferred date', 10);
    const day = Date.parse(`${preferredDate}T00:00:00Z`);
    // One day of slack: "today" differs between the visitor's time zone and the server's.
    if (!/^\d{4}-\d{2}-\d{2}$/.test(preferredDate) || !(day >= now.getTime() - 2 * DAY_MS && day <= now.getTime() + 366 * DAY_MS)) {
        throw new HttpError(400, 'Please check: preferred date');
    }
    return {
        contactName: text(body.name, 'your name', 100, 2), businessName: text(body.business, 'business name', 120, 2),
        phone, email, city: optional(body.city, 'city', 100), teamSize: text(body.team, 'team size', 40),
        plan: text(body.plan, 'plan', 60), preferredDate, preferredSlot: text(body.slot, 'preferred time', 40),
        note: optional(body.note, 'note', 1000),
    };
}

export function suggestSlug(name: string) {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/^-+|-+$/g, '');
}

export function createDemoRequestService(database: ControlDatabase, transport: MailTransport, config: PlatformConfig, provisioner: Provisioner) {
    let timer: NodeJS.Timeout | undefined;
    let running = false, again = false, stopped = false;

    const reviewUrl = (notificationId: number) => {
        const token = jwt.sign({ n: notificationId }, config.signingKey, { expiresIn: `${REVIEW_DAYS}d`, audience: 'demo-review' });
        // After "#", so the token never reaches a server log or a Referer header.
        return `${config.frontendUrl}/review-demo#${token}`;
    };

    async function sendOne(id: number) {
        const now = new Date();
        // Claim first (compare-and-set); a crash mid-send is retried after the five-minute lease.
        const claim = await database.founderNotification.updateMany({
            where: { id, status: 'PENDING', nextAttemptAt: { lte: now } },
            data: { attempts: { increment: 1 }, nextAttemptAt: new Date(now.getTime() + 5 * 60_000) },
        });
        if (claim.count !== 1) return;
        const row = await database.founderNotification.findUniqueOrThrow({ where: { id }, include: { request: true } });
        try {
            await transport.sendMail(demoRequestMail(row.email, row.request, reviewUrl(id), REVIEW_DAYS));
            await database.founderNotification.update({ where: { id }, data: { status: 'SENT', sentAt: new Date(), lastError: null } });
        } catch (error) {
            const lastError = String((error as Error)?.message ?? error).slice(0, 500);
            const failed = row.attempts >= MAX_SEND_ATTEMPTS;
            console.error(`Demo request #${row.requestId} email ${failed ? 'failed permanently' : 'will be retried'}: ${lastError}`);
            await database.founderNotification.update({ where: { id }, data: failed ? { status: 'FAILED', lastError }
                : { lastError, nextAttemptAt: new Date(Date.now() + Math.min(60 * 60_000, 30_000 * 2 ** (row.attempts - 1))) } });
        }
    }

    /** Sends due emails, then sleeps until the next retry. With nothing pending there is no timer, so Neon can sleep. */
    async function sendDue(): Promise<void> {
        if (stopped) return;
        if (running) { again = true; return; }
        running = true;
        clearTimeout(timer);
        try {
            do {
                again = false;
                const due = await database.founderNotification.findMany({
                    where: { status: 'PENDING', nextAttemptAt: { lte: new Date() } }, orderBy: { id: 'asc' }, take: 50, select: { id: true },
                });
                for (const { id } of due) await sendOne(id);
            } while (again);
            const next = await database.founderNotification.findFirst({ where: { status: 'PENDING' }, orderBy: { nextAttemptAt: 'asc' }, select: { nextAttemptAt: true } });
            if (next && !stopped) timer = setTimeout(() => { void sendDue(); }, Math.max(1000, next.nextAttemptAt.getTime() - Date.now()));
        } catch (error) {
            console.error('Demo request emails could not be processed:', error);
            if (!stopped) timer = setTimeout(() => { void sendDue(); }, 5 * 60_000);
        } finally {
            running = false;
            timer?.unref();
        }
    }

    async function submit(body: Record<string, unknown>): Promise<void> {
        const data = parseDemoRequest(body);
        const dayAgo = new Date(Date.now() - DAY_MS);
        const created = await database.$transaction(async tx => {
            // Held until the transaction ends, so simultaneous requests cannot all pass the checks below.
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(${SUBMIT_LOCK}::bigint)`;
            // A repeated click or resubmission within a day is one request, not a second email. The first one is left
            // as it was: nothing proves that the sender is the same person.
            const duplicate = await tx.demoRequest.findFirst({
                where: { email: data.email, businessName: data.businessName, status: 'PENDING', createdAt: { gte: dayAgo } }, select: { id: true },
            });
            if (duplicate) return false;
            if (await tx.demoRequest.count({ where: { createdAt: { gte: dayAgo } } }) >= MAX_REQUESTS_PER_DAY) {
                throw new HttpError(429, 'We are receiving too many requests right now. Please try again tomorrow.');
            }
            await tx.demoRequest.create({ data: { ...data, notifications: { create: config.founderEmails.map(email => ({ email })) } } });
            return true;
        }, { maxWait: 10_000, timeout: 15_000 });
        if (created) void sendDue();
    }

    /** The co-founder and request behind a review link. */
    async function open(token: string) {
        let id: unknown;
        try { id = (jwt.verify(token, config.signingKey, { algorithms: ['HS256'], audience: 'demo-review' }) as jwt.JwtPayload).n; }
        catch { throw new HttpError(401, 'This review link is invalid or has expired.'); }
        const row = Number.isInteger(id) ? await database.founderNotification.findUnique({
            where: { id: id as number }, include: { request: { include: { organization: { select: { id: true, name: true, slug: true, status: true, lastError: true, lockedUntil: true, invitedAt: true, inviteError: true, activatedAt: true } } } } },
        }) : null;
        // Removing someone from FOUNDER_EMAILS also stops the links they already received.
        if (!row || !config.founderEmails.includes(row.email)) throw new HttpError(401, 'This review link is invalid or has expired.');
        return row;
    }

    async function review(token: string) {
        const { request, email } = await open(token);
        const { organization, ...details } = request;
        return {
            reviewer: email, suggestedSlug: suggestSlug(request.businessName),
            request: { ...details, organization: organization && { ...organization, loginUrl: `${orgFrontend(config, organization.slug)}/login` } },
        };
    }

    async function decide(token: string, body: Record<string, unknown>) {
        const { request, email } = await open(token);
        const decision = { decidedBy: email, decidedAt: new Date() };
        const alreadyDecided = () => new HttpError(409, 'This request has already been decided.');
        if (body.decision === 'reject') {
            const rejectReason = optional(body.reason, 'reason', 500);
            const { count } = await database.demoRequest.updateMany({ where: { id: request.id, status: 'PENDING' }, data: { ...decision, status: 'REJECTED', rejectReason } });
            if (!count) throw alreadyDecided();
            return;
        }
        if (body.decision === 'retry' || body.decision === 'resend') {
            const id = request.organization?.id;
            if (!id) throw new HttpError(409, 'This request has no organisation.');
            if (body.decision === 'resend') return void await provisioner.resend(id);
            if (!await provisioner.start(id)) throw new HttpError(409, 'The organisation is already being created or is ready.');
            return;
        }
        if (body.decision !== 'accept') throw new HttpError(400, 'Choose accept or reject.');
        const name = text(body.name, 'organisation name', 120, 2);
        const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
        if (!/^(?!xn--)[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(slug)) throw new HttpError(400, 'The address needs 3 to 40 lowercase letters, numbers or hyphens.');
        if (RESERVED_SLUGS.has(slug)) throw new HttpError(409, 'That address is reserved. Choose another.');
        try {
            const id = await database.$transaction(async tx => {
                // Only one co-founder can move the request out of PENDING, so only one organisation is created.
                const { count } = await tx.demoRequest.updateMany({ where: { id: request.id, status: 'PENDING' }, data: { ...decision, status: 'APPROVED' } });
                if (!count) throw alreadyDecided();
                return (await tx.organization.create({ data: { name, slug, requestId: request.id }, select: { id: true } })).id;
            });
            await provisioner.start(id);
        } catch (error) {
            if ((error as { code?: string }).code === 'P2002') throw new HttpError(409, 'That address is already taken. Choose another.');
            throw error;
        }
    }

    function stop() { stopped = true; clearTimeout(timer); }
    return { submit, review, decide, sendDue, stop };
}
