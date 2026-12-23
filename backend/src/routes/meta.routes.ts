import { randomUUID, timingSafeEqual } from 'node:crypto';
import type { Express, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { whatsappPhone } from '../integrations/whatsapp.js';
import { getPermissions } from '../middleware/customPermissions.js';
import { credentialStamp } from '../services/auth/sessions.js';
import { callScope } from '../services/callList.js';
import { AgentQueryError, isAgentOperation, runAgentQuery, visiblePages } from '../services/metaAgent.js';
import type { RouteDependencies } from '../types/dependencies.js';

const issuer = 'callflow-meta';
const staff = new Set(['HOST', 'ADMIN', 'ENGINEER', 'SALES_EXECUTIVE', 'TALLY_CALLER',
    'SALES_ADMIN', 'ACCOUNTANT', 'COMPANY_PAYROLL', 'COMPANY_BASED_ACCESS']);
const callFields = {
    status: true, category: true, assignedTo: true, assignedBy: true, customerName: true,
    phone: true, address: true, problem: true, engineerRemark: true,
} as const;

function equal(left: string, right: string) {
    const a = Buffer.from(left), b = Buffer.from(right);
    return a.length === b.length && timingSafeEqual(a, b);
}

export function registerMetaRoutes(app: Express, deps: RouteDependencies) {
    const secret = process.env.META_BRIDGE_SECRET;
    if (!secret || secret.length < 32 || process.env.META_BRIDGE_ENABLED !== 'true') return;
    // Optional: when set, only this one WhatsApp number may link (single-number pilot). When empty, every staff
    // member whose CallFlow profile phone matches their WhatsApp number can link.
    const pilotPhone = process.env.META_PILOT_PHONE?.trim().replace(/^\+/, '') || undefined;
    const database = process.env.META_PILOT_DB_NAME;
    if ((pilotPhone && !/^[1-9][0-9]{7,14}$/.test(pilotPhone)) || !database ||
        !/^[a-zA-Z0-9_]{1,63}$/.test(database) || process.env.NODE_ENV === 'production') return;
    let neonBranch: string | undefined;
    try {
        const url = new URL(process.env.DATABASE_URL || '');
        const hostname = process.env.META_PILOT_DB_HOST;
        const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
        const verifiedNeonHost = url.hostname.endsWith('.neon.tech') && url.hostname === hostname;
        if (!['postgresql:', 'postgres:'].includes(url.protocol) ||
            !(local || verifiedNeonHost) ||
            decodeURIComponent(url.pathname) !== '/' + database) return;
        if (verifiedNeonHost) {
            neonBranch = process.env.META_PILOT_NEON_BRANCH_ID;
            if (!neonBranch || !/^br-[a-z0-9-]+$/.test(neonBranch)) return;
        }
    } catch { return; }
    const { prisma, authMiddleware } = deps;
    const isPilotDatabase = async () => {
        const [row] = await prisma.$queryRaw<{ database: string; branch: string | null }[]>
            `SELECT current_database() AS database, current_setting('neon.branch_id', true) AS branch`;
        return row?.database === database && (!neonBranch || row.branch === neonBranch);
    };
    const phone = (value: string) => whatsappPhone(value, process.env.WHATSAPP_DEFAULT_COUNTRY_CODE || '91');
    const sign = (payload: object, audience: string, expiresIn: number) =>
        jwt.sign(payload, secret, { issuer, audience, expiresIn, jwtid: randomUUID() });
    const verify = (token: unknown, audience: string) => {
        if (typeof token !== 'string' || token.length > 2048) return null;
        try {
            const result = jwt.verify(token, secret, { issuer, audience, algorithms: ['HS256'] });
            return typeof result === 'string' ? null : result;
        } catch { return null; }
    };
    const actor = async (id: number) => prisma.user.findFirst({
        where: { id, workspaceId: 1 },
        select: { id: true, workspaceId: true, username: true, phone: true, role: true, password: true, brandName: true },
    });
    const isStaff = (role: string) => staff.has(role) || role.startsWith('custom:');
    /** The profile phone as a WhatsApp number, if this number may use the assistant. */
    const allowedPhone = (value: string) => {
        const number = phone(value);
        return number && (!pilotPhone || number === pilotPhone) ? number : null;
    };
    const validSender = (value: unknown): value is string => typeof value === 'string' && /^[1-9][0-9]{7,14}$/.test(value) &&
        (!pilotPhone || value === pilotPhone);

    app.get('/meta/link', authMiddleware, (req, res) => res.json({
        enabled: req.user?.workspaceId === 1 && isStaff(req.user.role) && !!req.accountProfile &&
            !!allowedPhone(req.accountProfile.phone),
    }));
    app.post('/meta/link', authMiddleware, async (req, res) => {
        try {
            const user = await actor(req.user!.id);
            const number = user && allowedPhone(user.phone);
            if (!user || !number || !isStaff(user.role)) return res.sendStatus(403);
            if (!(await isPilotDatabase())) return res.sendStatus(503);
            return res.json({ command: 'LINK ' + sign({
                id: user.id, phone: number, stamp: credentialStamp(user.password, secret),
            }, 'link', 300) });
        } catch { return res.sendStatus(503); }
    });

    app.post('/internal/meta', async (req: Request, res: Response) => {
        if (!equal(req.get('Authorization') || '', 'Bearer ' + secret)) return res.sendStatus(401);
        const { operation, sender, token, replyTo, callId, field, summary, name, args } = req.body ?? {};
        if (operation === 'pilotCheck') {
            if (sender !== undefined && !validSender(sender)) return res.sendStatus(403);
            try {
                return await isPilotDatabase() ? res.json({ ready: true }) : res.sendStatus(503);
            } catch { return res.sendStatus(503); }
        }
        if (!validSender(sender)) return res.sendStatus(403);
        const claims = verify(token, operation === 'link' ? 'link' : 'session');
        if (!claims || claims.phone !== sender || !Number.isSafeInteger(claims.id) || typeof claims.stamp !== 'string') return res.sendStatus(403);
        try {
            if (!(await isPilotDatabase())) return res.sendStatus(503);
            const user = await actor(claims.id);
            if (!user || !isStaff(user.role) || phone(user.phone) !== sender ||
                !equal(claims.stamp, credentialStamp(user.password, secret))) return res.sendStatus(403);
            if (operation === 'link') {
                return res.json({ token: sign({ id: user.id, phone: sender, stamp: claims.stamp }, 'session', 86400),
                    id: user.id, ticket: claims.jti });
            }
            const custom = user.role.startsWith('custom:');
            const permissions = custom ? await getPermissions(prisma, user) : {};
            const canViewCalls = custom
                ? Array.isArray(permissions.Dashboard) && permissions.Dashboard.includes('View')
                : ['HOST', 'ADMIN', 'ENGINEER'].includes(user.role);
            const session = { id: user.id, username: user.username, role: user.role, workspaceId: user.workspaceId,
                ...(user.brandName ? { brandName: user.brandName } : {}) };
            if (operation === 'identity') return res.json({
                id: user.id, username: user.username, role: user.role, workspaceId: user.workspaceId, canViewCalls,
                pages: visiblePages(user.role, permissions),
            });
            if (operation === 'query') {
                // Read-only assistant queries; each re-applies the website's page access and record scope.
                if (!isAgentOperation(name)) return res.sendStatus(400);
                try {
                    return res.json(await runAgentQuery(prisma, session, permissions, name, args));
                } catch (error) {
                    if (error instanceof AgentQueryError) return res.status(error.status).json({ error: error.message });
                    throw error;
                }
            }
            if (!canViewCalls) return res.sendStatus(404);
            const scope = callScope(session);
            if (operation === 'list') {
                return res.json(await prisma.call.findMany({
                    where: { AND: [scope, { assignedTo: user.username, status: { not: 'COMPLETED' } }] },
                    select: { id: true, status: true, category: true }, orderBy: { id: 'desc' }, take: 10,
                }));
            }
            let id = callId;
            if (id === null && typeof replyTo === 'string' && replyTo.length <= 255) {
                const alert = await prisma.whatsAppMessage.findFirst({
                    where: { providerId: replyTo, phone: sender, status: 'ACCEPTED',
                        template: process.env.WHATSAPP_ASSIGNMENT_TEMPLATE || 'callflow_assignment_v1' },
                    select: { parameters: true },
                });
                id = Array.isArray(alert?.parameters) ? Number(alert.parameters[0]) : null;
            }
            if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) return res.sendStatus(404);
            if (operation === 'call') {
                if (typeof field !== 'string' || !Object.prototype.hasOwnProperty.call(callFields, field)) return res.sendStatus(400);
                const record = await prisma.call.findFirst({
                    where: { AND: [scope, { id }] }, select: { id: true, [field]: true },
                });
                return record ? res.json(record) : res.sendStatus(404);
            }
            if (operation !== 'escalate' || typeof summary !== 'string' || !summary.trim() ||
                summary.length > 600) return res.sendStatus(400);
            const owner = process.env.META_OWNER_ROLE || 'HOST';
            const result = await prisma.$transaction(async tx => {
                const record = await tx.call.findFirst({ where: { AND: [scope, { id }] }, select: { id: true } });
                if (!record) return null;
                const matches = await tx.workspaceRole.findMany({
                    where: { workspaceId: user.workspaceId, OR: [{ id: owner }, { name: { equals: owner, mode: 'insensitive' } }] },
                    select: { id: true },
                });
                const role = staff.has(owner) ? owner : matches.length === 1 ? matches[0]!.id : null;
                if (!role) return [];
                const recipients = await tx.user.findMany({
                    where: { workspaceId: user.workspaceId, role }, select: { username: true },
                });
                return Promise.all(recipients.map(recipient => tx.notification.create({
                    data: { userId: recipient.username, type: 'meta_escalation',
                        message: `WhatsApp issue for call #${id} from ${user.username}: ${summary}`, callId: id },
                })));
            });
            if (!result) return res.sendStatus(404);
            for (const item of result) deps.emitToAll('notification_created', item);
            return res.json({ count: result.length });
        } catch { return res.sendStatus(503); }
    });
}
