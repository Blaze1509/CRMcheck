import bcrypt from 'bcryptjs';
import type { Request, Response } from "express";
import type { ControllerDependencies } from '../types/dependencies.js';



/** HTTP adapters extracted without changing the audited validation, response or workflow order. */
export function createLocationsController(dependencies: Pick<ControllerDependencies, 'prisma' | 'capitalize' | 'emitToAll'>) {
    const { prisma, capitalize, emitToAll } = dependencies;
    return {
        /** API-103: GET /locations; original index.ts:4014. */
        getLocations: async (_req: Request, res: Response) => {
            try {
                const locations = await prisma.location.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
                res.json(locations);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-104: POST /locations; original index.ts:4023. */
        postLocations: async (req: Request, res: Response) => {
            const { name, secretPassword: sp } = req.body as { name: string; secretPassword: string };
            if (!name || !name.trim()) return res.status(400).json({ error: 'Location name is required' });
            if (!sp) return res.status(400).json({ error: 'Secret password is required' });
            try {
                const dbUser = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { secretPassword: true } });
                if (!dbUser || !await bcrypt.compare(sp, dbUser.secretPassword)) {
                    return res.status(401).json({ error: 'Invalid secret password' });
                }
                const normalizedName = capitalize(name);
                const existing = await prisma.location.findFirst({ where: { name: { equals: normalizedName, mode: 'insensitive' } } });
                if (existing) {
                    if (existing.isActive) return res.status(400).json({ error: 'Location already exists' });
                    const location = await prisma.location.update({ where: { id: existing.id }, data: { isActive: true, name: normalizedName } });
                    emitToAll('location_created', location);
                    return res.status(201).json(location);
                }
                const location = await prisma.location.create({ data: { name: normalizedName } });
                emitToAll('location_created', location);
                res.status(201).json(location);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-105: PUT /locations/:id; original index.ts:4048. */
        putLocationsId: async (req: Request, res: Response) => {
            const locationId = parseInt(req.params.id || '');
            const { name, secretPassword: sp } = req.body as { name: string; secretPassword: string };
            if (!name || !name.trim()) return res.status(400).json({ error: 'Location name is required' });
            if (!sp) return res.status(400).json({ error: 'Secret password is required' });
            try {
                const dbUser = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { secretPassword: true } });
                if (!dbUser || !await bcrypt.compare(sp, dbUser.secretPassword)) {
                    return res.status(401).json({ error: 'Invalid secret password' });
                }
                const normalizedName = capitalize(name);
                const location = await prisma.location.update({ where: { id: locationId }, data: { name: normalizedName } });
                emitToAll('location_updated', location);
                res.json(location);
            } catch (err: any) {
                if (err.code === 'P2002') return res.status(400).json({ error: 'Location already exists' });
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-106: DELETE /locations/:id; original index.ts:4068. */
        deleteLocationsId: async (req: Request, res: Response) => {
            const locationId = parseInt(req.params.id || '');
            const { secretPassword: sp } = req.body as { secretPassword: string };
            if (!sp) return res.status(400).json({ error: 'Secret password is required' });
            try {
                const dbUser = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { secretPassword: true } });
                if (!dbUser || !await bcrypt.compare(sp, dbUser.secretPassword)) {
                    return res.status(401).json({ error: 'Invalid secret password' });
                }
                const location = await prisma.location.findUnique({ where: { id: locationId } });
                if (!location) return res.status(404).json({ error: 'Location not found' });
                const updated = await prisma.location.update({ where: { id: locationId }, data: { isActive: false } });

                // Remove this location from all orders' dispatchFrom
                const ordersWithLocation = await prisma.order.findMany({
                    where: { dispatchFrom: { contains: location.name } },
                    include: {
                        salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                        holds: { orderBy: { heldAt: 'asc' } }
                    }
                });
                for (const order of ordersWithLocation) {
                    const remaining = (order.dispatchFrom || '').split(',').filter(l => l.trim() !== location.name).join(',');
                    const updatedOrder = await prisma.order.update({
                        where: { id: order.id },
                        data: { dispatchFrom: remaining || null },
                        include: {
                            salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                            holds: { orderBy: { heldAt: 'asc' } }
                        }
                    });
                    emitToAll('order_updated', updatedOrder);
                }

                emitToAll('location_deleted', { id: locationId });
                res.json({ success: true, location: updated });
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },
    };
}
