import type { PrismaClient } from '@prisma/client';
import type { Server as HttpServer } from 'http';
import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { socketOptions } from '../config/cors.js';
import { authenticateSession } from '../services/auth/sessions.js';

/** With organisations, the gateway decides which unknown upgrades to close (an organisation may still be loading). */
export function createSocketServer(httpServer: HttpServer, keepUnknownUpgrades = false) {
    return new Server(httpServer, { ...socketOptions(), ...(keepUnknownUpgrades ? { destroyUpgrade: false } : {}) });
}

export function registerSocketHandlers(io: Server, prisma: PrismaClient, JWT_SECRET: string) {
    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth?.token;
            if (typeof token !== 'string') return next(new Error('Authentication required'));
            const user = await authenticateSession(prisma, token, JWT_SECRET);
            if (!user) return next(new Error('Invalid token'));
            socket.data.user = user;
            socket.data.expiresAt = (jwt.decode(token) as jwt.JwtPayload).exp! * 1000;
            next();
        } catch { next(new Error('Authentication is temporarily unavailable')); }
    });

    io.on('connection', (socket) => {
        socket.join(`user:${socket.data.user.id}`);
        if (socket.data.user.workspaceId) socket.join(`workspace:${socket.data.user.workspaceId}`);
        const timer = setTimeout(() => {
            socket.emit('force_logout', { message: 'Your session has expired. Please log in again.' });
            socket.disconnect(true);
        }, Math.max(0, socket.data.expiresAt - Date.now()));
        timer.unref();
        socket.on('disconnect', () => clearTimeout(timer));
    });
}
