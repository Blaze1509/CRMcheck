import type { PrismaClient } from '@prisma/client';
import type { SessionUser } from '../policies/authorization.js';

/**
 * Recipient filter for notifications (in-app, email, WhatsApp): only users of the acting user's workspace.
 * Every database user's session carries its workspace; the env-based SPECIAL_ADMIN has none, so its lookups
 * stay unfiltered.
 */
export function actorWorkspace(user?: Pick<SessionUser, 'workspaceId'>): { workspaceId?: number } {
    return user?.workspaceId === undefined ? {} : { workspaceId: user.workspaceId };
}

type AssignedCall = { id: number; assignedTo: string | null; customerName: string; phone: string; category: string };

/**
 * In-app (bell) notification for a call's new assignee, of any role. Skipped when the assignee is unchanged, is the
 * acting user, or is not a user of the actor's workspace. Never throws: a failure is logged and the assignment stands.
 */
export async function notifyCallAssigned(
    prisma: PrismaClient,
    emitToAll: (event: string, data: any) => void,
    call: AssignedCall,
    actor: SessionUser | undefined,
    previousAssignee?: string | null,
) {
    if (!call.assignedTo || call.assignedTo === previousAssignee || call.assignedTo === actor?.username) return;
    try {
        const recipient = await prisma.user.findFirst({
            where: { username: call.assignedTo, ...actorWorkspace(actor) },
            select: { username: true },
        });
        if (!recipient) return;
        const notification = await prisma.notification.create({
            data: {
                userId: recipient.username,
                type: 'CALL_ASSIGNED',
                message: `${call.customerName} (${call.phone}) - Call #${call.id} assigned to you (${call.category})`,
                callId: call.id,
            },
        });
        emitToAll('notification_created', notification);
    } catch (error) {
        console.error('Failed to create assignment notification:', error);
    }
}
