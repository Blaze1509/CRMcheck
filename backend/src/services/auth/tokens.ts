import jwt from 'jsonwebtoken';

export function createTokenService(JWT_SECRET: string) {
    function generateOTP(): string {
        return Math.floor(100000 + Math.random() * 900000).toString();
    }
    function signToken(payload: object) {
        return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
    }
    return { generateOTP, signToken };
}
