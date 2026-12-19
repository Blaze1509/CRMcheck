import type { AccountProfile } from '../services/auth/sessions.js';
declare global {
    namespace Express {
        interface Request {
            customPermissionGranted?: boolean;
            accountProfile?: AccountProfile;
            user?: {
                id: number;
                username: string;
                role: string;
                workspaceId?: number;
                brandName?: string;
            };
        }
    }
}
