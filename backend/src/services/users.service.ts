import type { PrismaClient } from '@prisma/client';
import { HttpError } from '../errors/HttpError.js';
import { serializable } from '../repositories/transaction.js';

/** Transaction-owning use cases. HTTP validation, response mapping and post-commit publication stay in controllers. */
export function createUsersService(prisma: PrismaClient) {
    return {
        async deleteUser(userId: number, workspaceId = 1) {

            return serializable(prisma, async tx => {
                const currentUser = await tx.user.findUnique({ where: { id: userId, workspaceId }, select: { id: true, username: true } });
                if (!currentUser) throw new HttpError(404, 'User not found');
                const calls = await tx.call.findMany({ where: { assignedTo: currentUser.username, status: { not: 'COMPLETED' } } });
                await tx.call.updateMany({
                    where: { assignedTo: currentUser.username, status: { not: 'COMPLETED' } }, data: {
                        assignedTo: null, status: 'PENDING', assignedAt: null, assignedBy: null, engineerRemark: null
                    }
                });
                const [callAudit, serviceAudit] = await Promise.all([
                    tx.deletionHistory.count({ where: { deletedBy: userId } }),
                    tx.serviceDeletionHistory.count({ where: { deletedBy: userId } })
                ]);
                if (callAudit || serviceAudit) throw new HttpError(409, 'This user has audit history and cannot be deleted');
                await tx.user.delete({ where: { id: userId } });
                return { currentUser, calls };
            });
        }
    };
}
