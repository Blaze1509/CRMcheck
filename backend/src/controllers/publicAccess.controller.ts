import crypto from 'crypto';
import type { Request, Response } from "express";
import type { ControllerDependencies } from '../types/dependencies.js';



/** HTTP adapters extracted without changing the audited validation, response or workflow order. */
export function createPublicAccessController(dependencies: Pick<ControllerDependencies, 'prisma'>) {
    const { prisma } = dependencies;
    return {
        /** API-074: GET /api/public/cities; original index.ts:2990. */
        getApiPublicCities: async (req: Request, res: Response) => {
            try {
                const cities = await prisma.city.findMany({
                    where: { isActive: true },
                    select: { id: true, name: true },
                    orderBy: { name: 'asc' }
                });

                res.json(cities);
            } catch (err: any) {
                res.status(500).json({ error: 'Failed to fetch cities' });
            }
        },

        /** API-075: GET /api/public/areas; original index.ts:3004. */
        getApiPublicAreas: async (req: Request, res: Response) => {
            const { cityId } = req.query as { cityId?: string };

            try {
                const whereClause: any = { isActive: true };
                if (cityId) {
                    whereClause.cityId = parseInt(cityId);
                }

                const areas = await prisma.area.findMany({
                    where: whereClause,
                    select: { name: true },
                    orderBy: { name: 'asc' }
                });

                const areaList = areas.map(area => area.name);
                res.json(areaList);
            } catch (err: any) {
                res.status(500).json({ error: 'Failed to fetch areas' });
            }
        },

        /** API-076: POST /api/public/create-access-token; original index.ts:3027. */
        postApiPublicCreateAccessToken: async (req: Request, res: Response) => {
            try {
                const token = crypto.randomBytes(32).toString('hex');
                const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

                await prisma.publicAccessToken.create({
                    data: {
                        token,
                        expiresAt
                    }
                });

                // Set cookie for 1 hour
                res.cookie('publicAccessToken', token, {
                    httpOnly: true,
                    secure: process.env.NODE_ENV === 'production',
                    sameSite: 'lax',
                    maxAge: 60 * 60 * 1000 // 1 hour
                });

                res.json({ success: true, expiresAt });
            } catch (err: any) {
                res.status(500).json({ error: 'Failed to create access token' });
            }
        },
    };
}
