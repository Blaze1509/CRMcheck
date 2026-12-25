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
import { registerPlatformRoutes } from './routes/platform.routes.js';
import { createPlatform, type ControlDatabase, type PlatformConfig } from './services/platform/index.js';
import { createWhatsAppService, whatsappConfig } from './integrations/whatsapp.js';

export interface Application {
    app: express.Express;
    httpServer: ReturnType<typeof createServer>;
    io: ReturnType<typeof createSocketServer>;
    jobs: ReturnType<typeof createBackgroundJobs>;
    routes: ReturnType<typeof registerRoutes>;
    whatsapp: ReturnType<typeof createWhatsAppService>;
    email: { transport: MailTransport; verify: () => Promise<boolean>; close: () => void | undefined };
    platform: ReturnType<typeof createPlatform> | undefined;
}

export interface ApplicationOptions {
    prisma: PrismaClient;
    jwtSecret: string;
    emailTransporter?: MailTransport;
    /** Demo requests and organisations. Omitted when CONTROL_DATABASE_URL is not set; the CRM works without it. */
    platform?: { database: ControlDatabase; config: PlatformConfig };
    /** Set when this application serves one customer organisation. */
    org?: { frontendBase: string };
}

/** Construct one isolated application. Connections, listening and jobs belong to server.ts. */
export function createApplication(options: ApplicationOptions): Application {
    const app = express();
    const httpServer = createServer(app);
    const io = createSocketServer(httpServer, Boolean(options.platform));
    const otpCache = new Map<string, OtpState>();
    const usedShareTokens = new Set<string>();
    const emailConfig = emailConfigFromEnv();
    const emailTransporter = options.emailTransporter ?? createEmailTransport(emailConfig);
    const jobs = createBackgroundJobs(options.prisma, otpCache, usedShareTokens, emailTransporter);
    const whatsapp = createWhatsAppService(options.prisma, { ...whatsappConfig(), ...(options.org ? { enabled: false } : {}) });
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
        ...(options.org ? { frontendBase: options.org.frontendBase } : {}),
    };
    // Organisation traffic (/o/<slug>) goes to that organisation's own application before anything else sees it.
    const platform = options.platform && createPlatform(options.platform.database, emailTransporter, options.platform.config, createApplication);
    platform?.gateway.mount(app, httpServer);

    registerHttpMiddleware(app);
    // The WhatsApp assistant is bound to the main database only.
    if (!options.org) registerMetaRoutes(app, dependencies);
    if (platform) registerPlatformRoutes(app, platform);
    const routes = registerRoutes(app, dependencies, whatsapp, !options.org);
    registerSocketHandlers(io, options.prisma, options.jwtSecret);
    registerErrorHandlers(app);

    const email = {
        transport: emailTransporter,
        verify: () => verifyEmailTransport(emailTransporter, emailConfig),
        close: () => emailTransporter.close?.(),
    };
    return { app, httpServer, io, jobs, routes, whatsapp, email, platform };
}
