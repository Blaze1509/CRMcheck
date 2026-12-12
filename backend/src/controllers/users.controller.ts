import bcrypt from 'bcryptjs';
import type { Request, Response } from "express";
import { HttpError } from '../errors/HttpError.js';
import { createUsersService } from '../services/users.service.js';
import type { ControllerDependencies } from '../types/dependencies.js';



/** HTTP adapters extracted without changing the audited validation, response or workflow order. */
export function createUsersController(dependencies: Pick<ControllerDependencies, 'prisma' | 'emitToAll' | 'revokeSockets'>) {
    const { prisma, emitToAll, revokeSockets } = dependencies;
    const workflows = createUsersService(prisma);
    return {
        /** API-015: GET /users; original index.ts:1147. */
        getUsers: async (_req: Request, res: Response) => {
            try {
                const users = await prisma.user.findMany({
                    select: { id: true, username: true, email: true, phone: true, role: true, brandName: true, createdAt: true }
                });
                res.json(users);
            } catch (err: any) {
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-016: POST /users; original index.ts:1159. */
        postUsers: async (req: Request, res: Response) => {
            const { username, password, email, phone, role, secretPassword } = req.body as { username: string; password: string; email: string; phone: string; role: string; secretPassword?: string };

            if (!username || !password || !email || !phone || !role) {
                return res.status(400).json({ error: "username, password, email, phone, and role are required" });
            }

            if (!['HOST', 'ADMIN', 'ENGINEER', 'SALES_EXECUTIVE', 'ACCOUNTANT', 'COMPANY_PAYROLL', 'TALLY_CALLER', 'SALES_ADMIN', 'COMPANY_BASED_ACCESS'].includes(role)) {
                return res.status(400).json({ error: "Invalid role" });
            }

            const { brandName } = req.body as { brandName?: string };
            if (role === 'COMPANY_BASED_ACCESS') {
                if (!brandName || !brandName.trim()) {
                    return res.status(400).json({ error: 'brandName is required for COMPANY_BASED_ACCESS role' });
                }
                const brand = await prisma.brand.findFirst({ where: { name: brandName.trim(), isActive: true } });
                if (!brand) return res.status(400).json({ error: 'Invalid or inactive brand name' });
            }

            try {
                const hashed = await bcrypt.hash(password, 10);
                const hashedSecretPassword = await bcrypt.hash(secretPassword || 'DEFAULTSECRET', 10);

                const user = await prisma.user.create({
                    data: { username, password: hashed, email, phone, role, secretPassword: hashedSecretPassword, brandName: role === 'COMPANY_BASED_ACCESS' ? brandName!.trim() : null }
                });

                const userResponse = {
                    id: user.id,
                    username: user.username,
                    email: user.email,
                    phone: user.phone,
                    role: user.role,
                    brandName: user.brandName || null,
                    createdAt: user.createdAt
                };

                emitToAll('user_created', userResponse);    //(eventname , Response)
                res.status(201).json(userResponse);
            } catch (err: any) {
                if (err.code === 'P2002') {
                    return res.status(400).json({ error: 'Username, email, or phone already exists' });
                }
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-017: PUT /users/:id; original index.ts:1207. */
        putUsersId: async (req: Request, res: Response) => {
            const userId = parseInt(req.params.id || '');
            const { username, password, email, phone, role, secretPassword } = req.body as {
                username?: string;
                password?: string;
                email?: string;
                phone?: string;
                role?: string;
                secretPassword?: string;
            };

            try {
                const currentUser = await prisma.user.findUnique({ where: { id: userId } });
                if (!currentUser) {
                    return res.status(404).json({ error: 'User not found' });
                }

                const updateData: any = {};

                if (username && username !== currentUser.username) {
                    updateData.username = username;
                }

                if (email && email !== currentUser.email) {
                    updateData.email = email;
                }

                if (phone && phone !== currentUser.phone) {
                    updateData.phone = phone;
                }

                if (password) {
                    updateData.password = await bcrypt.hash(password, 10);
                }

                const { brandName: updateBrandName } = req.body as { brandName?: string };
                if (role && ['HOST', 'ADMIN', 'ENGINEER', 'SALES_EXECUTIVE', 'ACCOUNTANT', 'COMPANY_PAYROLL', 'TALLY_CALLER', 'SALES_ADMIN', 'COMPANY_BASED_ACCESS'].includes(role)) {
                    updateData.role = role;

                    if (role === 'HOST' && currentUser.role !== 'HOST') {
                        updateData.secretPassword = await bcrypt.hash(secretPassword || 'DEFAULTSECRET', 10);
                    } else if (role !== 'HOST' && currentUser.role === 'HOST') {
                        updateData.secretPassword = await bcrypt.hash('DEFAULTSECRET', 10);
                    }

                    if (role === 'COMPANY_BASED_ACCESS') {
                        const bn = updateBrandName?.trim();
                        if (!bn) return res.status(400).json({ error: 'brandName is required for COMPANY_BASED_ACCESS role' });
                        const brand = await prisma.brand.findFirst({ where: { name: bn, isActive: true } });
                        if (!brand) return res.status(400).json({ error: 'Invalid or inactive brand name' });
                        updateData.brandName = bn;
                    } else {
                        updateData.brandName = null;
                    }
                } else if (updateBrandName !== undefined && currentUser.role === 'COMPANY_BASED_ACCESS') {
                    const bn = updateBrandName.trim();
                    if (!bn) return res.status(400).json({ error: 'brandName is required for COMPANY_BASED_ACCESS role' });
                    const brand = await prisma.brand.findFirst({ where: { name: bn, isActive: true } });
                    if (!brand) return res.status(400).json({ error: 'Invalid or inactive brand name' });
                    updateData.brandName = bn;
                }

                const user = await prisma.user.update({
                    where: { id: userId },
                    data: updateData,
                    select: { id: true, username: true, email: true, phone: true, role: true, brandName: true, createdAt: true }
                });

                // Force logout the updated user via WebSocket
                revokeSockets(userId);

                emitToAll('user_updated', user);
                res.json(user);
            } catch (err: any) {
                if (err.code === 'P2002') {
                    return res.status(400).json({ error: 'Username, email, or phone already exists' });
                }
                res.status(500).json({ error: String(err) });
            }
        },

        /** API-018: DELETE /users/:id; original index.ts:1288. */
        deleteUsersId: async (req: Request, res: Response) => {
            const userId = Number(req.params.id);
            if (!Number.isSafeInteger(userId) || userId < 1) return res.status(400).json({ error: 'Invalid user ID' });
            try {
                const { currentUser, calls } = await workflows.deleteUser(userId);
                revokeSockets(userId);
                for (const call of calls) emitToAll('call_updated', {
                    ...call, assignedTo: null, status: 'PENDING', assignedAt: null, assignedBy: null, engineerRemark: null
                });
                emitToAll('user_deleted_broadcast', { id: userId, username: currentUser.username });
                res.json({ success: true });
            } catch (error: any) {
                if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
                if (error.code === 'P2003') return res.status(409).json({ error: 'This user has historical records and cannot be deleted' });
                console.error('User deletion failed:', error);
                res.status(500).json({ error: 'Failed to delete user' });
            }
        },
    };
}
