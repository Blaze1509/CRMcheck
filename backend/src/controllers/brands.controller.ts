import bcrypt from 'bcryptjs';
import type { Request, Response } from "express";
import { createBrandsService } from '../services/brands.service.js';
import type { ControllerDependencies } from '../types/dependencies.js';



/** HTTP adapters extracted without changing the audited validation, response or workflow order. */
export function createBrandsController(dependencies: Pick<ControllerDependencies, 'prisma' | 'capitalize' | 'emitToAll' | 'revokeSockets' | 'io'>) {
    const { prisma, capitalize, emitToAll, revokeSockets, io } = dependencies;
    const workflows = createBrandsService(prisma);
    return {
        /** API-096: GET /brands; original index.ts:3865. */
        getBrands: async (_req: Request, res: Response) => {
            try {
                const brands = await prisma.brand.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
                res.json(brands);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-097: POST /brands; original index.ts:3874. */
        postBrands: async (req: Request, res: Response) => {
            const { name, secretPassword: sp } = req.body as { name: string; secretPassword: string };
            if (!name || !name.trim()) return res.status(400).json({ error: 'Brand name is required' });
            if (!sp) return res.status(400).json({ error: 'Secret password is required' });
            try {
                const dbUser = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { secretPassword: true } });
                if (!dbUser || !await bcrypt.compare(sp, dbUser.secretPassword)) {
                    return res.status(401).json({ error: 'Invalid secret password' });
                }
                const normalizedName = capitalize(name);
                const existing = await prisma.brand.findFirst({ where: { name: { equals: normalizedName, mode: 'insensitive' } } });
                if (existing) {
                    if (existing.isActive) return res.status(400).json({ error: 'Brand already exists' });
                    const brand = await prisma.brand.update({ where: { id: existing.id }, data: { isActive: true, name: normalizedName } });
                    emitToAll('brand_created', brand);
                    return res.status(201).json(brand);
                }
                const brand = await prisma.brand.create({ data: { name: normalizedName } });
                emitToAll('brand_created', brand);
                res.status(201).json(brand);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-098: PUT /brands/:id; original index.ts:3899. */
        putBrandsId: async (req: Request, res: Response) => {
            const brandId = parseInt(req.params.id || '');
            const { name, secretPassword: sp } = req.body as { name: string; secretPassword: string };
            if (!name || !name.trim()) return res.status(400).json({ error: 'Brand name is required' });
            if (!sp) return res.status(400).json({ error: 'Secret password is required' });
            try {
                const dbUser = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { secretPassword: true } });
                if (!dbUser || !await bcrypt.compare(sp, dbUser.secretPassword)) {
                    return res.status(401).json({ error: 'Invalid secret password' });
                }
                const normalizedName = capitalize(name);
                const { brand, previousName } = await workflows.renameBrand(brandId, normalizedName);
                // Brand-based users carry the brand in their session, so they sign in again under the new name.
                if (previousName !== brand.name) {
                    for (const socket of io.sockets.sockets.values()) {
                        if (socket.data.user?.brandName === previousName) revokeSockets(socket.data.user.id);
                    }
                }
                emitToAll('brand_updated', brand);
                res.json(brand);
            } catch (err: any) {
                if (err.code === 'P2002') return res.status(400).json({ error: 'Brand already exists' });
                if (err.code === 'P2025') return res.status(404).json({ error: 'Brand not found' });
                if (err.code === 'P2034') return res.status(409).json({ error: 'Brand changed concurrently. Refresh and try again.' });
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-099: DELETE /brands/:id; original index.ts:3919. */
        deleteBrandsId: async (req: Request, res: Response) => {
            const brandId = parseInt(req.params.id || '');
            const { secretPassword: sp } = req.body as { secretPassword: string };
            if (!sp) return res.status(400).json({ error: 'Secret password is required' });
            try {
                const dbUser = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { secretPassword: true } });
                if (!dbUser || !await bcrypt.compare(sp, dbUser.secretPassword)) {
                    return res.status(401).json({ error: 'Invalid secret password' });
                }
                const brand = await prisma.brand.findUnique({ where: { id: brandId } });
                if (!brand) return res.status(404).json({ error: 'Brand not found' });
                const updated = await prisma.brand.update({ where: { id: brandId }, data: { isActive: false } });

                // Clear brandName from COMPANY_BASED_ACCESS users
                await prisma.user.updateMany({
                    where: { brandName: brand.name, role: 'COMPANY_BASED_ACCESS' },
                    data: { brandName: null }
                });

                for (const socket of io.sockets.sockets.values()) {
                    if (socket.data.user?.brandName === brand.name) revokeSockets(socket.data.user.id);
                }
                emitToAll('brand_deleted', { id: brandId });
                res.json({ success: true, brand: updated });
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-100: GET /brands/:brandName/products; original index.ts:3950. */
        getBrandsBrandNameProducts: async (req: Request, res: Response) => {
            const { brandName } = req.params;
            if (!brandName) return res.status(400).json({ error: 'Brand name is required' });
            try {
                const products = await prisma.brandProduct.findMany({
                    where: { brandName },
                    select: { id: true, code: true, configuration: true },
                    orderBy: { code: 'asc' }
                });
                res.json(products);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-101: POST /brands/:brandName/products; original index.ts:3965. */
        postBrandsBrandNameProducts: async (req: Request, res: Response) => {
            const { brandName } = req.params;
            const { products, mode } = req.body;
            if (!brandName || !Array.isArray(products) || !products.length || products.length > 10000 || !['replace', 'merge'].includes(mode)) {
                return res.status(400).json({ error: 'A brand, 1-10000 products and replace or merge mode are required' });
            }
            const codes = new Set<string>();
            const data: Array<{ brandName: string; code: string; configuration: string }> = [];
            for (const product of products) {
                if (!product || typeof product.code !== 'string' || !product.code.trim() || product.code.trim().length > 100 ||
                    typeof product.configuration !== 'string' || !product.configuration.trim() || product.configuration.trim().length > 500) {
                    return res.status(400).json({ error: 'Each product needs a code (1-100 characters) and configuration (1-500 characters)' });
                }
                const code = product.code.trim();
                if (codes.has(code)) return res.status(400).json({ error: `Duplicate product code: ${code}` });
                codes.add(code);
                data.push({ brandName, code, configuration: product.configuration.trim() });
            }
            try {
                const count = await workflows.importProducts(brandName, mode, data);
                if (count === null) return res.status(404).json({ error: 'Brand not found' });
                res.json({ success: true, count, skipped: data.length - count, mode });
            } catch (error) {
                console.error('Product import failed:', error);
                res.status(500).json({ error: 'Failed to import products' });
            }
        },

        /** API-102: DELETE /brands/:brandName/products; original index.ts:3999. */
        deleteBrandsBrandNameProducts: async (req: Request, res: Response) => {
            const { brandName } = req.params;
            if (!brandName) return res.status(400).json({ error: 'Brand name is required' });
            try {
                const result = await prisma.brandProduct.deleteMany({ where: { brandName } });
                res.json({ success: true, deletedCount: result.count });
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },
    };
}
