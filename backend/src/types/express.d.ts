import type { AccountProfile } from '../services/auth/sessions.js';
declare global {
    namespace Express {
        interface Request {
            accountProfile?: AccountProfile;
            user?: {
                id: number;
                username: string;
                role: string;
                brandName?: string;
            };
        }
    }
}
