import { createApplication } from './app.js';
import { createDatabaseClient, withRetry } from './config/database.js';
import { loadEnvironment } from './config/environment.js';

/** Post-listen startup work. Never rejects: each step's failure is logged and the next still runs. */
export async function runStartupMaintenance(
    prisma: { user: { count: () => Promise<number> } },
    cleanupOldNotifications: () => Promise<void>,
): Promise<void> {
    try {
        const userCount = await withRetry(() => prisma.user.count());
        console.log(`Database initialized. User count: ${userCount}`);
    } catch (error) {
        console.error('Startup user count failed:', error);
    }
    try {
        await cleanupOldNotifications();
    } catch (error) {
        console.error('Startup notification cleanup failed:', error);
    }
}

/** Work nobody waits for (SMTP check, diagnostics, retention) starts this long after listening. After a cold start the
 *  request that woke the server is already waiting, and small instances have a fraction of a CPU to share. */
const POST_START_DELAY_MS = 5_000;

/** The sole executable bootstrap. Importing this module does not start the backend. */
export async function startServer() {
    const environment = loadEnvironment();
    const prisma = createDatabaseClient(environment.databaseUrl);
    const runtime = createApplication({ prisma, jwtSecret: environment.jwtSecret });
    runtime.jobs.start();

    const shutdown = async () => {
        try {
            runtime.jobs.stop();
            runtime.whatsapp.stop();
            runtime.email.close();
            await prisma.$disconnect();
            console.log('Database disconnected');
            process.exit(0);
        } catch (error) {
            console.error('Error during shutdown:', error);
            process.exit(1);
        }
    };
    const onSigInt = () => { console.log('Received SIGINT, shutting down gracefully...'); void shutdown(); };
    const onSigTerm = () => { console.log('Received SIGTERM, shutting down gracefully...'); void shutdown(); };
    const onUncaughtException = (error: Error) => {
        console.error('Uncaught Exception:', error);
        process.exit(1);
    };
    const onUnhandledRejection = (reason: unknown, promise: Promise<unknown>) => {
        console.error('Unhandled Rejection at:', promise, 'reason:', reason);
        process.exit(1);
    };
    process.on('SIGINT', onSigInt);
    process.on('SIGTERM', onSigTerm);
    process.on('uncaughtException', onUncaughtException);
    process.on('unhandledRejection', onUnhandledRejection);

    try {
        // Readiness gate: never listen without a working database connection.
        await withRetry(() => prisma.$connect());
        console.log('Database connected successfully');
        await runtime.jobs.startKeepAlive();
        runtime.whatsapp.start();
        runtime.httpServer.listen(environment.port, () => {
            console.log(`Server running on port ${environment.port}`);
            console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
            console.log(`Health check: http://localhost:${environment.port}/health`);
        });
        setTimeout(() => {
            // Optional diagnostics and retention. Both are awaited and their failures logged here (never an
            // unhandled rejection, which would exit the process).
            void runStartupMaintenance(prisma, runtime.jobs.cleanupOldNotifications);
            // Reports a wrong SMTP host/password at deploy time instead of at the first OTP request.
            if (process.env.NODE_ENV !== 'test') void runtime.email.verify();
        }, POST_START_DELAY_MS).unref();
        return runtime;
    } catch (error) {
        runtime.jobs.stop();
        runtime.whatsapp.stop();
        runtime.email.close();
        process.off('SIGINT', onSigInt);
        process.off('SIGTERM', onSigTerm);
        process.off('uncaughtException', onUncaughtException);
        process.off('unhandledRejection', onUnhandledRejection);
        try { await prisma.$disconnect(); }
        catch (cleanupError) { console.error('Database cleanup after startup failure failed:', cleanupError); }
        try { await new Promise<void>(resolve => runtime.io.close(() => resolve())); }
        catch (cleanupError) { console.error('Socket cleanup after startup failure failed:', cleanupError); }
        console.error('Database initialization failed:', error);
        throw error;
    }
}
