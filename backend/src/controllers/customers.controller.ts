import type { Request, Response } from "express";
import { InputError } from '../validators/queryFilters.js';
import { listCustomerInsights, listCustomers, parseCustomerListQuery } from '../services/customerList.js';
import { jsonWithRows } from '../services/jsonRows.js';
import { HttpError } from '../errors/HttpError.js';
import { customerHistory } from '../services/customerHistory.js';
import type { ControllerDependencies } from '../types/dependencies.js';



/** HTTP adapters extracted without changing the audited validation, response or workflow order. */
export function createCustomersController(dependencies: Pick<ControllerDependencies, 'prisma' | 'emitToAll'>) {
    const { prisma, emitToAll } = dependencies;
    return {
        /** API-029: GET /customers/:id/history; original index.ts:1752. */
        getCustomersIdHistory: async (req: Request, res: Response) => {
            try {
                res.json(await customerHistory(prisma, req.user!, req.params.id, req.query));
            } catch (error) {
                if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
                console.error('Customer history failed:', error);
                res.status(500).json({ error: 'Failed to fetch customer history' });
            }
        },

        /** API-030: GET /customers; original index.ts:1762. */
        getCustomers: async (_req: Request, res: Response) => {
            try {
                const customers = await prisma.customer.findMany({ orderBy: { createdAt: 'desc' } });
                res.json(customers);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-031: GET /customers/phone/:phone; original index.ts:1771. */
        getCustomersPhonePhone: async (req: Request, res: Response) => {
            const phone = req.params.phone;
            if (!phone) return res.status(400).json({ error: 'phone is required' });
            try {
                const customer = await prisma.customer.findUnique({ where: { phone: phone as string } });
                if (!customer) return res.status(404).json({ error: 'Not found' });
                res.json(customer);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-032: GET /carry-in-customers/phone/:phone; original index.ts:1783. */
        getCarryInCustomersPhonePhone: async (req: Request, res: Response) => {
            const phone = req.params.phone;
            if (!phone) return res.status(400).json({ error: 'phone is required' });
            try {
                const customer = await prisma.customer.findUnique({ where: { phone: phone as string } });
                if (!customer) return res.status(404).json({ error: 'Not found' });
                res.json(customer);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-033: GET /customers/analytics; original index.ts:1795. */
        getCustomersAnalytics: async (_req: Request, res: Response) => {
            try {
                const customers = await prisma.customer.findMany({
                    select: {
                        id: true,
                        name: true,
                        phone: true,
                        email: true,
                        address: true,
                        outsideCalls: true,
                        carryInServices: true,
                        totalInteractions: true,
                        lastCallDate: true,
                        lastServiceDate: true,
                        lastActivityDate: true,
                        createdAt: true
                    },
                    orderBy: { lastActivityDate: 'desc' }
                });
                res.json(customers);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-034: GET /customers/directory; original index.ts:1820. */
        getCustomersDirectory: async (req: Request, res: Response) => {
            try {
                // A01: `limit` opts into the bounded page; without it the legacy full array below is unchanged.
                if (req.query.limit !== undefined) return res.json(await listCustomers(prisma, parseCustomerListQuery(req.query)));
                // Customer insights: every customer with only the analysed fields (see listCustomerInsights).
                if (req.query.view === 'insights') {
                    const { fields, rowsJson, top } = await listCustomerInsights(prisma);
                    return res.type('application/json').send(jsonWithRows(fields, rowsJson, { top }));
                }
                const customers = await prisma.customer.findMany({
                    select: {
                        id: true,
                        name: true,
                        phone: true,
                        email: true,
                        address: true,
                        outsideCalls: true,
                        carryInServices: true,
                        totalInteractions: true,
                        lastActivityDate: true,
                        createdAt: true
                    },
                    orderBy: { lastActivityDate: 'desc' }
                });
                res.json(customers);
            } catch (err: any) {
                if (err instanceof InputError) return res.status(400).json({ error: err.message });
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-035: PUT /customers/:id; original index.ts:1843. */
        putCustomersId: async (req: Request, res: Response) => {
            const customerId = parseInt(req.params.id || '');
            const { name, phone, email, address } = req.body as {
                name?: string;
                phone?: string;
                email?: string;
                address?: string;
            };

            if (isNaN(customerId)) {
                return res.status(400).json({ error: 'Invalid customer ID' });
            }

            try {
                const updateData: any = {};
                if (name !== undefined) updateData.name = name;
                if (phone !== undefined) updateData.phone = phone;
                if (email !== undefined) updateData.email = email || null;
                if (address !== undefined) updateData.address = address || null;

                const customer = await prisma.customer.update({
                    where: { id: customerId },
                    data: updateData
                });

                emitToAll('customer_updated', customer);
                res.json(customer);
            } catch (err: any) {
                if (err.code === 'P2002') {
                    return res.status(400).json({ error: 'Phone number already exists' });
                }
                if (err.code === 'P2025') {
                    return res.status(404).json({ error: 'Customer not found' });
                }
                res.status(500).json({ error: String(err) });
            }
        },
    };
}
