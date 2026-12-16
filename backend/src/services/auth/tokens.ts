import crypto from 'crypto';
import jwt from 'jsonwebtoken';

export function createTokenService(JWT_SECRET: string) {
    function generateOTP(): string {
        // Cryptographically secure, uniform 6-digit code (Math.random is predictable).
        return crypto.randomInt(100000, 1000000).toString();
    }
    function signToken(payload: object) {
        return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
    }
    return { generateOTP, signToken };
}
