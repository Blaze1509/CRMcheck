import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createDatabaseClient } from '../../config/database.js';
import { HttpError } from '../../errors/HttpError.js';
import { organisationReadyMail, type MailTransport } from '../../integrations/email.js';
import { credentialStamp } from '../auth/sessions.js';
import { decryptUrl, encryptUrl, orgFrontend, type ControlDatabase, type PlatformConfig } from './config.js';
import { deployMigrations } from './migrations.js';
import { createNeonClient, ProvisionError } from './neon.js';

const INVITE_DAYS = 7;
/** Longer than every step's own time limit together, so a live run is never started twice. */
const LEASE_MS = 10 * 60_000;
type CrmDatabase = ReturnType<typeof createDatabaseClient>;

const owner = (crm: CrmDatabase) => crm.user.findFirst({ where: { role: 'HOST' }, orderBy: { id: 'asc' }, select: { id: true, password: true } });

function secret(value: unknown, label: string): string {
    if (typeof value !== 'string' || value.length < 8 || Buffer.byteLength(value) > 72) throw new HttpError(400, `${label} needs 8 to 72 characters.`);
    return value;
}

/** Turns an accepted request into a working organisation. Every step can be repeated, so Retry continues where it stopped. */
export function createProvisioner(database: ControlDatabase, transport: MailTransport, config: PlatformConfig, onReady: (slug: string) => void) {
    const timers = new Set<NodeJS.Timeout>();
    const running = new Set<Promise<void>>();

    async function withCrm<T>(encryptedUrl: string, work: (crm: CrmDatabase) => Promise<T>): Promise<T> {
        const crm = createDatabaseClient(decryptUrl(config.secret, encryptedUrl));
        try { return await work(crm); } finally { await crm.$disconnect(); }
    }

    async function waitUntilReachable(crm: CrmDatabase) {
        for (let attempt = 1; ; attempt++) {
            try { await crm.$queryRaw`SELECT 1`; return; }
            catch {
                if (attempt >= 10) throw new ProvisionError('The new database did not start in time. Press Retry.');
                await new Promise(resolve => setTimeout(resolve, 2000));
            }
        }
    }

    async function build(id: number) {
        let org = await database.organization.findUniqueOrThrow({ where: { id }, include: { request: true } });
        if (!org.request) throw new ProvisionError('The demo request behind this organisation was deleted.');
        if (!org.databaseUrl) {
            if (!config.neon) throw new ProvisionError('NEON_API_KEY is not set on the server.');
            const projectName = org.projectName ?? `callflow-${org.slug}-${randomBytes(4).toString('hex')}`;
            if (!org.projectName) await database.organization.update({ where: { id }, data: { projectName } });
            const project = await createNeonClient(config.neon).ensureProject(projectName);
            org = await database.organization.update({
                where: { id }, data: { neonProjectId: project.id, databaseUrl: encryptUrl(config.secret, project.url) }, include: { request: true },
            });
        }
        const { contactName, email, phone } = org.request!;
        await withCrm(org.databaseUrl!, async crm => {
            await waitUntilReachable(crm);
            await deployMigrations('crm', decryptUrl(config.secret, org.databaseUrl!));
            await crm.$executeRaw`UPDATE "WorkspaceConfiguration" SET settings = ${JSON.stringify({ name: org.name, logo: '', roles: [] })}::jsonb WHERE id = 1 AND settings->>'name' IS NULL`;
            if (!await owner(crm)) {
                // Nobody knows this password; the invitation replaces it.
                const unusable = await bcrypt.hash(randomBytes(32).toString('base64url'), 10);
                await crm.user.create({ data: { username: 'owner', password: unusable, secretPassword: unusable, email, phone, role: 'HOST' } });
            }
        });
        await database.organization.update({ where: { id }, data: { status: 'READY', readyAt: new Date(), lastError: null, lockedUntil: null } });
        onReady(org.slug);
        console.log(`Organisation ${org.slug} is ready`);
        await invite(id, contactName, email);
    }

    async function invite(id: number, contactName: string, email: string): Promise<boolean> {
        const org = await database.organization.findUniqueOrThrow({ where: { id } });
        try {
            const host = await withCrm(org.databaseUrl!, owner);
            // Bound to the current password, so the link stops working as soon as it has been used.
            const token = jwt.sign({ o: id, s: credentialStamp(host!.password, config.signingKey) }, config.signingKey, { expiresIn: `${INVITE_DAYS}d`, audience: 'org-invite' });
            await transport.sendMail(organisationReadyMail(email, contactName, org.name, `${orgFrontend(config, org.slug)}/login`, `${config.frontendUrl}/activate#${token}`, INVITE_DAYS));
            await database.organization.update({ where: { id }, data: { invitedAt: new Date(), inviteError: null } });
            return true;
        } catch (error) {
            console.error(`Invitation for organisation ${org.slug} not sent: ${(error as Error).message}`);
            await database.organization.update({ where: { id }, data: { inviteError: 'The login email could not be sent. Check the email settings, then send it again.' } });
            return false;
        }
    }

    /** Starts (or restarts) creation in the background. False when it is ready or another run holds it. */
    async function start(id: number): Promise<boolean> {
        const now = new Date();
        const claim = await database.organization.updateMany({
            where: { id, status: { not: 'READY' }, OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }] },
            data: { status: 'CREATING', lastError: null, lockedUntil: new Date(now.getTime() + LEASE_MS) },
        });
        if (claim.count !== 1) return false;
        const run: Promise<void> = build(id).catch(async error => {
            console.error(`Creating organisation #${id} failed: ${(error as Error).message}`);
            const lastError = error instanceof ProvisionError ? error.message.slice(0, 500) : 'Something went wrong while setting up the database. Details are in the server log.';
            await database.organization.updateMany({ where: { id, status: 'CREATING' }, data: { status: 'FAILED', lastError, lockedUntil: null } });
        }).catch(error => { console.error(`Organisation #${id} status could not be saved: ${(error as Error).message}`); })
            .finally(() => { running.delete(run); });
        running.add(run);
        return true;
    }

    /** After a restart: continue whatever the previous process did not finish, once its lease has ended. */
    async function resume() {
        for (const { id, lockedUntil } of await database.organization.findMany({ where: { status: 'CREATING' }, select: { id: true, lockedUntil: true } })) {
            const timer = setTimeout(() => {
                timers.delete(timer);
                start(id).catch(error => console.error(`Organisation #${id} could not be resumed: ${(error as Error).message}`));
            }, Math.max(0, (lockedUntil?.getTime() ?? 0) - Date.now()) + 1000);
            timer.unref();
            timers.add(timer);
        }
    }

    async function resend(id: number) {
        const org = await database.organization.findUniqueOrThrow({ where: { id }, include: { request: true } });
        if (org.status !== 'READY' || !org.request) throw new HttpError(409, 'The organisation is not ready yet.');
        if (org.activatedAt) throw new HttpError(409, 'The customer has already set up their login.');
        if (!await invite(id, org.request.contactName, org.request.email)) throw new HttpError(502, 'The email could not be sent. Check the email settings.');
    }

    async function withInvite<T>(token: string, work: (org: { id: number; name: string; slug: string }, crm: CrmDatabase, host: { id: number; password: string }) => Promise<T>): Promise<T> {
        const invalid = () => new HttpError(401, 'This link has expired or was already used. If you have set up your login, sign in instead.');
        let claims: jwt.JwtPayload;
        try { claims = jwt.verify(token, config.signingKey, { algorithms: ['HS256'], audience: 'org-invite' }) as jwt.JwtPayload; }
        catch { throw invalid(); }
        const org = await database.organization.findUnique({ where: { id: claims.o } });
        if (!org || org.status !== 'READY' || org.activatedAt) throw invalid();
        return withCrm(org.databaseUrl!, async crm => {
            const host = await owner(crm);
            if (!host || credentialStamp(host.password, config.signingKey) !== claims.s) throw invalid();
            return work(org, crm, host);
        });
    }

    const invitation = (token: string) => withInvite(token, async org => ({ organisation: org.name }));

    const activate = (token: string, body: Record<string, unknown>) => withInvite(token, async (org, crm, host) => {
        const username = typeof body.username === 'string' ? body.username.trim() : '';
        if (!/^[\p{L}\p{N}][\p{L}\p{N} ._-]{1,48}[\p{L}\p{N}]$/u.test(username)) throw new HttpError(400, 'The username needs 3 to 50 letters, numbers, spaces, dots, hyphens or underscores.');
        const password = secret(body.password, 'The password'), secretPassword = secret(body.secretPassword, 'The secret password');
        if (password === secretPassword) throw new HttpError(400, 'Choose a secret password that differs from the password.');
        const { count } = await crm.user.updateMany({
            where: { id: host.id, password: host.password }, // two submissions at once: only one wins
            data: { username, password: await bcrypt.hash(password, 10), secretPassword: await bcrypt.hash(secretPassword, 10) },
        });
        if (!count) throw new HttpError(409, 'This login was already set up.');
        await database.organization.update({ where: { id: org.id }, data: { activatedAt: new Date() } });
        return { loginUrl: `${orgFrontend(config, org.slug)}/login` };
    });

    function stop() { for (const timer of timers) clearTimeout(timer); timers.clear(); }
    /** For tests: waits for background runs. */
    const settled = () => Promise.all(running);
    return { start, resume, resend, invitation, activate, stop, settled };
}
export type Provisioner = ReturnType<typeof createProvisioner>;
