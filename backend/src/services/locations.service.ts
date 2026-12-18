import type { PrismaClient } from '@prisma/client';
import { serializable } from '../repositories/transaction.js';

const ORDER_EVENT_INCLUDE = {
    salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
    holds: { orderBy: { heldAt: 'asc' as const } }
};

/** Transaction-owning use cases. HTTP validation, response mapping and post-commit publication stay in controllers. */
export function createLocationsService(prisma: PrismaClient) {
    return {
        /**
         * Deactivates a location and removes it from every order's dispatchFrom in one transaction: either the location
         * and all affected orders change, or nothing does. Matching is unchanged: candidates by substring, then exact
         * trimmed comma-separated segments are removed. Returns null when the location does not exist.
         */
        async deactivate(locationId: number) {
            return serializable(prisma, async tx => {
                const location = await tx.location.findUnique({ where: { id: locationId } });
                if (!location) return null;
                const updated = await tx.location.update({ where: { id: locationId }, data: { isActive: false } });
                const candidates = await tx.order.findMany({ where: { dispatchFrom: { contains: location.name } }, select: { id: true, dispatchFrom: true } });
                const orders = [];
                for (const order of candidates) {
                    const remaining = (order.dispatchFrom || '').split(',').filter(l => l.trim() !== location.name).join(',');
                    orders.push(await tx.order.update({ where: { id: order.id }, data: { dispatchFrom: remaining || null }, include: ORDER_EVENT_INCLUDE }));
                }
                return { location: updated, orders };
            });
        }
    };
}
