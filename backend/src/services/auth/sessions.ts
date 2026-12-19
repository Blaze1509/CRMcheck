import type { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { retryDatabaseRead } from '../../config/databaseConnection.js';
import type { SessionUser } from '../../policies/authorization.js';
export function credentialStamp(passwordHash: string, secret: string): string {
    return crypto.createHmac('sha256', secret).update(passwordHash).digest('hex');
}
export function sessionMatches(payload: jwt.JwtPayload, user: SessionUser, passwordHash: string, secret: string): boolean {
    const expected = credentialStamp(passwordHash, secret);
    const received = typeof payload.credentialStamp === 'string' ? payload.credentialStamp : '';
    return payload.id === user.id && payload.username === user.username && payload.role === user.role &&
        (payload.brandName || null) === (user.brandName || null) &&
        /^[a-f0-9]{64}$/.test(received) && crypto.timingSafeEqual(Buffer.from(received), Buffer.from(expected));
}
export interface AccountProfile {
    id: number;
    username: string;
    email: string;
    phone: string;
    role: string;
    brandName: string | null;
    createdAt: Date;
}
// The profile callback is request-local: never a cross-request authorization cache.
export async function authenticateSession(prisma: PrismaClient, token: string, secret: string,
    onAccountValidated?: (profile: AccountProfile) => void): Promise<SessionUser | null> {
    let payload: jwt.JwtPayload;
    try {
        const decoded = jwt.verify(token, secret, { algorithms: ['HS256'] });
        if (typeof decoded === 'string' || !Number.isInteger(decoded.id) || typeof decoded.exp !== 'number') return null;
        payload = decoded;
    } catch { return null; }
    if (payload.id === -1) {
        const password = process.env.SPECIAL_ADMIN_PASSWORD;
        const username = process.env.SPECIAL_ADMIN_USERNAME;
        if (!password || !username || password === 'REMOVED') return null;
        const user = { id: -1, username, role: 'SPECIAL_ADMIN' };
        return sessionMatches(payload, user, password, secret) ? user : null;
    }
    if (payload.id <= 0) return null;
    const row = await retryDatabaseRead(() => prisma.user.findUnique({
        where: { id: payload.id },
        select: { id: true, username: true, role: true, brandName: true, password: true, workspaceId: true, email: true, phone: true, createdAt: true }
    }), { attempts: 2 });
    if (!row) return null;
    const user: SessionUser = { id: row.id, username: row.username, role: row.role, ...(row.workspaceId != null ? { workspaceId: row.workspaceId } : {}), ...(row.brandName ? { brandName: row.brandName } : {}) };
    if (!sessionMatches(payload, user, row.password, secret)) return null;
    if (onAccountValidated) {
        const { password: _password, workspaceId: _workspaceId, ...profile } = row;
        onAccountValidated(profile);
    }
    return user;
}
