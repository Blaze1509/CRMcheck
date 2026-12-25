import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import type { Request, Response } from "express";
import { HttpError } from '../errors/HttpError.js';
import { createUsersService } from '../services/users.service.js';
import type { ControllerDependencies } from '../types/dependencies.js';

const MIN_PASSWORD_LENGTH = 8;
const PASSWORD_TOO_SHORT = `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
const SECRET_TOO_SHORT = `Secret password must be at least ${MIN_PASSWORD_LENGTH} characters`;
const isTooShort = (password: unknown) => typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH;
/** For accounts created without a secret password: a value nobody knows, instead of one shared default. */
const unusableSecret = () => crypto.randomBytes(32).toString('hex');



/** HTTP adapters extracted without changing the audited validation, response or workflow order. */
export function createUsersController(dependencies: Pick<ControllerDependencies, 'prisma' | 'emitToAll' | 'revokeSockets'>) {
    const { prisma, emitToAll, revokeSockets } = dependencies;
    const workflows = createUsersService(prisma);
    async function isAvailableRole(role: string, workspaceId: number) {
        const builtIn = ['HOST', 'ADMIN', 'ENGINEER', 'SALES_EXECUTIVE', 'ACCOUNTANT', 'COMPANY_PAYROLL', 'TALLY_CALLER', 'SALES_ADMIN', 'COMPANY_BASED_ACCESS'];
        if (builtIn.includes(role)) return true;
        const [match] = await prisma.$queryRaw<object[]>`SELECT id FROM "WorkspaceRole" WHERE "workspaceId" = ${workspaceId} AND id = ${role}`;
        return Boolean(match);
    }
    return {
        /** API-015: GET /users; original index.ts:1147. */
        getUsers: async (req: Request, res: Response) => {
            try {
                const users = await prisma.user.findMany({
                    where: { workspaceId: req.user!.workspaceId ?? 1 },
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

            if (isTooShort(password)) return res.status(400).json({ error: PASSWORD_TOO_SHORT });
            if (secretPassword && isTooShort(secretPassword)) return res.status(400).json({ error: SECRET_TOO_SHORT });
            if (role === 'HOST' && !secretPassword) return res.status(400).json({ error: 'Secret password is required for HOST role' });

            if (!(await isAvailableRole(role, req.user!.workspaceId ?? 1))) {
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
                const hashedSecretPassword = await bcrypt.hash(secretPassword || unusableSecret(), 10);

                const user = await prisma.user.create({
                    data: { workspaceId: req.user!.workspaceId ?? 1, username, password: hashed, email, phone, role, secretPassword: hashedSecretPassword, brandName: role === 'COMPANY_BASED_ACCESS' ? brandName!.trim() : null }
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

                emitToAll('user_created', { ...userResponse, workspaceId: req.user!.workspaceId ?? 1 });    //(eventname , Response)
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
                const currentUser = await prisma.user.findUnique({ where: { id: userId, workspaceId: req.user!.workspaceId ?? 1 } });
                if (!currentUser) {
                    return res.status(404).json({ error: 'User not found' });
                }

                if (role && !(await isAvailableRole(role, req.user!.workspaceId ?? 1))) {
                    return res.status(400).json({ error: 'Invalid role' });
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

                if (secretPassword && isTooShort(secretPassword)) return res.status(400).json({ error: SECRET_TOO_SHORT });
                if (password) {
                    if (isTooShort(password)) return res.status(400).json({ error: PASSWORD_TOO_SHORT });
                    updateData.password = await bcrypt.hash(password, 10);
                }

                const { brandName: updateBrandName } = req.body as { brandName?: string };
                if (role) {
                    updateData.role = role;

                    if (role === 'HOST' && currentUser.role !== 'HOST') {
                        if (!secretPassword) return res.status(400).json({ error: 'Secret password is required when promoting to HOST role' });
                        updateData.secretPassword = await bcrypt.hash(secretPassword, 10);
                    } else if (role !== 'HOST' && currentUser.role === 'HOST') {
                        updateData.secretPassword = await bcrypt.hash(unusableSecret(), 10);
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

                // Custom roles may be allowed to delete, which asks for a secret password. Only a HOST can give them one;
                // a HOST's own is changed by email code instead (POST /auth/reset-password).
                if (secretPassword && (role || currentUser.role).startsWith('custom:')) {
                    updateData.secretPassword = await bcrypt.hash(secretPassword, 10);
                }

                const user = await prisma.user.update({
                    where: { id: userId, workspaceId: req.user!.workspaceId ?? 1 },
                    data: updateData,
                    select: { id: true, username: true, email: true, phone: true, role: true, brandName: true, createdAt: true }
                });

                // Force logout the updated user via WebSocket
                revokeSockets(userId);

                emitToAll('user_updated', { ...user, workspaceId: req.user!.workspaceId ?? 1 });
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
                const { currentUser, calls } = await workflows.deleteUser(userId, req.user!.workspaceId ?? 1);
                revokeSockets(userId);
                for (const call of calls) emitToAll('call_updated', {
                    ...call, assignedTo: null, status: 'PENDING', assignedAt: null, assignedBy: null, engineerRemark: null
                });
                emitToAll('user_deleted_broadcast', { id: userId, username: currentUser.username, workspaceId: req.user!.workspaceId ?? 1 });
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
