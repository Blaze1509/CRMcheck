import type { Request, Response } from "express";
import type { ControllerDependencies } from '../types/dependencies.js';



/** HTTP adapters extracted without changing the audited validation, response or workflow order. */
export function createHealthController(dependencies: Pick<ControllerDependencies, 'prisma' | 'withRetry'>) {
    const { prisma, withRetry } = dependencies;
    return {
        /** API-001: GET /live; original index.ts:486. */
        getLive: (_req: Request, res: Response) => res.json({ status: 'ok' }),

        /** API-002: GET /health; original index.ts:489. */
        getHealth: async (_req: Request, res: Response) => {
            try {
                const start = Date.now();
                await withRetry(() => prisma.$queryRaw`SELECT 1`);
                const latency = Date.now() - start;

                res.json({
                    status: "ok",
                    message: "Server and database are running",
                    latency: `${latency}ms`,
                    timestamp: new Date().toISOString()
                });
            } catch (err: any) {
                console.error('Health check failed:', err);
                res.status(500).json({
                    status: "error",
                    error: 'Database connection failed',
                    details: err.message,
                    timestamp: new Date().toISOString()
                });
            }
        },
    };
}
