import type { PrismaClient } from '@prisma/client';
import { serializable } from '../repositories/transaction.js';

/** Transaction-owning use cases. HTTP validation, response mapping and post-commit publication stay in controllers. */
export function createBrandsService(prisma: PrismaClient) {
    return {
        async importProducts(brandName: string, mode: string, data: Array<{ brandName: string; code: string; configuration: string }>) {

            return serializable(prisma, async tx => {
                const brand = await tx.brand.findFirst({ where: { name: brandName, isActive: true } });
                if (!brand) return null;
                if (mode === 'replace') await tx.brandProduct.deleteMany({ where: { brandName } });
                const result = await tx.brandProduct.createMany({ data, skipDuplicates: mode === 'merge' });
                return result.count;
            });
        }
    };
}
