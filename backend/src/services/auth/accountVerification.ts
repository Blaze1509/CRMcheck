import type { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { HttpError } from '../../errors/HttpError.js';

type AccountReader = Pick<PrismaClient, 'user'>;
export interface VerifiedHostCredential { id: number; secretPassword: string; }

// Password hashing is CPU work and must not keep a serializable transaction open.
export async function verifyHostCredential(prisma: AccountReader, userId: number, secret: string): Promise<VerifiedHostCredential> {
    const account = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true, secretPassword: true } });
    if (!account) throw new HttpError(404, 'User not found');
    if (account.role !== 'HOST') throw new HttpError(403, 'Insufficient permissions');
    if (!await bcrypt.compare(secret, account.secretPassword)) throw new HttpError(401, 'Invalid secret password');
    return { id: account.id, secretPassword: account.secretPassword };
}

// Recheck authorization and the exact credential inside the write transaction.
export async function assertHostCredentialUnchanged(tx: AccountReader, verified: VerifiedHostCredential): Promise<void> {
    const current = await tx.user.findUnique({ where: { id: verified.id }, select: { role: true, secretPassword: true } });
    if (!current || current.role !== 'HOST' || current.secretPassword !== verified.secretPassword) {
        throw new HttpError(409, 'Your account changed. Verify your credentials and try again.');
    }
}
