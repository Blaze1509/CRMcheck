import type { Request, Response } from "express";
import { entryWithLogPage, listSalesEntries, parseLogPageQuery, parseSalesListQuery } from '../services/salesList.js';
import { salesEntriesQuery } from '../repositories/reportQueries.js';
import type { ControllerDependencies } from '../types/dependencies.js';
import { InputError, parseDateRange } from '../validators/queryFilters.js';



/** HTTP adapters extracted without changing the audited validation, response or workflow order. */
export function createSalesController(dependencies: Pick<ControllerDependencies, 'prisma' | 'capitalize' | 'emitToAll'>) {
    const { prisma, capitalize, emitToAll } = dependencies;
    return {
        /** API-087: GET /sales-logs; original index.ts:3605. */
        getSalesLogs: async (_req: Request, res: Response) => {
            try {
                const logs = await prisma.salesLog.findMany({
                    select: {
                        id: true,
                        salesEntryId: true,
                        logType: true,
                        loggedBy: true,
                        loggedAt: true
                    },
                    orderBy: { loggedAt: 'desc' }
                });
                res.json(logs);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-088: GET /sales-logs/full; original index.ts:3623. */
        getSalesLogsFull: async (_req: Request, res: Response) => {
            try {
                const logs = await prisma.salesLog.findMany({
                    include: {
                        salesEntry: {
                            select: { firmName: true, city: true, area: true, gstNo: true }
                        }
                    },
                    orderBy: { loggedAt: 'desc' }
                });
                res.json(logs);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-089: GET /sales-entries; original index.ts:3640. */
        getSalesEntries: async (req: Request, res: Response) => {
            try {
                // A01/A04: `limit` opts into the bounded page with server-side activity summaries; without it the
                // legacy full array below is unchanged (exports, older clients).
                if (req.query.limit !== undefined) return res.json(await listSalesEntries(prisma, parseSalesListQuery(req.query)));
                const range = parseDateRange(req.query.startDate, req.query.endDate);
                const entries = await prisma.$queryRaw(salesEntriesQuery(range));
                res.json(entries);
            } catch (error) {
                if (error instanceof InputError) return res.status(400).json({ error: error.message });
                console.error('Sales entries fetch error:', error);
                res.status(500).json({ error: 'Failed to fetch sales entries' });
            }
        },

        /** API-090: GET /sales-entries/search; original index.ts:3652. */
        getSalesEntriesSearch: async (req: Request, res: Response) => {
            const { q } = req.query as { q?: string };
            const allowedRoles = ['HOST', 'SALES_EXECUTIVE', 'ACCOUNTANT', 'COMPANY_PAYROLL', 'TALLY_CALLER', 'SALES_ADMIN'];
            if (!req.user || (!req.customPermissionGranted && !allowedRoles.includes(req.user.role))) {
                return res.status(403).json({ error: 'Insufficient permissions' });
            }
            if (!q || !q.trim()) {
                return res.status(400).json({ error: 'Search query is required' });
            }
            try {
                const entries = await prisma.salesEntry.findMany({
                    where: {
                        OR: [
                            { firmName: { contains: q, mode: 'insensitive' } },
                            { contactPerson1Number: { contains: q } },
                            { contactPerson2Number: { contains: q } },
                            { gstNo: { contains: q, mode: 'insensitive' } }
                        ]
                    },
                    select: {
                        id: true,
                        firmName: true,
                        gstNo: true,
                        contactPerson1Name: true,
                        contactPerson1Number: true,
                        contactPerson2Name: true,
                        contactPerson2Number: true,
                        accountContactName: true,
                        accountContactNumber: true,
                        city: true,
                        area: true,
                        address: true
                    },
                    take: 20,
                    orderBy: { firmName: 'asc' }
                });
                res.json(entries);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-091: GET /sales-entries/:id; original index.ts:3694. */
        getSalesEntriesId: async (req: Request, res: Response) => {
            const entryId = parseInt(req.params.id || '');
            try {
                // A09: `logLimit` opts into a bounded, cursor-paged log history; without it the full history is unchanged.
                if (req.query.logLimit !== undefined) {
                    const paged = await entryWithLogPage(prisma, entryId, parseLogPageQuery(req.query));
                    return paged ? res.json(paged) : res.status(404).json({ error: 'Entry not found' });
                }
                const entry = await prisma.salesEntry.findUnique({
                    where: { id: entryId },
                    include: {
                        logs: {
                            orderBy: { loggedAt: 'desc' }
                        }
                    }
                });
                if (!entry) return res.status(404).json({ error: 'Entry not found' });
                res.json(entry);
            } catch (err: any) {
                if (err instanceof InputError) return res.status(400).json({ error: err.message });
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-092: POST /sales-entries; original index.ts:3712. */
        postSalesEntries: async (req: Request, res: Response) => {
            const { firmName, gstNo, contactPerson1Name, contactPerson1Number, contactPerson2Name, contactPerson2Number, accountContactName, accountContactNumber, address, landmark, area, city, pincode, email, whatsappNumber } = req.body;

            if (!firmName || !gstNo || !contactPerson1Name || !contactPerson1Number || !address || !city || !pincode) {
                return res.status(400).json({ error: 'Required fields missing' });
            }

            const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
            if (!gstRegex.test(String(gstNo).trim().toUpperCase())) {
                return res.status(400).json({ error: 'Invalid GST number format' });
            }

            try {
                const entry = await prisma.salesEntry.create({
                    data: {
                        firmName,
                        gstNo: gstNo.trim().toUpperCase(),
                        contactPerson1Name,
                        contactPerson1Number,
                        contactPerson2Name,
                        contactPerson2Number,
                        accountContactName,
                        accountContactNumber,
                        address,
                        landmark,
                        area: area ? capitalize(area) : area,
                        city: capitalize(city),
                        pincode,
                        email,
                        whatsappNumber: whatsappNumber || null,
                        createdBy: req.user!.username,
                        createdById: req.user!.id
                    }
                });
                emitToAll('sales_entry_created', entry);
                res.status(201).json(entry);
            } catch (err: any) {
                if (err.code === 'P2002') {
                    return res.status(400).json({ error: 'GST number is already present' });
                }
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-093: POST /sales-entries/:id/visit; original index.ts:3756. */
        postSalesEntriesIdVisit: async (req: Request, res: Response) => {
            const entryId = parseInt(req.params.id || '');
            const { remark, latitude, longitude, locationAccuracy } = req.body;

            try {
                const entry = await prisma.salesEntry.findUnique({ where: { id: entryId } });
                if (!entry) return res.status(404).json({ error: 'Entry not found' });

                const log = await prisma.salesLog.create({
                    data: {
                        salesEntryId: entryId,
                        logType: 'VISIT',
                        remark,
                        latitude: latitude || null,
                        longitude: longitude || null,
                        locationAccuracy: locationAccuracy || null,
                        loggedBy: req.user!.username,
                        loggedById: req.user!.id
                    }
                });
                emitToAll('sales_log_created', { salesEntryId: entryId, log });
                res.status(201).json(log);
            } catch (err: any) {
                console.error('Sales visit log error:', err);
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-094: POST /sales-entries/:id/call; original index.ts:3784. */
        postSalesEntriesIdCall: async (req: Request, res: Response) => {
            const entryId = parseInt(req.params.id || '');
            const { callType, remark } = req.body;

            if (!callType || !['RECEIVED', 'OUTGOING'].includes(callType)) {
                return res.status(400).json({ error: 'Valid call type required (RECEIVED or OUTGOING)' });
            }

            try {
                const entry = await prisma.salesEntry.findUnique({ where: { id: entryId } });
                if (!entry) return res.status(404).json({ error: 'Entry not found' });

                const log = await prisma.salesLog.create({
                    data: {
                        salesEntryId: entryId,
                        logType: 'CALL',
                        callType,
                        remark,
                        loggedBy: req.user!.username,
                        loggedById: req.user!.id
                    }
                });
                emitToAll('sales_log_created', { salesEntryId: entryId, log });
                res.status(201).json(log);
            } catch (err: any) {
                console.error('Sales call log error:', err);
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-095: PUT /sales-entries/:id; original index.ts:3814. */
        putSalesEntriesId: async (req: Request, res: Response) => {
            const entryId = parseInt(req.params.id || '');
            const { firmName, gstNo, contactPerson1Name, contactPerson1Number, contactPerson2Name, contactPerson2Number, accountContactName, accountContactNumber, address, landmark, area, city, pincode, email, whatsappNumber } = req.body;

            try {
                const updateData: any = {};
                if (firmName) updateData.firmName = firmName;
                if (gstNo) updateData.gstNo = gstNo.trim().toUpperCase();
                if (contactPerson1Name) updateData.contactPerson1Name = contactPerson1Name;
                if (contactPerson1Number) updateData.contactPerson1Number = contactPerson1Number;
                if (contactPerson2Name !== undefined) updateData.contactPerson2Name = contactPerson2Name;
                if (contactPerson2Number !== undefined) updateData.contactPerson2Number = contactPerson2Number;
                if (accountContactName !== undefined) updateData.accountContactName = accountContactName;
                if (accountContactNumber !== undefined) updateData.accountContactNumber = accountContactNumber;
                if (address) updateData.address = address;
                if (landmark !== undefined) updateData.landmark = landmark;
                if (area !== undefined) updateData.area = area ? capitalize(area) : area;
                if (city) updateData.city = capitalize(city);
                if (pincode) updateData.pincode = pincode;
                if (email !== undefined) updateData.email = email;
                if (whatsappNumber !== undefined) updateData.whatsappNumber = whatsappNumber || null;

                const entry = await prisma.salesEntry.update({
                    where: { id: entryId },
                    data: updateData
                });

                const rows = await prisma.$queryRaw<any[]>`
            SELECT 
                se.*,
                COUNT(CASE WHEN sl."logType" = 'VISIT' THEN 1 END)::int as "visitCount",
                COUNT(CASE WHEN sl."logType" = 'CALL' THEN 1 END)::int as "callCount"
            FROM "SalesEntry" se
            LEFT JOIN "SalesLog" sl ON se.id = sl."salesEntryId"
            WHERE se.id = ${entryId}
            GROUP BY se.id
        `;
                const entryWithCounts = rows[0];

                emitToAll('sales_entry_updated', entryWithCounts);
                res.json(entryWithCounts);
            } catch (err: any) {
                if (err.code === 'P2002') {
                    return res.status(400).json({ error: 'GST number is already present' });
                }
                res.status(500).json({ error: String(err) });
            }
        },
    };
}
