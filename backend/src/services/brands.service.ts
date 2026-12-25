import type { PrismaClient } from '@prisma/client';
import { serializable } from '../repositories/transaction.js';

/** Transaction-owning use cases. HTTP validation, response mapping and post-commit publication stay in controllers. */
export function createBrandsService(prisma: PrismaClient) {
    return {
        /**
         * Orders, catalog products and brand-based users store the brand by name, so a rename moves them in the same
         * transaction; otherwise the catalog looks empty and brand-based users lose sight of their orders.
         */
        async renameBrand(brandId: number, name: string) {
            return serializable(prisma, async tx => {
                const previous = await tx.brand.findUniqueOrThrow({ where: { id: brandId } });
                const brand = await tx.brand.update({ where: { id: brandId }, data: { name } });
                if (previous.name !== name) {
                    // Leftover products already stored under the new name keep their rows (brandName + code is unique).
                    const taken = await tx.brandProduct.findMany({ where: { brandName: name }, select: { code: true } });
                    await tx.brandProduct.updateMany({ where: { brandName: previous.name, code: { notIn: taken.map(product => product.code) } }, data: { brandName: name } });
                    await tx.user.updateMany({ where: { brandName: previous.name }, data: { brandName: name } });
                    await tx.order.updateMany({ where: { brandName: previous.name }, data: { brandName: name } });
                }
                return { brand, previousName: previous.name };
            });
        },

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
