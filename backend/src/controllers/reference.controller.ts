import type { Request, Response } from "express";
import type { ControllerDependencies } from '../types/dependencies.js';



/** HTTP adapters extracted without changing the audited validation, response or workflow order. */
export function createReferenceController(dependencies: Pick<ControllerDependencies, 'prisma' | 'emitToAll'>) {
    const { prisma, emitToAll } = dependencies;
    return {
        /** API-045: GET /cities; original index.ts:2156. */
        getCities: async (_req: Request, res: Response) => {
            try {
                const cities = await prisma.city.findMany({
                    where: { isActive: true },
                    orderBy: { name: 'asc' }
                });
                res.json(cities);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-046: GET /cities/protected; original index.ts:2168. */
        getCitiesProtected: async (_req: Request, res: Response) => {
            try {
                const cities = await prisma.city.findMany({
                    where: { isActive: true },
                    orderBy: { name: 'asc' }
                });
                res.json(cities);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-047: POST /cities; original index.ts:2180. */
        postCities: async (req: Request, res: Response) => {
            const { name } = req.body as { name: string };

            if (!name || !name.trim()) {
                return res.status(400).json({ error: 'City name is required' });
            }

            try {
                // Check if a city with this name already exists (including inactive ones)
                const existingCity = await prisma.city.findUnique({
                    where: { name: name.trim() }
                });

                if (existingCity) {
                    if (existingCity.isActive) {
                        return res.status(400).json({ error: 'City already exists' });
                    } else {
                        // Reactivate the existing city
                        const city = await prisma.city.update({
                            where: { id: existingCity.id },
                            data: { isActive: true }
                        });
                        emitToAll('city_created', city);
                        return res.status(201).json(city);
                    }
                }

                // Create new city if none exists
                const city = await prisma.city.create({
                    data: { name: name.trim() }
                });

                emitToAll('city_created', city);
                res.status(201).json(city);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-048: PUT /cities/:id; original index.ts:2219. */
        putCitiesId: async (req: Request, res: Response) => {
            const cityId = parseInt(req.params.id || '');
            const { name } = req.body as { name: string };

            if (!name || !name.trim()) {
                return res.status(400).json({ error: 'City name is required' });
            }

            try {
                const city = await prisma.city.update({
                    where: { id: cityId },
                    data: { name: name.trim() }
                });

                emitToAll('city_updated', city);
                res.json(city);
            } catch (err: any) {
                if (err.code === 'P2002') {
                    return res.status(400).json({ error: 'City already exists' });
                }
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-049: DELETE /cities/:id; original index.ts:2243. */
        deleteCitiesId: async (req: Request, res: Response) => {
            const cityId = parseInt(req.params.id || '');

            try {
                const city = await prisma.city.update({
                    where: { id: cityId },
                    data: { isActive: false }
                });

                // Also deactivate all areas in this city
                await prisma.area.updateMany({
                    where: { cityId: cityId },
                    data: { isActive: false }
                });

                emitToAll('city_deleted', { id: cityId });
                res.json({ success: true, city });
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-050: GET /areas; original index.ts:2266. */
        getAreas: async (req: Request, res: Response) => {
            const { cityId } = req.query as { cityId?: string };

            try {
                const whereClause: any = { isActive: true };
                if (cityId) {
                    whereClause.cityId = parseInt(cityId);
                }

                const areas = await prisma.area.findMany({
                    where: whereClause,
                    include: { city: true },
                    orderBy: { name: 'asc' }
                });
                res.json(areas);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-051: GET /areas/protected; original index.ts:2286. */
        getAreasProtected: async (req: Request, res: Response) => {
            const { cityId } = req.query as { cityId?: string };

            try {
                const whereClause: any = { isActive: true };
                if (cityId) {
                    whereClause.cityId = parseInt(cityId);
                }

                const areas = await prisma.area.findMany({
                    where: whereClause,
                    include: { city: true },
                    orderBy: { name: 'asc' }
                });
                res.json(areas);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-052: POST /areas; original index.ts:2306. */
        postAreas: async (req: Request, res: Response) => {
            const { name, cityId } = req.body as { name: string; cityId: number };

            if (!name || !name.trim() || !cityId) {
                return res.status(400).json({ error: 'Area name and city are required' });
            }

            try {
                // Check if city exists
                const city = await prisma.city.findUnique({ where: { id: cityId } });
                if (!city || !city.isActive) {
                    return res.status(400).json({ error: 'Invalid city selected' });
                }

                // Check if area already exists in this city
                const existingArea = await prisma.area.findUnique({
                    where: {
                        name_cityId: {
                            name: name.trim(),
                            cityId: cityId
                        }
                    }
                });

                if (existingArea) {
                    if (existingArea.isActive) {
                        return res.status(400).json({ error: 'Area already exists in this city' });
                    } else {
                        // Reactivate the existing area
                        const area = await prisma.area.update({
                            where: { id: existingArea.id },
                            data: { isActive: true },
                            include: { city: true }
                        });
                        emitToAll('area_created', area);
                        return res.status(201).json(area);
                    }
                }

                // Create new area
                const area = await prisma.area.create({
                    data: {
                        name: name.trim(),
                        cityId: cityId
                    },
                    include: { city: true }
                });

                emitToAll('area_created', area);
                res.status(201).json(area);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-053: PUT /areas/:id; original index.ts:2361. */
        putAreasId: async (req: Request, res: Response) => {
            const areaId = parseInt(req.params.id || '');
            const { name, cityId } = req.body as { name: string; cityId: number };

            if (!name || !name.trim() || !cityId) {
                return res.status(400).json({ error: 'Area name and city are required' });
            }

            try {
                const area = await prisma.area.update({
                    where: { id: areaId },
                    data: {
                        name: name.trim(),
                        cityId: cityId
                    },
                    include: { city: true }
                });

                emitToAll('area_updated', area);
                res.json(area);
            } catch (err: any) {
                if (err.code === 'P2002') {
                    return res.status(400).json({ error: 'Area already exists in this city' });
                }
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-054: DELETE /areas/:id; original index.ts:2389. */
        deleteAreasId: async (req: Request, res: Response) => {
            const areaId = parseInt(req.params.id || '');

            try {
                const area = await prisma.area.update({
                    where: { id: areaId },
                    data: { isActive: false }
                });

                emitToAll('area_deleted', { id: areaId });
                res.json({ success: true, area });
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-055: GET /categories; original index.ts:2406. */
        getCategories: async (_req: Request, res: Response) => {
            try {
                const categories = await prisma.category.findMany({
                    where: { isActive: true },
                    orderBy: { name: 'asc' }
                });
                res.json(categories);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-056: GET /categories/protected; original index.ts:2418. */
        getCategoriesProtected: async (_req: Request, res: Response) => {
            try {
                const categories = await prisma.category.findMany({
                    where: { isActive: true },
                    orderBy: { name: 'asc' }
                });
                res.json(categories);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-057: POST /categories; original index.ts:2430. */
        postCategories: async (req: Request, res: Response) => {
            const { name } = req.body as { name: string };

            if (!name || !name.trim()) {
                return res.status(400).json({ error: 'Category name is required' });
            }

            try {
                // Check if a category with this name already exists (including inactive ones)
                const existingCategory = await prisma.category.findUnique({
                    where: { name: name.trim() }
                });

                if (existingCategory) {
                    if (existingCategory.isActive) {
                        return res.status(400).json({ error: 'Category already exists' });
                    } else {
                        // Reactivate the existing category
                        const category = await prisma.category.update({
                            where: { id: existingCategory.id },
                            data: { isActive: true }
                        });
                        emitToAll('category_created', category);
                        return res.status(201).json(category);
                    }
                }

                // Create new category if none exists
                const category = await prisma.category.create({
                    data: { name: name.trim() }
                });

                emitToAll('category_created', category);
                res.status(201).json(category);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-058: PUT /categories/:id; original index.ts:2469. */
        putCategoriesId: async (req: Request, res: Response) => {
            const categoryId = parseInt(req.params.id || '');
            const { name } = req.body as { name: string };

            if (!name || !name.trim()) {
                return res.status(400).json({ error: 'Category name is required' });
            }

            try {
                const category = await prisma.category.update({
                    where: { id: categoryId },
                    data: { name: name.trim() }
                });

                emitToAll('category_updated', category);
                res.json(category);
            } catch (err: any) {
                if (err.code === 'P2002') {
                    return res.status(400).json({ error: 'Category already exists' });
                }
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-059: DELETE /categories/:id; original index.ts:2493. */
        deleteCategoriesId: async (req: Request, res: Response) => {
            const categoryId = parseInt(req.params.id || '');

            // CSRF protection: require X-Requested-With header
            if (!req.headers['x-requested-with']) {
                return res.status(403).json({ error: 'CSRF protection: X-Requested-With header required' });
            }

            try {
                const category = await prisma.category.update({
                    where: { id: categoryId },
                    data: { isActive: false }
                });

                emitToAll('category_deleted', { id: categoryId });
                res.json({ success: true, category });
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-060: GET /service-categories; original index.ts:2515. */
        getServiceCategories: async (_req: Request, res: Response) => {
            try {
                const categories = await prisma.serviceCategory.findMany({
                    where: { isActive: true },
                    orderBy: { name: 'asc' }
                });
                res.json(categories);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-061: GET /service-categories/protected; original index.ts:2527. */
        getServiceCategoriesProtected: async (_req: Request, res: Response) => {
            try {
                const categories = await prisma.serviceCategory.findMany({
                    where: { isActive: true },
                    orderBy: { name: 'asc' }
                });
                res.json(categories);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-062: POST /service-categories; original index.ts:2539. */
        postServiceCategories: async (req: Request, res: Response) => {
            const { name } = req.body as { name: string };

            if (!name || !name.trim()) {
                return res.status(400).json({ error: 'Service category name is required' });
            }

            try {
                // A deleted category still owns its unique name: bring it back, as POST /categories does.
                const existing = await prisma.serviceCategory.findUnique({ where: { name: name.trim() } });
                if (existing && !existing.isActive) {
                    const category = await prisma.serviceCategory.update({ where: { id: existing.id }, data: { isActive: true } });
                    emitToAll('service_category_created', category);
                    return res.status(201).json(category);
                }

                const category = await prisma.serviceCategory.create({
                    data: { name: name.trim() }
                });

                emitToAll('service_category_created', category);
                res.status(201).json(category);
            } catch (err: any) {
                if (err.code === 'P2002') {
                    return res.status(400).json({ error: 'Service category already exists' });
                }
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-063: PUT /service-categories/:id; original index.ts:2561. */
        putServiceCategoriesId: async (req: Request, res: Response) => {
            const categoryId = parseInt(req.params.id || '');
            const { name } = req.body as { name: string };

            if (!name || !name.trim()) {
                return res.status(400).json({ error: 'Service category name is required' });
            }

            try {
                const category = await prisma.serviceCategory.update({
                    where: { id: categoryId },
                    data: { name: name.trim() }
                });

                emitToAll('service_category_updated', category);
                res.json(category);
            } catch (err: any) {
                if (err.code === 'P2002') {
                    return res.status(400).json({ error: 'Service category already exists' });
                }
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-064: DELETE /service-categories/:id; original index.ts:2585. */
        deleteServiceCategoriesId: async (req: Request, res: Response) => {
            const categoryId = parseInt(req.params.id || '');

            try {
                const category = await prisma.serviceCategory.update({
                    where: { id: categoryId },
                    data: { isActive: false }
                });

                emitToAll('service_category_deleted', { id: categoryId });
                res.json({ success: true, category });
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },
    };
}
