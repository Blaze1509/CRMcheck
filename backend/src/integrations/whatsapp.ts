import type { PrismaClient } from '@prisma/client';

export function whatsappConfig(env: NodeJS.ProcessEnv = process.env) {
    const enabled = env.WHATSAPP_ENABLED === 'true';
    const config = {
        enabled, token: env.WHATSAPP_ACCESS_TOKEN || '', phoneId: env.WHATSAPP_PHONE_NUMBER_ID || '',
        version: env.WHATSAPP_API_VERSION || 'v27.0', language: env.WHATSAPP_TEMPLATE_LANGUAGE || 'en',
        assignment: env.WHATSAPP_ASSIGNMENT_TEMPLATE || 'callflow_assignment_v1',
        deletion: env.WHATSAPP_DELETION_TEMPLATE || 'callflow_deletion_v1',
        countryCode: env.WHATSAPP_DEFAULT_COUNTRY_CODE || '91',
        website: env.WHATSAPP_WEBSITE_URL || env.FRONTEND_ORIGIN || 'http://localhost:5173',
    };
    if (enabled && (!config.token || !/^\d+$/.test(config.phoneId) || !/^v\d+\.\d+$/.test(config.version))) {
        throw new Error('WhatsApp requires WHATSAPP_ACCESS_TOKEN, a numeric WHATSAPP_PHONE_NUMBER_ID and a valid WHATSAPP_API_VERSION');
    }
    if (!/^https?:$/.test(new URL(config.website).protocol)) throw new Error('WhatsApp website URL must use HTTP or HTTPS');
    return config;
}
export type WhatsAppConfig = ReturnType<typeof whatsappConfig>;

export function whatsappPhone(value: string, countryCode: string): string | null {
    const input = value.trim();
    if (!/^[+\d\s().-]+$/.test(input)) return null;
    let digits = input.replace(/\D/g, '');
    if (input.startsWith('00')) digits = digits.slice(2);
    else if (!input.startsWith('+') && digits.length === 10) digits = countryCode + digits;
    return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
}

// Template parameter values cannot contain line breaks or tabs.
export function whatsappText(value: unknown, max = 200): string {
    const text = String(value ?? '').replace(/\s+/g, ' ').trim() || 'Not provided';
    return text.length > max ? text.slice(0, max - 3) + '...' : text;
}

export function createWhatsAppService(prisma: PrismaClient, config: WhatsAppConfig, send: typeof fetch = fetch) {
    let timer: NodeJS.Timeout | undefined;
    let running = false;
    /** Recipients: the HOSTs and, for an assignment, the assignee (any role, custom roles included), all limited to
     *  the acting user's workspace when one is given. */
    async function enqueue(template: string, values: string[], assignee?: string, workspaceId?: number) {
        if (!config.enabled) return;
        const users = await prisma.user.findMany({
            where: {
                ...(workspaceId === undefined ? {} : { workspaceId }),
                OR: [{ role: 'HOST' }, ...(assignee ? [{ username: assignee }] : [])],
            },
            select: { phone: true },
        });
        const phones = new Set<string>();
        for (const user of users) {
            const phone = whatsappPhone(user.phone, config.countryCode);
            if (phone) phones.add(phone);
            else console.error('WhatsApp alert skipped: a recipient has an invalid profile phone number');
        }
        if (phones.size) await prisma.whatsAppMessage.createMany({ data: [...phones].map(phone => ({
            phone, template, parameters: values, language: config.language,
        })) });
    }
    async function drain() {
        if (!config.enabled || running) return;
        running = true;
        try {
            // A crash during an HTTP request is ambiguous: do not automatically send it twice.
            await prisma.whatsAppMessage.updateMany({
                where: { status: 'SENDING', updatedAt: { lt: new Date(Date.now() - 120_000) } },
                data: { status: 'UNKNOWN', lastError: 'Interrupted send; verify with provider before retrying' },
            });
            const pending = await prisma.whatsAppMessage.findMany({
                where: { status: 'PENDING', nextAttemptAt: { lte: new Date() } }, orderBy: { id: 'asc' }, take: 20,
            });
            for (const message of pending) {
                const claim = await prisma.whatsAppMessage.updateMany({
                    where: { id: message.id, status: 'PENDING' }, data: { status: 'SENDING', attempts: { increment: 1 } },
                });
                if (!claim.count) continue;
                let response: Response;
                try {
                    response = await send(`https://graph.facebook.com/${config.version}/${config.phoneId}/messages`, {
                        method: 'POST', headers: { Authorization: `Bearer ${config.token}`, 'Content-Type': 'application/json' },
                        signal: AbortSignal.timeout(15_000),
                        body: JSON.stringify({ messaging_product: 'whatsapp', to: message.phone, type: 'template', template: {
                            name: message.template, language: { code: message.language },
                            components: [{ type: 'body', parameters: (message.parameters as string[]).map(text => ({ type: 'text', text })) }],
                        } }),
                    });
                } catch {
                    await prisma.whatsAppMessage.update({ where: { id: message.id }, data: {
                        status: 'UNKNOWN', lastError: 'Network error or timeout; acceptance unknown. Verify before retrying.',
                    } });
                    continue;
                }
                let body: any;
                try { body = await response.json(); } catch { body = {}; }
                const providerId = body.messages?.[0]?.id;
                const retry = (response.status === 429 || response.status >= 500) && message.attempts < 4;
                await prisma.whatsAppMessage.update({ where: { id: message.id }, data: response.ok && providerId ? {
                    status: 'ACCEPTED', providerId, lastError: null,
                } : {
                    status: response.ok ? 'UNKNOWN' : retry ? 'PENDING' : 'FAILED',
                    // Never persist provider error text, which can contain tokens or personal data.
                    lastError: `HTTP ${response.status}; Meta code ${Number(body.error?.code) || 0}`,
                    nextAttemptAt: new Date(Date.now() + Math.min(60 * 60_000, 30_000 * 2 ** message.attempts)),
                } });
            }
        } catch {
            console.error('WhatsApp queue processing failed; check database connectivity and queue migration');
        } finally { running = false; }
    }
    return {
        config, enqueue, drain,
        start() { if (config.enabled && !timer) { timer = setInterval(() => { void drain(); }, 5000); timer.unref(); void drain(); } },
        stop() { if (timer) clearInterval(timer); timer = undefined; },
    };
}
