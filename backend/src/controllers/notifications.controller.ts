import type { Request, Response } from "express";
import type { ControllerDependencies } from '../types/dependencies.js';



/** HTTP adapters extracted without changing the audited validation, response or workflow order. */
export function createNotificationsController(dependencies: Pick<ControllerDependencies, 'prisma'>) {
    const { prisma } = dependencies;
    return {
        /** API-040: GET /notifications; original index.ts:2037. */
        getNotifications: async (req: Request, res: Response) => {
            if (!req.user?.username) {
                return res.status(401).json({ error: 'User not authenticated' });
            }

            try {
                const notifications = await prisma.notification.findMany({
                    where: { userId: req.user.username },
                    orderBy: { createdAt: 'desc' },
                    take: 50
                });
                res.json(notifications);
            } catch (err: any) {
                console.error('Failed to fetch notifications:', err);
                res.status(500).json({ error: 'Failed to fetch notifications' });
            }
        },

        /** API-041: GET /notifications/unread-count; original index.ts:2055. */
        getNotificationsUnreadCount: async (req: Request, res: Response) => {
            if (!req.user?.username) {
                return res.status(401).json({ error: 'User not authenticated' });
            }

            try {
                const count = await prisma.notification.count({
                    where: {
                        userId: req.user.username,
                        isRead: false
                    }
                });
                res.json({ count });
            } catch (err: any) {
                console.error('Failed to fetch unread count:', err);
                res.status(500).json({ error: 'Failed to fetch unread count' });
            }
        },

        /** API-042: PUT /notifications/:id/read; original index.ts:2074. */
        putNotificationsIdRead: async (req: Request, res: Response) => {
            const notificationId = parseInt(req.params.id || '');

            if (!req.user?.username) {
                return res.status(401).json({ error: 'User not authenticated' });
            }

            if (isNaN(notificationId)) {
                return res.status(400).json({ error: 'Invalid notification ID' });
            }

            try {
                await prisma.notification.update({
                    where: {
                        id: notificationId,
                        userId: req.user.username
                    },
                    data: { isRead: true }
                });
                res.json({ success: true });
            } catch (err: any) {
                console.error('Failed to mark notification as read:', err);
                res.status(500).json({ error: 'Failed to mark notification as read' });
            }
        },

        /** API-043: DELETE /notifications/:id; original index.ts:2100. */
        deleteNotificationsId: async (req: Request, res: Response) => {
            const notificationId = parseInt(req.params.id || '');

            if (!req.user?.username) {
                return res.status(401).json({ error: 'User not authenticated' });
            }

            if (isNaN(notificationId)) {
                return res.status(400).json({ error: 'Invalid notification ID' });
            }

            try {
                await prisma.notification.delete({
                    where: {
                        id: notificationId,
                        userId: req.user.username
                    }
                });
                res.json({ success: true });
            } catch (err: any) {
                console.error('Failed to delete notification:', err);
                res.status(500).json({ error: 'Failed to delete notification' });
            }
        },

        /** API-044: POST /notifications/bulk-delete; original index.ts:2126. */
        postNotificationsBulkDelete: async (req: Request, res: Response) => {
            const { notificationIds } = req.body as { notificationIds: number[] };

            if (!req.user?.username) {
                return res.status(401).json({ error: 'User not authenticated' });
            }

            if (!notificationIds || !Array.isArray(notificationIds) || notificationIds.length === 0) {
                return res.status(400).json({ error: 'Invalid or empty notification IDs array' });
            }

            if (notificationIds.length > 100) {
                return res.status(400).json({ error: 'Cannot delete more than 100 notifications at once' });
            }

            try {
                const result = await prisma.notification.deleteMany({
                    where: {
                        id: { in: notificationIds },
                        userId: req.user.username
                    }
                });
                res.json({ success: true, deletedCount: result.count });
            } catch (err: any) {
                console.error('Bulk delete error:', err);
                res.status(500).json({ error: 'Failed to delete notifications' });
            }
        },
    };
}
