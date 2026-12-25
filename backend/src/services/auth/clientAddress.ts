import type { Request } from 'express';

/**
 * The caller's network address, for rate limits. Request headers are the caller's own claims, so they are ignored,
 * with one exception: on Render every request arrives through Cloudflare, which overwrites CF-Connecting-IP.
 */
export function clientAddress(req: Request, env: NodeJS.ProcessEnv = process.env): string {
    const forwarded = env.RENDER ? req.headers['cf-connecting-ip'] : undefined;
    return (typeof forwarded === 'string' && forwarded.trim()) || req.socket?.remoteAddress || 'unknown-ip';
}
