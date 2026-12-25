import nodemailer from 'nodemailer';
import type { SendMailOptions } from 'nodemailer';
import type SMTPPool from 'nodemailer/lib/smtp-pool/index.js';
import { OTP_TTL_MINUTES, type OtpPurpose } from '../services/auth/otp.js';

/**
 * Outgoing email for CallFlow: one SMTP configuration, one template layout, every message built here.
 *
 * Works with any SMTP provider: a mailbox on your own .com domain (Zoho, Google Workspace, Microsoft 365,
 * Hostinger, GoDaddy, cPanel), or a sending service (Amazon SES, SendGrid, Brevo, Mailgun, Postmark), or Gmail.
 * See backend/.env.example for the variables.
 */

const APP_NAME = 'CallFlow';
const DEFAULT_TIME_ZONE = 'Asia/Kolkata';

/** The part of a Nodemailer transport the app uses (a real transport, the unconfigured stub, or a test fake). */
export interface MailTransport {
    sendMail(mail: SendMailOptions): Promise<unknown>;
    verify?(): Promise<unknown>;
    close?(): void;
}

export interface EmailConfig {
    configured: boolean;
    /** Names of the variables still needed when not configured. */
    missing: string[];
    host: string | undefined;
    port: number;
    secure: boolean;
    requireTLS: boolean;
    user: string | undefined;
    pass: string | undefined;
    from: string | undefined;
    replyTo: string | undefined;
    dkim: { domainName: string; keySelector: string; privateKey: string } | undefined;
}

const env = (source: NodeJS.ProcessEnv, ...names: string[]) => {
    for (const name of names) {
        const value = source[name]?.trim();
        if (value) return value;
    }
    return undefined;
};
const flag = (value: string | undefined) => value === undefined ? undefined : /^(1|true|yes|on)$/i.test(value);

/** Reads SMTP_* (and, for existing deployments, the older EMAIL_* names). Never throws. */
export function emailConfigFromEnv(source: NodeJS.ProcessEnv = process.env): EmailConfig {
    const user = env(source, 'SMTP_USER', 'EMAIL_USER');
    // Older deployments set only EMAIL_USER/EMAIL_PASS and always used Gmail.
    const host = env(source, 'SMTP_HOST', 'EMAIL_HOST') ?? (user ? 'smtp.gmail.com' : undefined);
    const parsedPort = Number(env(source, 'SMTP_PORT', 'EMAIL_PORT'));
    const port = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 587;
    const secure = flag(env(source, 'SMTP_SECURE', 'EMAIL_SECURE')) ?? port === 465;
    let pass = env(source, 'SMTP_PASS', 'EMAIL_PASS');
    // Google shows app passwords in groups of four ("abcd efgh ijkl mnop"); the spaces are not part of it.
    if (pass && host === 'smtp.gmail.com') pass = pass.replace(/\s+/g, '');
    const from = env(source, 'EMAIL_FROM') ?? (user?.includes('@') ? `"${APP_NAME}" <${user}>` : undefined);
    const missing = [
        !host && 'SMTP_HOST',
        !user && 'SMTP_USER',
        !pass && 'SMTP_PASS',
        !from && 'EMAIL_FROM',
    ].filter((name): name is string => Boolean(name));

    const dkimDomain = env(source, 'DKIM_DOMAIN');
    const dkimSelector = env(source, 'DKIM_SELECTOR');
    const dkimKey = env(source, 'DKIM_PRIVATE_KEY')?.replace(/\\n/g, '\n');
    return {
        configured: missing.length === 0,
        missing,
        host, port, secure,
        // Port 587/25 must upgrade with STARTTLS; never send credentials in clear text unless explicitly allowed.
        requireTLS: !secure && flag(env(source, 'SMTP_REQUIRE_TLS')) !== false,
        user, pass, from,
        replyTo: env(source, 'EMAIL_REPLY_TO'),
        dkim: dkimDomain && dkimSelector && dkimKey ? { domainName: dkimDomain, keySelector: dkimSelector, privateKey: dkimKey } : undefined,
    };
}

export class EmailNotConfiguredError extends Error {
    constructor(missing: string[]) {
        super(`Email is not configured (missing ${missing.join(', ')})`);
        this.name = 'EmailNotConfiguredError';
    }
}

