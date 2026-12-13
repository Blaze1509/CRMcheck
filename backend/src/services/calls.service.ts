import type { Prisma, PrismaClient } from '@prisma/client';
import type { SessionUser } from '../policies/authorization.js';

/** Preserve the existing array transaction; eligibility reads and post-commit effects remain in their original order. */
export function createCallsService(prisma: PrismaClient) {
    return {
        async deleteCompletedCalls(callsToDelete: Array<{ id: number }>, actor: SessionUser, alsoInTransaction: Prisma.PrismaPromise<unknown>[] = []) {
            return prisma.$transaction([
                prisma.call.deleteMany({
                    where: { id: { in: callsToDelete.map(c => c.id) } }
                }),
                prisma.deletionHistory.create({
                    data: {
                        deletedBy: actor.id,
                        deletedByName: actor.username,
                        callCount: callsToDelete.length
                    }
                }),
                ...alsoInTransaction
            ]);
        }
    };
}
