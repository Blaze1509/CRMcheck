import { createApplication } from './app.js';
import { createDatabaseClient, withRetry } from './config/database.js';
import { loadEnvironment } from './config/environment.js';

/** The sole executable bootstrap. Importing this module does not start the backend. */
export async function startServer() {
    const environment = loadEnvironment();
    const prisma = createDatabaseClient(environment.databaseUrl);
    const runtime = createApplication({ prisma, jwtSecret: environment.jwtSecret });
    runtime.jobs.start();

    const shutdown = async () => {
        try {
            runtime.jobs.stop();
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
        await withRetry(() => prisma.$connect());
        console.log('Database connected successfully');
        const userCount = await withRetry(() => prisma.user.count());
        console.log(`Database initialized. User count: ${userCount}`);
        await runtime.jobs.cleanupOldNotifications();
        await runtime.jobs.startKeepAlive();
        runtime.httpServer.listen(environment.port, () => {
            console.log(`Server running on port ${environment.port}`);
            console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
            console.log(`Health check: http://localhost:${environment.port}/health`);
        });
        return runtime;
    } catch (error) {
        runtime.jobs.stop();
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