/** A pooled SMTP transport, or a stub that refuses to send when the configuration is incomplete. */
export function createEmailTransport(config: EmailConfig = emailConfigFromEnv()): MailTransport {
    if (!config.configured) {
        const error = () => new EmailNotConfiguredError(config.missing);
        return { sendMail: async () => { throw error(); }, verify: async () => { throw error(); }, close: () => {} };
    }
    const options: SMTPPool.Options = {
        host: config.host!,
        port: config.port,
        secure: config.secure,
        requireTLS: config.requireTLS,
        auth: { user: config.user!, pass: config.pass! },
        // Reuse a few authenticated connections instead of a new TLS handshake + login per message.
        pool: true,
        maxConnections: 3,
        maxMessages: 100,
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
        tls: { minVersion: 'TLSv1.2', servername: config.host! },
    };
    if (config.dkim) options.dkim = config.dkim;
    return nodemailer.createTransport(options, {
        from: config.from!,
        ...(config.replyTo ? { replyTo: config.replyTo } : {}),
    });
}

/** Startup check: logs whether the SMTP server accepts the credentials. Never throws. */
export async function verifyEmailTransport(transport: MailTransport, config: EmailConfig = emailConfigFromEnv()) {
    if (!config.configured) {
        console.warn(`Email disabled: set ${config.missing.join(', ')} (OTP and deletion emails will not be sent)`);
        return false;
    }
    try {
        await transport.verify?.();
        console.log(`Email ready: ${config.host}:${config.port} as ${config.user}`);
        return true;
    } catch (error) {
        console.error(`Email check failed for ${config.host}:${config.port}: ${errorMessage(error)}`);
        return false;
    }
}

/** Domain used in Message-IDs: the sender's own domain, so receiving servers see a consistent identity. */
export function messageIdDomain(source: NodeJS.ProcessEnv = process.env) {
    const from = emailConfigFromEnv(source).from ?? '';
    const domain = /@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/.exec(from)?.[1];
    return domain?.toLowerCase() ?? 'callflow.local';
}

// ---------------------------------------------------------------------------------------------------------------
// Templates: every email shares one layout and is sent as HTML plus a plain-text part.

