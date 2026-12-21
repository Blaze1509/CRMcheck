import type { PrismaClient } from '@prisma/client';
import express from 'express';
import { createServer } from 'http';
import { withRetry } from './config/database.js';
import { createEmailService, createEmailTransport, emailConfigFromEnv, verifyEmailTransport, type MailTransport } from './integrations/email.js';
import { createBackgroundJobs } from './jobs/index.js';
import { createAuthMiddleware } from './middleware/authenticate.js';
import { registerErrorHandlers, registerHttpMiddleware } from './middleware/http.js';
import { createPublicAccessMiddleware } from './middleware/publicAccess.js';
import { requireRole } from './middleware/requireRole.js';
import { registerRoutes } from './routes/index.js';
import { registerMetaRoutes } from './routes/meta.routes.js';
import { createTokenService } from './services/auth/tokens.js';
import { createSocketServer, registerSocketHandlers } from './sockets/index.js';
import { createEventPublisher } from './sockets/publisher.js';
import type { OtpState, RouteDependencies } from './types/dependencies.js';
import { capitalize } from './utils/text.js';
import { createWhatsAppService, whatsappConfig } from './integrations/whatsapp.js';

export interface ApplicationOptions {
    prisma: PrismaClient;
    jwtSecret: string;
    emailTransporter?: MailTransport;
}

/** Construct one isolated application. Connections, listening and jobs belong to server.ts. */
export function createApplication(options: ApplicationOptions) {
    const app = express();
    const httpServer = createServer(app);
    const io = createSocketServer(httpServer);
    const otpCache = new Map<string, OtpState>();
    const usedShareTokens = new Set<string>();
    const emailConfig = emailConfigFromEnv();
    const emailTransporter = options.emailTransporter ?? createEmailTransport(emailConfig);
    const jobs = createBackgroundJobs(options.prisma, otpCache, usedShareTokens, emailTransporter);
    const whatsapp = createWhatsAppService(options.prisma, whatsappConfig());
    const dependencies: RouteDependencies = {
        prisma: options.prisma,
        JWT_SECRET: options.jwtSecret,
        io, otpCache, usedShareTokens, emailTransporter, withRetry, capitalize,
        ...createEmailService(emailTransporter),
        ...createTokenService(options.jwtSecret),
        ...createEventPublisher(io),
        authMiddleware: createAuthMiddleware(options.prisma, options.jwtSecret),
        requireRole,
        validatePublicAccess: createPublicAccessMiddleware(options.prisma),
    };

    registerHttpMiddleware(app);
    registerMetaRoutes(app, dependencies);
    const routes = registerRoutes(app, dependencies, whatsapp);
    registerSocketHandlers(io, options.prisma, options.jwtSecret);
    registerErrorHandlers(app);

    const email = {
        transport: emailTransporter,
        verify: () => verifyEmailTransport(emailTransporter, emailConfig),
        close: () => emailTransporter.close?.(),
    };
    return { app, httpServer, io, jobs, routes, whatsapp, email };
}
