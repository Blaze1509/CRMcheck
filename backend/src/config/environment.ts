import dotenv from 'dotenv';

/** Called only by the executable bootstrap; importing the app never reads .env. */
export function loadEnvironment() {
    dotenv.config();
    if (!process.env.DATABASE_URL) {
        throw new Error('DATABASE_URL environment variable is required');
    }
    if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
        throw new Error('JWT_SECRET must contain at least 32 characters in production');
    }
    const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';
    const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;
    return { databaseUrl: process.env.DATABASE_URL!, jwtSecret: JWT_SECRET, port: PORT };
}
