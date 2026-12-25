import type { PrismaClient } from '@prisma/client';
import type { RequestHandler } from 'express';
import type { Server } from 'socket.io';
import type { withRetry } from '../config/database.js';
import type { createEmailService, MailTransport } from '../integrations/email.js';
import type { createTokenService } from '../services/auth/tokens.js';
import type { createEventPublisher } from '../sockets/publisher.js';

export interface OtpState { email: string; otp: string; expiresAt: number; used: boolean; verified?: boolean; type?: string; issuedAt?: number; attempts?: number; }
export interface ControllerDependencies {
    prisma: PrismaClient;
    io: Server;
    JWT_SECRET: string;
    otpCache: Map<string, OtpState>;
    usedShareTokens: Set<string>;
    emailTransporter: MailTransport;
    withRetry: typeof withRetry;
    generateOTP: ReturnType<typeof createTokenService>['generateOTP'];
    signToken: ReturnType<typeof createTokenService>['signToken'];
    sendOTPEmail: ReturnType<typeof createEmailService>['sendOTPEmail'];
    sendDeletionNotificationEmail: ReturnType<typeof createEmailService>['sendDeletionNotificationEmail'];
    sendServiceDeletionNotificationEmail: ReturnType<typeof createEmailService>['sendServiceDeletionNotificationEmail'];
    capitalize: (value: string) => string;
    /** Set for a customer organisation: its own frontend address. */
    frontendBase?: string;
    emitToAll: ReturnType<typeof createEventPublisher>['emitToAll'];
    revokeSockets: ReturnType<typeof createEventPublisher>['revokeSockets'];
}
export interface RouteDependencies extends ControllerDependencies {
    authMiddleware: RequestHandler;
    requireRole: (roles: string[]) => RequestHandler;
    validatePublicAccess: RequestHandler;
}
export interface RouteDefinition {
    id: string; order: number; method: 'get' | 'post' | 'put' | 'delete'; path: string; handlers: RequestHandler[];
}
