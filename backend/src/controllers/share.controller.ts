import crypto from 'crypto';
import type { Request, Response } from "express";
import jwt from 'jsonwebtoken';
import { createCallInTransaction, createServiceInTransaction } from '../services/interactions.js';
import type { ControllerDependencies } from '../types/dependencies.js';
import { consumeShareLink, isConsumptionConflict, isShareLinkConsumed } from '../services/shareConsumption.js';
import { serializable } from '../repositories/transaction.js';



/** Base URL for share links; a trailing slash in the setting would give "//share/...", which the app cannot open. */
const defaultFrontend = () => (process.env.FRONTEND_ORIGIN || 'http://localhost:5173').replace(/\/+$/, '');

/** HTTP adapters extracted without changing the audited validation, response or workflow order. */
export function createShareController(dependencies: Pick<ControllerDependencies, 'prisma' | 'JWT_SECRET' | 'emitToAll' | 'frontendBase'>) {
    // A customer organisation's links open under its own address (/o/<slug>).
    const frontendOrigin = () => dependencies.frontendBase ?? defaultFrontend();
    const { prisma, JWT_SECRET, emitToAll } = dependencies;
    return {
        /** API-077: POST /share/create-link; original index.ts:3071. */
        postShareCreateLink: async (req: Request, res: Response) => {
            try {
                // Create JWT token with 24 hour expiry and unique ID
                const token = jwt.sign(
                    {
                        type: 'share-link',
                        id: crypto.randomUUID(), // Unique ID ensures no duplicates
                        createdBy: req.user!.username,
                        createdAt: Date.now(),
                        exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60) // 24 hours
                    },
                    JWT_SECRET
                );

                const shareUrl = `${frontendOrigin()}/share/${token}`;

                res.json({
                    success: true,
                    shareUrl,
                    linkId: token,
                    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
                });
            } catch (err: any) {
                console.error('Create share link error:', err);
                res.status(500).json({ error: 'Failed to create share link' });
            }
        },

        /** API-078: POST /share/create-service-link; original index.ts:3099. */
        postShareCreateServiceLink: async (req: Request, res: Response) => {
            try {
                const token = jwt.sign(
                    {
                        type: 'service-share-link',
                        id: crypto.randomUUID(),
                        createdBy: req.user!.username,
                        createdAt: Date.now(),
                        exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60)
                    },
                    JWT_SECRET
                );

                const shareUrl = `${frontendOrigin()}/share-service/${token}`;

                res.json({
                    success: true,
                    shareUrl,
                    linkId: token,
                    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
                });
            } catch (err: any) {
                console.error('Create service share link error:', err);
                res.status(500).json({ error: 'Failed to create service share link' });
            }
        },

        /** API-079: POST /share/create-sales-link; original index.ts:3126. */
        postShareCreateSalesLink: async (req: Request, res: Response) => {
            try {
                // Create JWT token with 1 hour expiry and unique ID
                const token = jwt.sign(
                    {
                        type: 'sales-share-link',
                        id: crypto.randomUUID(), // Unique ID ensures no duplicates
                        createdBy: req.user!.username,
                        createdAt: Date.now(),
                        exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60) // 24 hours
                    },
                    JWT_SECRET
                );

                const shareUrl = `${frontendOrigin()}/share/sales/${token}`;

                res.json({
                    success: true,
                    shareUrl,
                    linkId: token,
                    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
                });
            } catch (err: any) {
                console.error('Create sales share link error:', err);
                res.status(500).json({ error: 'Failed to create sales share link' });
            }
        },

        /** API-080: GET /share/:linkId; original index.ts:3154. */
        getShareLinkId: async (req: Request, res: Response) => {
            const { linkId } = req.params;

            if (!linkId) {
                return res.status(400).json({ error: 'Link ID is required' });
            }

            try {
                // Check if token was already used
                if (await isShareLinkConsumed(prisma, linkId)) {
                    return res.status(404).json({ error: 'Share link has already been used' });
                }

                // Verify JWT token
                const decoded = jwt.verify(linkId, JWT_SECRET) as any;

                if (decoded.type !== 'share-link') {
                    return res.status(404).json({ error: 'Invalid share link' });
                }

                res.json({
                    success: true,
                    valid: true,
                    createdAt: new Date(decoded.createdAt).toISOString(),
                    expiresAt: new Date(decoded.exp * 1000).toISOString()
                });
            } catch (err: any) {
                if (err.name === 'TokenExpiredError') {
                    return res.status(404).json({ error: 'Share link has expired' });
                }
                if (isConsumptionConflict(err)) {
                    return res.status(404).json({ error: 'Share link has already been used' });
                }
                if (err.name === 'JsonWebTokenError') {
                    return res.status(404).json({ error: 'Invalid share link' });
                }
                console.error('Validate share link error:', err);
                res.status(500).json({ error: 'Failed to validate share link' });
            }
        },

        /** API-081: GET /share/sales/:linkId; original index.ts:3192. */
        getShareSalesLinkId: async (req: Request, res: Response) => {
            const { linkId } = req.params;

            if (!linkId) {
                return res.status(400).json({ error: 'Link ID is required' });
            }

            try {
                // Check if token was already used
                if (await isShareLinkConsumed(prisma, linkId)) {
                    return res.status(404).json({ error: 'Share link has already been used' });
                }

                // Verify JWT token
                const decoded = jwt.verify(linkId, JWT_SECRET) as any;

                if (decoded.type !== 'sales-share-link') {
                    return res.status(404).json({ error: 'Invalid sales share link' });
                }

                // Create public access token for city/area data
                const publicToken = crypto.randomBytes(32).toString('hex');
                const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

                await prisma.publicAccessToken.create({
                    data: {
                        token: publicToken,
                        expiresAt
                    }
                });

                // Set cookie for 1 hour
                res.cookie('publicAccessToken', publicToken, {
                    httpOnly: true,
                    secure: process.env.NODE_ENV === 'production',
                    sameSite: 'lax',
                    maxAge: 60 * 60 * 1000 // 1 hour
                });

                res.json({
                    success: true,
                    valid: true,
                    publicToken,
                    createdAt: new Date(decoded.createdAt).toISOString(),
                    expiresAt: new Date(decoded.exp * 1000).toISOString(),
                    publicAccessExpiresAt: expiresAt.toISOString()
                });
            } catch (err: any) {
                if (err.name === 'TokenExpiredError') {
                    return res.status(404).json({ error: 'Share link has expired' });
                }
                if (isConsumptionConflict(err)) {
                    return res.status(404).json({ error: 'Share link has already been used' });
                }
                if (err.name === 'JsonWebTokenError') {
                    return res.status(404).json({ error: 'Invalid share link' });
                }
                console.error('Validate sales share link error:', err);
                res.status(500).json({ error: 'Failed to validate share link' });
            }
        },

        /** API-082: POST /share/sales/:linkId/submit; original index.ts:3251. */
        postShareSalesLinkIdSubmit: async (req: Request, res: Response) => {
            const { linkId } = req.params;
            const { firmName, gstNo, contactPerson1Name, contactPerson1Number, contactPerson2Name, contactPerson2Number, accountContactName, accountContactNumber, address, landmark, area, city, pincode, email, whatsappNumber } = req.body;

            if (!linkId) {
                return res.status(400).json({ error: 'Link ID is required' });
            }

            if (!firmName || !gstNo || !contactPerson1Name || !contactPerson1Number || !address || !area || !city || !pincode) {
                return res.status(400).json({ error: 'Required fields missing (area is required)' });
            }

            const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
            if (!gstRegex.test(String(gstNo).trim().toUpperCase())) {
                return res.status(400).json({ error: 'Invalid GST number format' });
            }

            try {
                // Check if token was already used
                if (await isShareLinkConsumed(prisma, linkId)) {
                    return res.status(404).json({ error: 'Share link has already been used' });
                }

                // Verify JWT token
                const decoded = jwt.verify(linkId, JWT_SECRET) as any;

                if (decoded.type !== 'sales-share-link') {
                    return res.status(404).json({ error: 'Invalid sales share link' });
                }

                // Retires the visitor's city/area lookup token. Only after the entry is saved: a rejected submit (for
                // example a GST number that already exists) must leave the form usable for another try.
                const retirePublicToken = async () => {
                    const publicToken = req.cookies?.publicAccessToken;
                    if (!publicToken) return;
                    try {
                        await prisma.publicAccessToken.updateMany({ where: { token: publicToken }, data: { used: true } });
                    } catch (error) {
                        console.error('Failed to retire public access token:', error);
                    }
                    res.clearCookie('publicAccessToken');
                };

                // Find the first HOST user to assign the entry to
                const hostUser = await prisma.user.findFirst({
                    where: { role: 'HOST' },
                    select: { id: true }
                });

                if (!hostUser) {
                    const anyUser = await prisma.user.findFirst({
                        select: { id: true }
                    });

                    if (!anyUser) {
                        return res.status(500).json({ error: 'No users found in system' });
                    }

                    const entry = await serializable(prisma, async tx => {
                        await consumeShareLink(tx, linkId, decoded.exp);
                        return tx.salesEntry.create({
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
                            area,
                            city,
                            pincode,
                            email,
                            whatsappNumber: whatsappNumber || null,
                            createdBy: `${decoded.createdBy || 'Unknown'}(Share Link)`,
                            createdById: anyUser.id
                        }
                    });
                    });
                    emitToAll('sales_entry_created', entry);
                    await retirePublicToken();

                    return res.status(201).json({
                        success: true,
                        entry,
                        message: 'Sales entry submitted successfully'
                    });
                }

                const entry = await serializable(prisma, async tx => {
                    await consumeShareLink(tx, linkId, decoded.exp);
                    return tx.salesEntry.create({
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
                        area,
                        city,
                        pincode,
                        email,
                        whatsappNumber: whatsappNumber || null,
                        createdBy: `${decoded.createdBy || 'Unknown'}(Share Link)`,
                        createdById: hostUser.id
                    }
                });
                });
                emitToAll('sales_entry_created', entry);
                await retirePublicToken();

                res.status(201).json({
                    success: true,
                    entry,
                    message: 'Sales entry submitted successfully'
                });
            } catch (err: any) {
                if (err.name === 'TokenExpiredError') {
                    return res.status(404).json({ error: 'Share link has expired' });
                }
                if (isConsumptionConflict(err)) {
                    return res.status(404).json({ error: 'Share link has already been used' });
                }
                if (err.name === 'JsonWebTokenError') {
                    return res.status(404).json({ error: 'Invalid share link' });
                }
                if (err.code === 'P2002') {
                    return res.status(400).json({ error: 'GST number is already present' });
                }
                console.error('Submit sales share link error:', err);
                res.status(500).json({ error: 'Failed to submit sales entry' });
            }
        },

        /** API-083: GET /share-service/:linkId; original index.ts:3383. */
        getShareServiceLinkId: async (req: Request, res: Response) => {
            const { linkId } = req.params;

            if (!linkId) {
                return res.status(400).json({ error: 'Link ID is required' });
            }

            try {
                if (await isShareLinkConsumed(prisma, linkId)) {
                    return res.status(404).json({ error: 'Share link has already been used' });
                }

                const decoded = jwt.verify(linkId, JWT_SECRET) as any;

                if (decoded.type !== 'service-share-link') {
                    return res.status(404).json({ error: 'Invalid service share link' });
                }

                res.json({
                    success: true,
                    valid: true,
                    createdAt: new Date(decoded.createdAt).toISOString(),
                    expiresAt: new Date(decoded.exp * 1000).toISOString()
                });
            } catch (err: any) {
                if (err.name === 'TokenExpiredError') {
                    return res.status(404).json({ error: 'Share link has expired' });
                }
                if (isConsumptionConflict(err)) {
                    return res.status(404).json({ error: 'Share link has already been used' });
                }
                if (err.name === 'JsonWebTokenError') {
                    return res.status(404).json({ error: 'Invalid share link' });
                }
                res.status(500).json({ error: 'Failed to validate share link' });
            }
        },

        /** API-084: POST /share/:linkId/submit; original index.ts:3418. */
        postShareLinkIdSubmit: async (req: Request, res: Response) => {
            const { linkId } = req.params;
            const { customerName, phone, email, address, problem, category } = req.body as {
                customerName: string;
                phone: string;
                email?: string;
                address: string;
                problem: string;
                category: string;
            };

            if (!linkId) {
                return res.status(400).json({ error: 'Link ID is required' });
            }

            if (!customerName || !phone || !address || !problem || !category) {
                return res.status(400).json({ error: 'Customer name, phone, address, problem, and category are required' });
            }

            try {
                // Check if token was already used
                if (await isShareLinkConsumed(prisma, linkId)) {
                    return res.status(404).json({ error: 'Share link has already been used' });
                }

                // Verify JWT token
                const decoded = jwt.verify(linkId, JWT_SECRET) as any;

                if (decoded.type !== 'share-link') {
                    return res.status(404).json({ error: 'Invalid share link' });
                }

                // Create customer if doesn't exist
                // A28: consume the link and create the record in one transaction (exactly one concurrent submission wins).
                const call = await serializable(prisma, async tx => {
                    await consumeShareLink(tx, linkId, decoded.exp);
                    return createCallInTransaction(tx, {
                    customerName,
                    phone,
                    email: email || null,
                    address: address,
                    problem,
                    category,
                    status: 'PENDING',
                    createdBy: `${decoded.createdBy || 'Unknown'}(Share Link)`,
                });
                });
                emitToAll('call_created', call);

                res.status(201).json({
                    success: true,
                    call,
                    message: 'Call submitted successfully'
                });
            } catch (err: any) {
                if (err.name === 'TokenExpiredError') {
                    return res.status(404).json({ error: 'Share link has expired' });
                }
                if (isConsumptionConflict(err)) {
                    return res.status(404).json({ error: 'Share link has already been used' });
                }
                if (err.name === 'JsonWebTokenError') {
                    return res.status(404).json({ error: 'Invalid share link' });
                }
                console.error('Submit share link call error:', err);
                res.status(500).json({ error: 'Failed to submit call' });
            }
        },

        /** API-085: POST /share/:linkId/submit-service; original index.ts:3482. */
        postShareLinkIdSubmitService: async (req: Request, res: Response) => {
            const { linkId } = req.params;
            const { customerName, phone, email, address, category, serviceDescription } = req.body as {
                customerName: string;
                phone: string;
                email?: string;
                address: string;
                category: string;
                serviceDescription?: string;
            };

            if (!linkId) {
                return res.status(400).json({ error: 'Link ID is required' });
            }

            if (!customerName || !phone || !address || !category) {
                return res.status(400).json({ error: 'Customer name, phone, address, and category are required' });
            }

            try {
                // Check if token was already used
                if (await isShareLinkConsumed(prisma, linkId)) {
                    return res.status(404).json({ error: 'Share link has already been used' });
                }

                // Verify JWT token
                const decoded = jwt.verify(linkId, JWT_SECRET) as any;

                if (decoded.type !== 'share-link') {
                    return res.status(404).json({ error: 'Invalid share link' });
                }

                // Create customer if doesn't exist
                // A28: consume the link and create the record in one transaction (exactly one concurrent submission wins).
                const service = await serializable(prisma, async tx => {
                    await consumeShareLink(tx, linkId, decoded.exp);
                    return createServiceInTransaction(tx, {
                    customerName,
                    phone,
                    email: email || null,
                    address: address,
                    category,
                    serviceDescription: serviceDescription || null,
                    createdBy: `${decoded.createdBy || 'Unknown'}(Share Link)`
                });
                });
                emitToAll('service_created', service);

                res.status(201).json({
                    success: true,
                    service,
                    message: 'Service submitted successfully'
                });
            } catch (err: any) {
                if (err.name === 'TokenExpiredError') {
                    return res.status(404).json({ error: 'Share link has expired' });
                }
                if (isConsumptionConflict(err)) {
                    return res.status(404).json({ error: 'Share link has already been used' });
                }
                if (err.name === 'JsonWebTokenError') {
                    return res.status(404).json({ error: 'Invalid share link' });
                }
                console.error('Submit share link service error:', err);
                res.status(500).json({ error: 'Failed to submit service' });
            }
        },

        /** API-086: POST /share-service/:linkId/submit; original index.ts:3544. */
        postShareServiceLinkIdSubmit: async (req: Request, res: Response) => {
            const { linkId } = req.params;
            const { customerName, phone, email, address, category, serviceDescription } = req.body as {
                customerName: string;
                phone: string;
                email?: string;
                address: string;
                category: string;
                serviceDescription?: string;
            };

            if (!linkId) {
                return res.status(400).json({ error: 'Link ID is required' });
            }

            if (!customerName || !phone || !address || !category) {
                return res.status(400).json({ error: 'Customer name, phone, address, and category are required' });
            }

            try {
                if (await isShareLinkConsumed(prisma, linkId)) {
                    return res.status(404).json({ error: 'Share link has already been used' });
                }

                const decoded = jwt.verify(linkId, JWT_SECRET) as any;

                if (decoded.type !== 'service-share-link') {
                    return res.status(404).json({ error: 'Invalid service share link' });
                }

                // A28: consume the link and create the record in one transaction (exactly one concurrent submission wins).
                const service = await serializable(prisma, async tx => {
                    await consumeShareLink(tx, linkId, decoded.exp);
                    return createServiceInTransaction(tx, {
                    customerName,
                    phone,
                    email: email || null,
                    address: address,
                    category,
                    serviceDescription: serviceDescription || null,
                    createdBy: `${decoded.createdBy || 'Unknown'}(Share Link)`
                });
                });
                emitToAll('service_created', service);

                res.status(201).json({
                    success: true,
                    service,
                    message: 'Service submitted successfully'
                });
            } catch (err: any) {
                if (err.name === 'TokenExpiredError') {
                    return res.status(404).json({ error: 'Share link has expired' });
                }
                if (isConsumptionConflict(err)) {
                    return res.status(404).json({ error: 'Share link has already been used' });
                }
                if (err.name === 'JsonWebTokenError') {
                    return res.status(404).json({ error: 'Invalid share link' });
                }
                console.error('Submit service share link error:', err);
                res.status(500).json({ error: 'Failed to submit service' });
            }
        },
    };
}
