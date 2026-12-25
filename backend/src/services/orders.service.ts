import type { PrismaClient } from '@prisma/client';
import { HttpError } from '../errors/HttpError.js';
import { canCancelOrder, type SessionUser } from '../policies/authorization.js';
import { serializable } from '../repositories/transaction.js';
import { assertHostCredentialUnchanged, type VerifiedHostCredential } from './auth/accountVerification.js';

/** Transaction-owning use cases. HTTP validation, response mapping and post-commit publication stay in controllers. */
export function createOrdersService(prisma: PrismaClient) {
    return {
        async updateOrder(orderId: number, fields: { orderRemark?: string | undefined; calledBy?: string | undefined; brandName?: string | undefined; dispatchFrom?: string | undefined }) {
            const { orderRemark, calledBy, brandName, dispatchFrom } = fields;
            return serializable(prisma, async tx => {
                const order = await tx.order.findUnique({ where: { id: orderId } });
                if (!order) throw new HttpError(404, 'Order not found');
                // An order keeps its brand when that brand was deactivated later; only a new choice must be active.
                if (brandName && brandName.trim() !== order.brandName) {
                    const brandExists = await tx.brand.findFirst({ where: { name: brandName.trim(), isActive: true } });
                    if (!brandExists) throw new HttpError(400, 'Invalid or inactive brand');
                }
                return tx.order.update({
                    where: { id: orderId },
                    data: {
                        ...(orderRemark !== undefined && { orderRemark: orderRemark.trim() }),
                        ...(calledBy !== undefined && { calledBy: calledBy || null }),
                        ...(brandName !== undefined && { brandName: brandName.trim() }),
                        ...(dispatchFrom !== undefined && { dispatchFrom: dispatchFrom || null }),
                    },
                    include: {
                        salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                        holds: { orderBy: { heldAt: 'asc' } }
                    }
                });
            });
        },

        async holdOrder(orderId: number, remark: string, actor: SessionUser) {

            return serializable(prisma, async tx => {
                const order = await tx.order.findUnique({ where: { id: orderId } });
                if (!order) throw new HttpError(404, 'Order not found');
                if (['CANCELLED', 'COMPLETED'].includes(order.status)) {
                    throw new HttpError(400, `Cannot hold a ${order.status.toLowerCase()} order`);
                }
                await tx.orderHold.create({
                    data: {
                        orderId,
                        remark: remark.trim(),
                        heldBy: actor.username,
                        heldById: actor.id
                    }
                });
                return tx.order.update({
                    where: { id: orderId },
                    data: { status: 'ON_HOLD' },
                    include: {
                        salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                        holds: { orderBy: { heldAt: 'asc' } }
                    }
                });
            });
        },

        async billOrder(orderId: number, billingRemark: string, actor: SessionUser) {

            return serializable(prisma, async tx => {
                const order = await tx.order.findUnique({ where: { id: orderId } });
                if (!order) throw new HttpError(404, 'Order not found');
                if (['CANCELLED', 'COMPLETED', 'BILLED'].includes(order.status)) {
                    throw new HttpError(400, `Cannot bill a ${order.status.toLowerCase()} order`);
                }
                return tx.order.update({
                    where: { id: orderId },
                    data: {
                        status: 'BILLED',
                        billingRemark: billingRemark.trim(),
                        billedBy: actor.username,
                        billedAt: new Date()
                    },
                    include: {
                        salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                        holds: { orderBy: { heldAt: 'asc' } }
                    }
                });
            });
        },

        async completeOrder(orderId: number, completionRemark: string, actor: SessionUser) {

            return serializable(prisma, async tx => {
                const order = await tx.order.findUnique({ where: { id: orderId } });
                if (!order) throw new HttpError(404, 'Order not found');
                if (order.status !== 'BILLED') {
                    throw new HttpError(400, 'Order must be BILLED before completing');
                }
                return tx.order.update({
                    where: { id: orderId },
                    data: {
                        status: 'COMPLETED',
                        completionRemark: completionRemark.trim(),
                        completedBy: actor.username,
                        completedAt: new Date()
                    },
                    include: {
                        salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                        holds: { orderBy: { heldAt: 'asc' } }
                    }
                });
            });
        },

        async cancelOrder(orderId: number, actor: SessionUser) {

            return serializable(prisma, async tx => {
                const order = await tx.order.findUnique({ where: { id: orderId } });
                if (!order) throw new HttpError(404, 'Order not found');
                if (!canCancelOrder(actor, order)) throw new HttpError(403, 'Insufficient permissions');
                if (['CANCELLED', 'COMPLETED'].includes(order.status)) {
                    throw new HttpError(400, `Order is already ${order.status.toLowerCase()}`);
                }
                return tx.order.update({
                    where: { id: orderId },
                    data: {
                        status: 'CANCELLED',
                        cancelledBy: actor.username,
                        cancelledAt: new Date()
                    },
                    include: {
                        salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                        holds: { orderBy: { heldAt: 'asc' } }
                    }
                });
            });
        },

        async revertOrder(orderId: number, verifiedCredential: VerifiedHostCredential, targetStatus: string, remark: string | undefined, actor: SessionUser) {

            return serializable(prisma, async tx => {
                await assertHostCredentialUnchanged(tx, verifiedCredential);
                const order = await tx.order.findUnique({ where: { id: orderId } });
                if (!order) throw new HttpError(404, 'Order not found');
                if (order.status !== 'CANCELLED') {
                    throw new HttpError(400, 'Only cancelled orders can be reverted');
                }
                const updateData: any = {
                    status: targetStatus,
                    cancelledBy: null,
                    cancelledAt: null
                };

                if (targetStatus === 'ON_HOLD' && remark) {
                    await tx.orderHold.create({
                        data: {
                            orderId,
                            remark: remark.trim(),
                            heldBy: actor.username,
                            heldById: actor.id
                        }
                    });
                }
                if (targetStatus === 'BILLED' && remark) {
                    updateData.billingRemark = remark.trim();
                    updateData.billedBy = actor.username;
                    updateData.billedAt = new Date();
                }

                if (targetStatus === 'PENDING' && remark?.trim()) updateData.revertRemark = remark.trim();

                return tx.order.update({
                    where: { id: orderId },
                    data: updateData,
                    include: {
                        salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                        holds: { orderBy: { heldAt: 'asc' } }
                    }
                });
            });
        }
    };
}
