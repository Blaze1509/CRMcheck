import type { Server } from 'socket.io';
import { canReceiveEvent } from '../policies/authorization.js';

export function createEventPublisher(io: Server) {
    const emitToAll = (event: string, data: any) => {
        for (const socket of io.sockets.sockets.values()) {
            // Custom roles get no record events (their pages reload on demand), only the notifications addressed to them.
            if (socket.data.user?.role.startsWith('custom:') && event !== 'notification_created') continue;
            if (event.startsWith('user_') && data.workspaceId !== (socket.data.user?.workspaceId ?? (socket.data.user?.role === 'SPECIAL_ADMIN' ? 1 : undefined))) continue;
            if (socket.data.user && canReceiveEvent(socket.data.user, event, data)) {
                socket.emit(event, data);
            } else if (socket.data.user?.role === 'ENGINEER' && event.startsWith('call_') && data.id) {
                socket.emit('call_removed', { id: data.id });
            } else if (event.startsWith('order_') && data.id && ['COMPANY_BASED_ACCESS', 'SALES_EXECUTIVE', 'COMPANY_PAYROLL'].includes(socket.data.user?.role)) {
                socket.emit('order_removed', { id: data.id });
            }
        }
    };

    function revokeSockets(userId: number) {
        io.to(`user:${userId}`).emit('force_logout', { message: 'Your account has changed. Please log in again.' });
        io.in(`user:${userId}`).disconnectSockets(true);
    }
    return { emitToAll, revokeSockets };
}
