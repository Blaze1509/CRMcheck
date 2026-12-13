import type { Prisma, PrismaClient } from '@prisma/client';
import type { SessionUser } from '../policies/authorization.js';

/** Preserve the existing array transaction; eligibility reads and post-commit effects remain in their original order. */
export function createCarryInService(prisma: PrismaClient) {
    return {
        async deleteDeliveredServices(servicesToDelete: Array<{ id: number }>, actor: SessionUser, alsoInTransaction: Prisma.PrismaPromise<unknown>[] = []) {
            return prisma.$transaction([
                prisma.carryInService.deleteMany({
                    where: { id: { in: servicesToDelete.map(s => s.id) } }
                }),
                prisma.serviceDeletionHistory.create({
                    data: {
                        deletedBy: actor.id,
                        deletedByName: actor.username,
                        serviceCount: servicesToDelete.length
                    }
                }),
                ...alsoInTransaction
            ]);
        }
    };
}
