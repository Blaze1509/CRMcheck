import type { Prisma, PrismaClient } from '@prisma/client';
import { serializable } from '../repositories/transaction.js';
export async function createCallWithCustomer(prisma: PrismaClient, data: Omit<Prisma.CallUncheckedCreateInput, 'customerId'>) {
    return serializable(prisma, async tx => {
        const customer = await tx.customer.upsert({
            where: { phone: data.phone }, update: { phone: data.phone },
            create: { name: data.customerName, phone: data.phone, email: data.email ?? null, address: data.address ?? null }
        });
        const call = await tx.call.create({ data: { ...data, customerId: customer.id } });
        await tx.customer.update({ where: { id: customer.id }, data: {
            outsideCalls: { increment: 1 }, totalInteractions: { increment: 1 },
            lastCallDate: new Date(), lastActivityDate: new Date()
        } });
        return call;
    });
}
export async function createServiceWithCustomer(prisma: PrismaClient, data: Omit<Prisma.CarryInServiceUncheckedCreateInput, 'customerId'>) {
    return serializable(prisma, async tx => {
        const customer = await tx.customer.upsert({
            where: { phone: data.phone }, update: { phone: data.phone },
            create: { name: data.customerName, phone: data.phone, email: data.email ?? null, address: data.address ?? null }
        });
        const service = await tx.carryInService.create({ data: { ...data, customerId: customer.id } });
        await tx.customer.update({ where: { id: customer.id }, data: {
            carryInServices: { increment: 1 }, totalInteractions: { increment: 1 },
            lastServiceDate: new Date(), lastActivityDate: new Date()
        } });
        return service;
    });
}
