import type { Request, Response } from "express";
import { engineerAnalyticsQuery } from '../repositories/reportQueries.js';
import type { ControllerDependencies } from '../types/dependencies.js';
import { InputError } from '../validators/queryFilters.js';



/** HTTP adapters extracted without changing the audited validation, response or workflow order. */
export function createAnalyticsController(dependencies: Pick<ControllerDependencies, 'prisma'>) {
    const { prisma } = dependencies;
    return {
        /** API-036: GET /analytics/engineers; original index.ts:1882. */
        getAnalyticsEngineers: async (req: Request, res: Response) => {
            try {
                const days = req.query.days;
                let since: Date | undefined;
                if (days !== undefined && days !== 'all') {
                    if (typeof days !== 'string' || !/^\d+$/.test(days) || Number(days) < 1 || Number(days) > 36500) {
                        throw new InputError('days must be a positive integer up to 36500, or all');
                    }
                    since = new Date(Date.now() - Number(days) * 86400000);
                }
                const rows = await prisma.$queryRaw<Array<{ name: string; totalAssigned: number; completed: number; avgResolutionTime: number }>>(engineerAnalyticsQuery(since));
                res.json(rows.map(row => ({
                    ...row, pending: row.totalAssigned - row.completed,
                    completionRate: row.totalAssigned ? Math.round(row.completed / row.totalAssigned * 100) : 0
                })));
            } catch (error) {
                if (error instanceof InputError) return res.status(400).json({ error: error.message });
                console.error('Engineer analytics failed:', error);
                res.status(500).json({ error: 'Failed to fetch engineer analytics' });
            }
        },

        /** API-037: GET /analytics/deletion-history; original index.ts:1903. */
        getAnalyticsDeletionHistory: async (_req: Request, res: Response) => {
            try {
                const history = await prisma.deletionHistory.findMany({
                    orderBy: { deletedAt: 'desc' },
                    take: 30
                });
                res.json(history);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-038: GET /analytics/service-deletion-history; original index.ts:1916. */
        getAnalyticsServiceDeletionHistory: async (_req: Request, res: Response) => {
            try {
                const history = await prisma.serviceDeletionHistory.findMany({
                    orderBy: { deletedAt: 'desc' },
                    take: 30
                });
                res.json(history);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },
    };
}
