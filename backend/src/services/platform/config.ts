import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';
import type { PrismaClient } from '@prisma/control-client';

export type ControlDatabase = PrismaClient;
export interface NeonConfig { apiKey: string; orgId?: string; region: string; baseUrl?: string; }
export interface PlatformConfig {
    founderEmails: string[];
    frontendUrl: string;
    /** Organisations open at <slug>.<orgDomain>; without it, at <frontendUrl>/o/<slug>. */
    orgDomain?: string;
    /** PLATFORM_SECRET: every key below is derived from it. */
    secret: string;
    signingKey: string;
    neon?: NeonConfig;
}

const derive = (secret: string, purpose: string) => createHmac('sha256', secret).update(purpose).digest();

export function platformConfig(values: Omit<PlatformConfig, 'signingKey'>): PlatformConfig {
    // Review and invitation links use their own key, so they can never act as a CRM login token.
    return { ...values, signingKey: derive(values.secret, 'callflow-links').toString('hex') };
}

/** ORG_DOMAIN, e.g. "shru.com". On a developer's computer <slug>.localhost needs no setup, so it is the default there. */
export function orgDomainFromEnv(env: NodeJS.ProcessEnv = process.env): string | undefined {
    const domain = env.ORG_DOMAIN?.trim().toLowerCase();
    if (domain) {
        if (!/^([a-z0-9-]+\.)*[a-z0-9-]+$/.test(domain)) throw new Error('ORG_DOMAIN must be a plain domain such as shru.com, without https:// or a path');
        return domain;
    }
    return /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(env.FRONTEND_ORIGIN || 'http://localhost') ? 'localhost' : undefined;
}

export function neonConfigFromEnv(env: NodeJS.ProcessEnv = process.env): NeonConfig | undefined {
    const apiKey = env.NEON_API_KEY?.trim();
    if (!apiKey) return undefined;
    const orgId = env.NEON_ORG_ID?.trim();
    return { apiKey, region: env.NEON_REGION?.trim() || 'aws-ap-southeast-1', ...(orgId ? { orgId } : {}) };
}

/** Undefined when the feature is off. Throws when it is on but could not work safely. */
export function platformConfigFromEnv(env: NodeJS.ProcessEnv = process.env): PlatformConfig | undefined {
    if (!env.CONTROL_DATABASE_URL) return undefined;
    if (env.CONTROL_DATABASE_URL === env.DATABASE_URL) throw new Error('CONTROL_DATABASE_URL must not be the CRM database (DATABASE_URL)');
    if (!env.PLATFORM_SECRET || env.PLATFORM_SECRET.length < 32) throw new Error('PLATFORM_SECRET must contain at least 32 characters (npm run platform:setup creates it)');
    const founderEmails = [...new Set((env.FOUNDER_EMAILS || '').split(',').map(email => email.trim().toLowerCase()).filter(email => email.includes('@')))];
    if (!founderEmails.length) console.warn('FOUNDER_EMAILS is not set: demo requests are saved but nobody is notified');
    const neon = neonConfigFromEnv(env);
    if (!neon) console.warn('NEON_API_KEY is not set: accepted organisations cannot be created');
    const orgDomain = orgDomainFromEnv(env);
    return platformConfig({
        founderEmails, ...(orgDomain ? { orgDomain } : {}), secret: env.PLATFORM_SECRET, ...(neon ? { neon } : {}),
        frontendUrl: (env.FRONTEND_ORIGIN || 'http://localhost:5173').replace(/\/+$/, ''),
    });
}

export function orgFrontend(config: PlatformConfig, slug: string): string {
    if (!config.orgDomain) return `${config.frontendUrl}/o/${slug}`;
    const { protocol, port } = new URL(config.frontendUrl);
    return `${protocol}//${slug}.${config.orgDomain}${port ? `:${port}` : ''}`;
}
/** Each organisation signs its own logins and share links; one organisation's tokens fail in every other. */
export const orgJwtSecret = (config: PlatformConfig, orgId: number) => derive(config.secret, `callflow-org-jwt:${orgId}`).toString('hex');

export function encryptUrl(secret: string, url: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', derive(secret, 'callflow-database-url'), iv);
    const data = Buffer.concat([cipher.update(url, 'utf8'), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64');
}
export function decryptUrl(secret: string, value: string): string {
    const bytes = Buffer.from(value, 'base64');
    const decipher = createDecipheriv('aes-256-gcm', derive(secret, 'callflow-database-url'), bytes.subarray(0, 12), { authTagLength: 16 });
    decipher.setAuthTag(bytes.subarray(12, 28));
    return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8');
}