const escapeHtml = (value: unknown) => String(value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function timeZone() {
    const zone = process.env.EMAIL_TIME_ZONE?.trim() || DEFAULT_TIME_ZONE;
    try { new Intl.DateTimeFormat('en-IN', { timeZone: zone }); return zone; }
    catch { return 'UTC'; }
}

/** Server clocks run in UTC on most hosts; dates in emails are shown in EMAIL_TIME_ZONE (default Asia/Kolkata). */
function formatDateTime(date: Date) {
    const zone = timeZone();
    const options = { timeZone: zone, timeZoneName: 'short' } as const;
    return {
        date: date.toLocaleDateString('en-IN', { timeZone: zone, day: '2-digit', month: 'short', year: 'numeric' }),
        time: date.toLocaleTimeString('en-IN', { ...options, hour: '2-digit', minute: '2-digit' }),
    };
}

interface Template {
    subject: string;
    heading: string;
    accent: string;
    intro: string;
    details?: Array<[string, string | number]>;
    code?: string;
    notes?: string[];
    /** One button; the text part shows the link. */
    action?: { label: string; url: string };
}

const automatedHeaders = { 'Auto-Submitted': 'auto-generated', 'X-Auto-Response-Suppress': 'All' };

function render(template: Template) {
    const details = template.details ?? [];
    const notes = template.notes ?? [];
    const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(template.subject)}</title></head>
<body style="margin:0;padding:0;background:#f3f4f6;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:8px;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
<tr><td style="padding:24px 28px 8px;border-top:4px solid ${template.accent};border-radius:8px 8px 0 0;">
<h2 style="margin:0;color:${template.accent};font-size:20px;">${escapeHtml(template.heading)}</h2></td></tr>
<tr><td style="padding:8px 28px;font-size:14px;line-height:1.6;"><p style="margin:0 0 12px;">${escapeHtml(template.intro)}</p></td></tr>
${template.code ? `<tr><td style="padding:8px 28px;"><div style="background:#f3f4f6;border-radius:8px;padding:20px;text-align:center;font-size:32px;font-weight:bold;letter-spacing:6px;color:#111827;">${escapeHtml(template.code)}</div></td></tr>` : ''}
${details.length ? `<tr><td style="padding:8px 28px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;border-radius:8px;font-size:14px;">${details.map(([label, value]) => `<tr><td style="padding:8px 16px;color:#6b7280;width:45%;">${escapeHtml(label)}</td><td style="padding:8px 16px;font-weight:bold;">${escapeHtml(value)}</td></tr>`).join('')}</table></td></tr>` : ''}
${template.action ? `<tr><td align="center" style="padding:16px 28px;"><a href="${escapeHtml(template.action.url)}" style="display:inline-block;background:${template.accent};color:#ffffff;text-decoration:none;font-size:15px;font-weight:bold;padding:13px 26px;border-radius:8px;">${escapeHtml(template.action.label)}</a></td></tr>` : ''}
${notes.length ? `<tr><td style="padding:8px 28px;font-size:13px;line-height:1.6;color:#4b5563;">${notes.map(note => `<p style="margin:0 0 8px;">${escapeHtml(note)}</p>`).join('')}</td></tr>` : ''}
<tr><td style="padding:16px 28px 24px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;">${APP_NAME} Call Management System &middot; This is an automated message.</td></tr>
</table></td></tr></table></body></html>`;
    const text = [
        template.heading,
        '',
        template.intro,
        ...(template.code ? ['', `Code: ${template.code}`] : []),
        ...(details.length ? ['', ...details.map(([label, value]) => `${label}: ${value}`)] : []),
        ...(template.action ? ['', `${template.action.label}: ${template.action.url}`] : []),
        ...(notes.length ? ['', ...notes] : []),
        '',
        `-- ${APP_NAME} Call Management System (automated message)`,
    ].join('\n');
    return { subject: template.subject, html, text, headers: automatedHeaders };
}

const recipients = (emails: Array<string | null | undefined>) =>
    [...new Set(emails.map(email => email?.trim()).filter((email): email is string => Boolean(email && email.includes('@'))))];

export function otpMail(email: string, otp: string, purpose: OtpPurpose = 'host_secret_reset'): SendMailOptions {
    const special = purpose === 'special_admin';
    return {
        to: email,
        ...render({
            subject: special ? `${APP_NAME} - Special Admin Recovery OTP` : `${APP_NAME} - Secret Password Reset OTP`,
            heading: special ? `${APP_NAME} Special Admin Recovery` : `${APP_NAME} Secret Password Reset`,
            accent: '#2563eb',
            intro: special
                ? 'You requested to recover the special admin credentials. Use this one-time code to continue:'
                : 'You requested to reset the secret password used for User Management. Use this one-time code to continue:',
            code: otp,
            notes: [
                `This code expires in ${OTP_TTL_MINUTES} minutes and can be used once.`,
                `Never share this code. ${APP_NAME} staff will never ask for it.`,
                "If you didn't request this, ignore this email and consider changing your password.",
            ],
        }),
    };
}

export interface DemoRequestDetails {
    contactName: string; businessName: string; phone: string; email: string; city: string | null;
    teamSize: string; plan: string; preferredDate: string; preferredSlot: string; note: string | null;
}

/** Asks one co-founder to accept or reject a demo request. The button opens a page; opening it changes nothing. */
export function demoRequestMail(to: string, request: DemoRequestDetails, reviewUrl: string, validDays: number): SendMailOptions {
    return {
        to,
        ...render({
            subject: `New demo request: ${request.businessName}`,
            heading: 'New demo request',
            accent: '#2563eb',
            intro: `${request.contactName} from ${request.businessName} booked a demo on the ${APP_NAME} website.`,
            details: [
                ['Business', request.businessName],
                ['Contact', request.contactName],
                ['Phone', request.phone],
                ['Email', request.email],
                ...(request.city ? [['City', request.city] as [string, string]] : []),
                ['Team size', request.teamSize],
                ['Plan', request.plan],
                ['Preferred time', `${request.preferredDate}, ${request.preferredSlot}`],
                ...(request.note ? [['Note', request.note] as [string, string]] : []),
            ],
            action: { label: 'Accept and create organisation', url: reviewUrl },
            notes: [
                'The button opens a page where you confirm the organisation name, or reject the request.',
                `This link is personal to you and works for ${validDays} days. Do not forward it.`,
            ],
        }),
    };
}

/** Sent once the organisation's database is ready: the customer chooses their own username and passwords. */
export function organisationReadyMail(to: string, contactName: string, organisation: string, loginUrl: string, activateUrl: string, validDays: number): SendMailOptions {
    return {
        to,
        ...render({
            subject: `Your ${APP_NAME} workspace is ready`,
            heading: `Welcome to ${APP_NAME}`,
            accent: '#2563eb',
            intro: `Hello ${contactName}, the ${APP_NAME} workspace for ${organisation} is ready. Choose your username and password to start.`,
            action: { label: 'Set up my login', url: activateUrl },
            details: [['Your login address', loginUrl]],
            notes: [`The button works once, for ${validDays} days. Keep the login address: your whole team signs in there.`],
        }),
    };
}

function deletionNotice(kind: 'calls' | 'services', hostEmails: string[], deletedByName: string, deletedAt: Date, count: number): SendMailOptions {
    const label = kind === 'calls' ? 'Completed Calls' : 'Delivered Services';
    const { date, time } = formatDateTime(deletedAt);
    return {
        to: recipients(hostEmails),
        ...render({
            subject: `${APP_NAME} - ${label} Deleted`,
            heading: `${label} Deletion Notice`,
            accent: '#dc2626',
            intro: `A HOST user has deleted ${label.toLowerCase()} from ${APP_NAME}.`,
            details: [
                ['Deleted by', deletedByName],
                ['Date', date],
                ['Time', time],
                [kind === 'calls' ? 'Calls deleted' : 'Services deleted', count],
            ],
            notes: ["The deleted records were exported to the HOST's device before deletion."],
        }),
    };
}

/** Builders below are shared by the immediate senders and the A12 outbox worker. */
export const deletionMail = (hostEmails: string[], deletedByName: string, deletedAt: Date, callCount: number) =>
    deletionNotice('calls', hostEmails, deletedByName, deletedAt, callCount);
export const serviceDeletionMail = (hostEmails: string[], deletedByName: string, deletedAt: Date, serviceCount: number) =>
    deletionNotice('services', hostEmails, deletedByName, deletedAt, serviceCount);

// ---------------------------------------------------------------------------------------------------------------

const errorMessage = (error: unknown) => (error as Error)?.message ?? String(error);

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(`Email timed out after ${ms / 1000}s`)), ms); });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export function createEmailService(transport: MailTransport) {
    /** Sends one message; logs (without message content) and returns false on any failure. */
    async function deliver(mail: SendMailOptions, label: string): Promise<boolean> {
        if (!mail.to || (Array.isArray(mail.to) && mail.to.length === 0)) return false;
        try {
            await withTimeout(transport.sendMail(mail), 25_000);
            return true;
        } catch (error) {
            console.error(`Email "${label}" not sent: ${errorMessage(error)}`);
            return false;
        }
    }

    /** Awaited by the caller: the HTTP response depends on whether the code was delivered. */
    function sendOTPEmail(email: string, otp: string, purpose: OtpPurpose = 'host_secret_reset'): Promise<boolean> {
        return deliver(otpMail(email, otp, purpose), purpose === 'special_admin' ? 'special admin OTP' : 'secret reset OTP');
    }

    /**
     * Deletion notices are informational: they are handed to the pooled transport and the request does not wait for
     * SMTP. Failures are logged. For delivery that survives restarts and retries, set EMAIL_OUTBOX=1.
     */
    async function sendDeletionNotificationEmail(hostEmails: string[], deletedByName: string, deletedAt: Date, callCount: number): Promise<void> {
        void deliver(deletionMail(hostEmails, deletedByName, deletedAt, callCount), 'calls deleted');
    }

    async function sendServiceDeletionNotificationEmail(hostEmails: string[], deletedByName: string, deletedAt: Date, serviceCount: number): Promise<void> {
        void deliver(serviceDeletionMail(hostEmails, deletedByName, deletedAt, serviceCount), 'services deleted');
    }

    return { sendOTPEmail, sendDeletionNotificationEmail, sendServiceDeletionNotificationEmail };
}
