import { databaseConnectionUrl, isTransientDatabaseConnectionError } from './utils/databaseConnection.js';
import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { createServer } from "http";
import { Server } from "socket.io";
import { PrismaClient, Prisma } from "@prisma/client";
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import type { Request, Response, NextFunction } from "express";
import { checkRateLimit, recordFailedAttempt, resetRateLimit } from "./utils/progressiveLimiter.js";

import { authenticateSession, credentialStamp, type AccountProfile } from './utils/sessionAuth.js';
import { verifyHostCredential, assertHostCredentialUnchanged } from './utils/accountVerification.js';
import { keepAliveInterval as parseKeepAliveInterval } from './utils/keepAlive.js';
import { canReceiveEvent, canCancelOrder, orderScope } from './utils/authorization.js';
import { serializable } from './utils/transaction.js';
import { HttpError } from './utils/httpError.js';
import { createCallWithCustomer, createServiceWithCustomer } from './services/interactions.js';
import { InputError, parseDateRange } from './utils/queryFilters.js';
import { engineerAnalyticsQuery, salesEntriesQuery } from './services/reportQueries.js';
import { customerHistory } from './services/customerHistory.js';

dotenv.config();


// Extend Express Request type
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

interface AuthenticatedRequest extends Request {
    user?: {
        id: number;
        username: string;
        role: string;
        brandName?: string;
    };
}

// Validate required environment variables
if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is required');
}


// Enhanced Prisma configuration for Neon free tier
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: databaseConnectionUrl(process.env.DATABASE_URL!)
    }
  },
  log: ['error', 'warn'],
  errorFormat: 'pretty'
});

// Connection retry wrapper
async function withRetry<T>(operation: () => Promise<T>, maxRetries = 3): Promise<T> {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await operation();
    } catch (error: any) {
      if (i === maxRetries - 1) throw error;
      
      // Check if it's a connection error
      if (['P1001', 'P1017', 'P1002'].includes(error.code) || error.message.includes('timeout') || error.message.includes('connection') || error.message.includes('closed')) {
        console.log(`Database connection attempt ${i + 1} failed, retrying in ${2000 * (i + 1)}ms...`);
        await new Promise(resolve => setTimeout(resolve, 2000 * (i + 1))); // Exponential backoff
        continue;
      }
      throw error;
    }
  }
  throw new Error('Max retries exceeded');
}

// Keep database alive system
let keepAliveInterval: NodeJS.Timeout;

async function startKeepAlive() {
  const interval = parseKeepAliveInterval(process.env.KEEP_ALIVE_INTERVAL);
  if (interval === 0) {
    console.log('Database keep-alive is disabled');
    return;
  }
  let pending = false;
  keepAliveInterval = setInterval(async () => {
    if (pending) return;
    pending = true;
    try {
      await withRetry(() => prisma.$queryRaw`SELECT 1`);
      console.log('Database keep-alive ping successful');
    } catch (error) {
      console.error('Keep-alive ping failed:', error);
    } finally { pending = false; }
  }, interval);
  keepAliveInterval.unref();
  
  console.log(`Database keep-alive started (${interval/1000}s interval)`);
}
const app = express();
const httpServer = createServer(app);

const allowedOrigins = [
    process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:5175',
    'http://localhost:5176',
    'http://localhost:5177',
    'http://localhost:5178',
    'http://localhost:5179',
    'http://localhost:5180',
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:3002',
    'http://localhost:4000',
    'http://localhost:4001',
    'http://localhost:8000',
    'http://localhost:8080',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:5174',
    'http://127.0.0.1:5175',
    'http://127.0.0.1:5176',
    'http://127.0.0.1:5177',
    'http://127.0.0.1:5178',
    'http://127.0.0.1:5179',
    'http://127.0.0.1:5180',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:3001',
    'http://127.0.0.1:3002',
    'http://127.0.0.1:4000',
    'http://127.0.0.1:4001',
    'http://127.0.0.1:8000',
    'http://127.0.0.1:8080'
];

const io = new Server(httpServer, {
    cors: {
        origin: [
            'http://localhost:5173',
            'http://localhost:5174',
            'http://localhost:5175',
            'http://localhost:5176',
            'http://localhost:5177',
            'http://localhost:5178',
            'http://localhost:5179',
            'http://localhost:5180',
            'http://localhost:3000',
            'http://localhost:3001',
            'http://localhost:3002',
            'http://localhost:4000',
            'http://localhost:4001',
            'http://localhost:8000',
            'http://localhost:8080',
            'http://127.0.0.1:5173',
            'http://127.0.0.1:5174',
            'http://127.0.0.1:5175',
            'http://127.0.0.1:5176',
            'http://127.0.0.1:5177',
            'http://127.0.0.1:5178',
            'http://127.0.0.1:5179',
            'http://127.0.0.1:5180',
            'http://127.0.0.1:3000',
            'http://127.0.0.1:3001',
            'http://127.0.0.1:3002',
            'http://127.0.0.1:4000',
            'http://127.0.0.1:4001',
            'http://127.0.0.1:8000',
            'http://127.0.0.1:8080'
        ],
        methods: ["GET", "POST"],
        credentials: true,
        maxAge: 600
    }
});

app.use(express.json());
app.use(cookieParser());
// Business and recovery responses must not be stored by shared caches or browser disk caches.
app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'private, no-store');
    next();
});

app.use(cors({
    origin: (origin, callback) => {
        // Allow requests with no origin (mobile apps, Postman, etc.)
        if (!origin) return callback(null, true);
        
        // Check if origin is in allowed list
        if (allowedOrigins.includes(origin)) return callback(null, true);
        
        // Allow localhost and 127.0.0.1 with any port in development
        if (process.env.NODE_ENV !== 'production') {
            const localhostPattern = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
            if (localhostPattern.test(origin)) {
                return callback(null, true);
            }
        }
        
        console.warn('CORS blocked origin: [REDACTED]');
        return callback(new Error('Not allowed by CORS'));
    },
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
    optionsSuccessStatus: 200,
    maxAge: 600
}));

if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
    throw new Error('JWT_SECRET must contain at least 32 characters in production');
}
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';

// In-memory OTP cache
const otpCache = new Map();

// In-memory used share tokens cache (for one-time use)
const usedShareTokens = new Set();

// Helper function to clean expired OTPs
function cleanExpiredOTPs() {
  const now = Date.now();
  for (const [key, data] of otpCache.entries()) {
    if (data.expiresAt < now) {
      otpCache.delete(key);
    }
  }
}

// Helper function to clean expired used tokens
function cleanExpiredUsedTokens() {
  // Clear all used tokens older than 24 hours (they would be expired anyway)
  // Since we can't track individual token expiry in Set, we clear all periodically
  if (usedShareTokens.size > 1000) {
    usedShareTokens.clear();
  }
}

// Clean expired OTPs every minute
setInterval(cleanExpiredOTPs, 60 * 1000);

// Clean expired used tokens every hour
setInterval(cleanExpiredUsedTokens, 60 * 60 * 1000);

// Email configuration
const emailTransporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  },
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 10000
});

// Helper function to generate OTP
function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Helper function to send OTP email
async function sendOTPEmail(email: string, otp: string): Promise<boolean> {
  try {
    const mailOptions = {
      from: process.env.EMAIL_USER || 'your-email@gmail.com',
      to: email,
      subject: 'CallFlow - Password Reset OTP',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #2563eb;">CallFlow Secret Password Reset</h2>
          <p>You have requested to reset your secret password for accessing User Management. Please use the following OTP to proceed:</p>
          <div style="background-color: #f3f4f6; padding: 20px; text-align: center; margin: 20px 0;">
            <h1 style="color: #1f2937; font-size: 32px; margin: 0; letter-spacing: 5px;">${otp}</h1>
          </div>
          <p>This OTP will expire in 10 minutes.</p>
          <p>If you didn't request this secret password reset, please ignore this email.</p>
          <hr style="margin: 30px 0;">
          <p style="color: #6b7280; font-size: 12px;">CallFlow Call Management System</p>
        </div>
      `
    };
    
    await emailTransporter.sendMail(mailOptions);
    return true;
  } catch (error) {
    console.error('Failed to send OTP email:', error);
    return false;
  }
}

// Helper function to send deletion notification email
async function sendDeletionNotificationEmail(
  hostEmails: string[], 
  deletedByName: string, 
  deletedAt: Date, 
  callCount: number
): Promise<void> {
  try {
    const mailOptions = {
      from: process.env.EMAIL_USER || 'your-email@gmail.com',
      to: hostEmails.join(','),
      subject: 'CallFlow - Completed Calls Deleted',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #dc2626;">🗑️ Completed Calls Deletion Notice</h2>
          <p>A HOST user has deleted completed calls from the system.</p>
          <div style="background-color: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <strong>Deleted By:</strong> ${deletedByName}<br>
            <strong>Date:</strong> ${deletedAt.toLocaleDateString()}<br>
            <strong>Time:</strong> ${deletedAt.toLocaleTimeString()}<br>
            <strong>Number of Calls Deleted:</strong> ${callCount}
          </div>
          <p style="color: #6b7280; font-size: 12px;">
            This is an automated notification. The deleted data has been exported to the HOST's device.
          </p>
          <hr style="margin: 30px 0;">
          <p style="color: #6b7280; font-size: 12px;">CallFlow Call Management System</p>
        </div>
      `
    };
    
    await emailTransporter.sendMail(mailOptions);
  } catch (error) {
    console.error('Failed to send deletion notification email:', error);
  }
}

// Helper function to send service deletion notification email
async function sendServiceDeletionNotificationEmail(
  hostEmails: string[], 
  deletedByName: string, 
  deletedAt: Date, 
  serviceCount: number
): Promise<void> {
  try {
    const mailOptions = {
      from: process.env.EMAIL_USER || 'your-email@gmail.com',
      to: hostEmails.join(','),
      subject: 'CallFlow - Delivered Services Deleted',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #dc2626;">🗑️ Delivered Services Deletion Notice</h2>
          <p>A HOST user has deleted delivered services from the system.</p>
          <div style="background-color: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <strong>Deleted By:</strong> ${deletedByName}<br>
            <strong>Date:</strong> ${deletedAt.toLocaleDateString()}<br>
            <strong>Time:</strong> ${deletedAt.toLocaleTimeString()}<br>
            <strong>Number of Services Deleted:</strong> ${serviceCount}
          </div>
          <p style="color: #6b7280; font-size: 12px;">
            This is an automated notification. The deleted data has been exported to the HOST's device.
          </p>
          <hr style="margin: 30px 0;">
          <p style="color: #6b7280; font-size: 12px;">CallFlow Call Management System</p>
        </div>
      `
    };
    
    await emailTransporter.sendMail(mailOptions);
  } catch (error) {
    console.error('Failed to send service deletion notification email:', error);
  }
}

const capitalize = (s: string) => s.trim() ? s.trim().charAt(0).toUpperCase() + s.trim().slice(1).toLowerCase() : s.trim();

function signToken(payload: object) {
    return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

// Helper function to clean up old notifications
const cleanupOldNotifications = async () => {
    try {
        const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const result = await prisma.notification.deleteMany({
            where: {
                createdAt: { lt: twentyFourHoursAgo }
            }
        });
        if (result.count > 0) {
            console.log(`Cleaned up ${result.count} old notifications`);
        }
    } catch (error) {
        console.error('Failed to cleanup old notifications:', error);
    }
};

// Run cleanup every hour
setInterval(() => {
    cleanupOldNotifications();
    cleanExpiredOTPs();
    cleanExpiredUsedTokens();
}, 60 * 60 * 1000);

// WebSocket connection handling

// Emit only to authenticated clients authorized for this event and record.
const emitToAll = (event: string, data: any) => {
    for (const socket of io.sockets.sockets.values()) {
        if (socket.data.user && canReceiveEvent(socket.data.user, event, data)) {
            socket.emit(event, data);
        } else if (socket.data.user?.role === 'ENGINEER' && event.startsWith('call_') && data.id) {
            socket.emit('call_removed', { id: data.id });
        } else if (event.startsWith('order_') && data.id && ['COMPANY_BASED_ACCESS', 'SALES_EXECUTIVE', 'COMPANY_PAYROLL'].includes(socket.data.user?.role)) {
            socket.emit('order_removed', { id: data.id });
        }
    }
};
function revokeSockets(userId: number) {
    io.to(`user:${userId}`).emit('force_logout', { message: 'Your account has changed. Please log in again.' });
    io.in(`user:${userId}`).disconnectSockets(true);
}
async function authMiddleware(req: Request, res: Response, next: NextFunction) {
    const auth = req.headers.authorization;
    if (!auth?.startsWith('Bearer ') || auth.split(' ').length !== 2) {
        return res.status(401).json({ error: 'Missing or invalid Authorization header' });
    }
    try {
        const user = await authenticateSession(prisma, auth.slice(7), JWT_SECRET, profile => { req.accountProfile = profile; });
        if (!user) return res.status(401).json({ error: 'Invalid token' });
        req.user = user;
        next();
    } catch (error) {
        console.error('Session validation failed:', error);
        res.setHeader('Retry-After', '3');
        res.status(503).json({ error: 'Authentication is temporarily unavailable', code: 'AUTH_SERVICE_UNAVAILABLE', retryable: true });
    }
}

// Role-based authorization middleware
function requireRole(roles: string[]) {
    return (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) return res.status(401).json({ error: 'Unauthenticated' });
            if (!roles.includes(req.user.role)) {
                return res.status(403).json({ error: 'Insufficient permissions' });
            }
            next();
        } catch (err: any) {
            console.error('Authorization error:', err);
            res.status(500).json({ error: 'Authorization failed' });
        }
    };
}

const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;

// Initialize database connection with retry logic
async function initializeDatabase() {
    try {
        await withRetry(() => prisma.$connect());
        console.log('Database connected successfully');
        
        // Check if tables exist by trying to count users
        const userCount = await withRetry(() => prisma.user.count());
        console.log(`Database initialized. User count: ${userCount}`);
        
        // Initial cleanup of old notifications
        await cleanupOldNotifications();
        
        // Start keep-alive system
        await startKeepAlive();
    } catch (error) {
        console.error('Database initialization failed:', error);
        throw error;
    }
}

app.get('/live', (_req: Request, res: Response) => res.json({ status: 'ok' }));

// Database readiness check
app.get("/health", async (_req: Request, res: Response) => {
    try {
        const start = Date.now();
        await withRetry(() => prisma.$queryRaw`SELECT 1`);
        const latency = Date.now() - start;
        
        res.json({ 
            status: "ok", 
            message: "Server and database are running",
            latency: `${latency}ms`,
            timestamp: new Date().toISOString()
        });
    } catch (err: any) {
        console.error('Health check failed:', err);
        res.status(500).json({ 
            status: "error", 
            error: 'Database connection failed', 
            details: err.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Auth rate limit status check (for page refresh/initial load on current device)
app.get('/auth/rate-limit-status', async (req: Request, res: Response) => {
    const action = (req.query.action as string) || 'login';
    const identifier = (req.query.identifier as string) || 'device';

    try {
        const check = await checkRateLimit(prisma, action, identifier, req);
        res.json(check);
    } catch (err) {
        res.json({ isLocked: false, remainingAttempts: 5 });
    }
});

// Auth endpoints
app.post('/auth/login', async (req: Request, res: Response) => {
    const { username, password } = req.body as { username: string; password: string };
    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
    }

    // Check progressive rate limit (username + device)
    const limitCheck = await checkRateLimit(prisma, 'login', username, req);
    if (limitCheck.isLocked) {
        return res.status(429).json({
            error: limitCheck.message,
            isLocked: true,
            retryAfterSeconds: limitCheck.retryAfterSeconds,
            lockedUntil: limitCheck.lockedUntil
        });
    }

    try {
        const user = await withRetry(() => prisma.user.findUnique({ where: { username } }));
        if (!user) {
            const failResult = await recordFailedAttempt(prisma, 'login', username, req);
            const status = failResult.isLocked ? 429 : 401;
            return res.status(status).json({
                error: failResult.message,
                remainingAttempts: failResult.remainingAttempts,
                isLocked: failResult.isLocked,
                retryAfterSeconds: failResult.retryAfterSeconds,
                lockedUntil: failResult.lockedUntil
            });
        }

        let ok = false;
        try {
            ok = /^\$2[aby]\$\d{2}\$/.test(user.password) && await bcrypt.compare(password, user.password);
        } catch (e) {
            console.error('Password comparison error:', e);
            ok = false;
        }

        if (!ok) {
            const failResult = await recordFailedAttempt(prisma, 'login', username, req);
            const status = failResult.isLocked ? 429 : 401;
            return res.status(status).json({
                error: failResult.message,
                remainingAttempts: failResult.remainingAttempts,
                isLocked: failResult.isLocked,
                retryAfterSeconds: failResult.retryAfterSeconds,
                lockedUntil: failResult.lockedUntil
            });
        }

        // On successful credentials, reset attempts back to fresh state
        await resetRateLimit(prisma, 'login', username, req);

        const tokenPayload: any = { id: user.id, username: user.username, role: user.role, credentialStamp: credentialStamp(user.password, JWT_SECRET) };
        if (user.role === 'COMPANY_BASED_ACCESS' && user.brandName) {
            tokenPayload.brandName = user.brandName;
        }
        const token = signToken(tokenPayload);

        res.json({ 
            token, 
            user: { 
                id: user.id, 
                username: user.username, 
                email: user.email,
                phone: user.phone,
                role: user.role,
                brandName: user.brandName || null,
                createdAt: user.createdAt 
            } 
        });
    } catch (err: any) {
        console.error('Login error:', err);
        if (isTransientDatabaseConnectionError(err)) {
            res.setHeader('Retry-After', '3');
            return res.status(503).json({ error: 'Database connection is temporarily unavailable. Please try again.', retryable: true });
        }
        res.status(500).json({ error: 'Login failed' });
    }
});

app.get('/auth/me', authMiddleware, (req: Request, res: Response) => {
    // authMiddleware has already validated the live account and fetched this public profile.
    if (!req.accountProfile) return res.status(404).json({ error: 'User not found' });
    res.json(req.accountProfile);
});

app.post("/auth/verify-secret", authMiddleware, async (req: Request, res: Response) => {
    const { secretPassword } = req.body as { secretPassword: string };
    const user = req.user;
    
    if (!secretPassword) {
        return res.status(400).json({ error: 'Secret password is required' });
    }
    
    if (!user?.id) {
        return res.status(401).json({ error: 'User not authenticated' });
    }

    const identifier = user.username || `user_${user.id}`;
    const limitCheck = await checkRateLimit(prisma, 'verify-secret', identifier, req);
    if (limitCheck.isLocked) {
        return res.status(429).json({
            error: limitCheck.message,
            isLocked: true,
            retryAfterSeconds: limitCheck.retryAfterSeconds,
            lockedUntil: limitCheck.lockedUntil
        });
    }
    
    try {
        const dbUser = await prisma.user.findUnique({ 
            where: { id: user.id },
            select: { secretPassword: true, role: true }
        });
        
        if (!dbUser) {
            return res.status(404).json({ error: 'User not found' });
        }
        
        const isValidSecret = await bcrypt.compare(secretPassword, dbUser.secretPassword);
        if (!isValidSecret && dbUser.secretPassword !== secretPassword) {
            const failResult = await recordFailedAttempt(prisma, 'verify-secret', identifier, req);
            const status = failResult.isLocked ? 429 : 401;
            return res.status(status).json({
                error: failResult.message,
                remainingAttempts: failResult.remainingAttempts,
                isLocked: failResult.isLocked,
                retryAfterSeconds: failResult.retryAfterSeconds,
                lockedUntil: failResult.lockedUntil
            });
        }

        // On successful secret verification, reset attempts back to fresh state
        await resetRateLimit(prisma, 'verify-secret', identifier, req);
        
        res.json({ success: true, hasAccess: dbUser.role === 'HOST' });
    } catch (err: any) {
        console.error('Verify secret error:', err);
        res.status(500).json({ error: 'Failed to verify secret password' });
    }
});

// Special Admin Authentication
app.post('/auth/special-admin-login', async (req: Request, res: Response) => {
    const { username, password } = req.body as { username: string; password: string };
    
    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
    }

    const limitCheck = await checkRateLimit(prisma, 'special-admin-login', username, req);
    if (limitCheck.isLocked) {
        return res.status(429).json({
            error: limitCheck.message,
            isLocked: true,
            retryAfterSeconds: limitCheck.retryAfterSeconds,
            lockedUntil: limitCheck.lockedUntil
        });
    }
    
    const adminUsername = process.env.SPECIAL_ADMIN_USERNAME;
    const adminPassword = process.env.SPECIAL_ADMIN_PASSWORD;
    if (!adminUsername || !adminPassword || adminPassword === 'REMOVED') {
        return res.status(503).json({ error: 'Special administrator access is not configured' });
    }
    
    if (username === adminUsername && password === adminPassword) {
        await resetRateLimit(prisma, 'special-admin-login', username, req);

        const token = signToken({ 
            id: -1, 
            username: adminUsername, 
            role: 'SPECIAL_ADMIN',
            credentialStamp: credentialStamp(adminPassword, JWT_SECRET)
        });
        
        res.json({ 
            success: true,
            token,
            user: { 
                id: -1, 
                username: adminUsername, 
                role: 'SPECIAL_ADMIN' 
            } 
        });
    } else {
        const failResult = await recordFailedAttempt(prisma, 'special-admin-login', username, req);
        const status = failResult.isLocked ? 429 : 401;
        res.status(status).json({
            error: failResult.message,
            remainingAttempts: failResult.remainingAttempts,
            isLocked: failResult.isLocked,
            retryAfterSeconds: failResult.retryAfterSeconds,
            lockedUntil: failResult.lockedUntil
        });
    }
});

app.post('/auth/special-admin-verify-secret', async (req: Request, res: Response) => {
    const { secret } = req.body as { secret: string };
    
    if (!secret) {
        return res.status(400).json({ error: 'Secret is required' });
    }

    const identifier = 'special_admin_secret';
    const limitCheck = await checkRateLimit(prisma, 'special-admin-secret', identifier, req);
    if (limitCheck.isLocked) {
        return res.status(429).json({
            error: limitCheck.message,
            isLocked: true,
            retryAfterSeconds: limitCheck.retryAfterSeconds,
            lockedUntil: limitCheck.lockedUntil
        });
    }
    
    const adminSecret = process.env.SPECIAL_ADMIN_SECRET || 'REMOVED';
    
    if (secret === adminSecret) {
        await resetRateLimit(prisma, 'special-admin-secret', identifier, req);
        res.json({ success: true });
    } else {
        const failResult = await recordFailedAttempt(prisma, 'special-admin-secret', identifier, req);
        const status = failResult.isLocked ? 429 : 401;
        res.status(status).json({
            error: failResult.message,
            remainingAttempts: failResult.remainingAttempts,
            isLocked: failResult.isLocked,
            retryAfterSeconds: failResult.retryAfterSeconds,
            lockedUntil: failResult.lockedUntil
        });
    }
});

app.post('/auth/special-admin-request-otp', async (req: Request, res: Response) => {
    const { email, secret } = req.body as { email: string; secret: string };
    
    if (!email || !secret) {
        return res.status(400).json({ error: 'Email and secret are required' });
    }
    
    const adminSecret = process.env.SPECIAL_ADMIN_SECRET || 'REMOVED';
    const adminEmail = process.env.SPECIAL_ADMIN_EMAIL || 'REMOVED';
    
    if (secret !== adminSecret) {
        return res.status(401).json({ error: 'Invalid secret' });
    }
    
    if (email !== adminEmail) {
        return res.status(400).json({ error: 'Email does not match admin email' });
    }
    
    try {
        const otp = generateOTP();
        const token = crypto.randomBytes(32).toString('hex');
        const expiresAt = Date.now() + 2 * 60 * 1000; // 2 minutes
        
        otpCache.set(token, {
            email,
            otp,
            expiresAt,
            used: false,
            type: 'special_admin'
        });
        
        const mailOptions = {
            from: process.env.EMAIL_USER || 'your-email@gmail.com',
            to: email,
            subject: 'CallFlow - Special Admin Recovery OTP',
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                    <h2 style="color: #2563eb;">CallFlow Special Admin Recovery</h2>
                    <p>You have requested to recover your special admin credentials. Please use the following OTP to proceed:</p>
                    <div style="background-color: #f3f4f6; padding: 20px; text-align: center; margin: 20px 0;">
                        <h1 style="color: #1f2937; font-size: 32px; margin: 0; letter-spacing: 5px;">${otp}</h1>
                    </div>
                    <p>This OTP will expire in 2 minutes.</p>
                    <p>If you didn't request this, please ignore this email.</p>
                    <hr style="margin: 30px 0;">
                    <p style="color: #6b7280; font-size: 12px;">CallFlow Call Management System</p>
                </div>
            `
        };
        
        await emailTransporter.sendMail(mailOptions);
        
        res.json({ success: true, token, message: 'OTP sent to your email' });
    } catch (error) {
        console.error('Failed to send OTP:', error);
        res.status(500).json({ error: 'Failed to send OTP' });
    }
});

app.post('/auth/special-admin-verify-otp', async (req: Request, res: Response) => {
    const { email, otp, token } = req.body as { email: string; otp: string; token: string };
    
    if (!email || !otp || !token) {
        return res.status(400).json({ error: 'Email, OTP, and token are required' });
    }

    const identifier = email;
    const limitCheck = await checkRateLimit(prisma, 'special-admin-otp', identifier, req);
    if (limitCheck.isLocked) {
        return res.status(429).json({
            error: limitCheck.message,
            isLocked: true,
            retryAfterSeconds: limitCheck.retryAfterSeconds,
            lockedUntil: limitCheck.lockedUntil
        });
    }
    
    const otpData = otpCache.get(token);
    
    if (!otpData || otpData.type !== 'special_admin') {
        return res.status(400).json({ error: 'Invalid or expired OTP token' });
    }
    
    if (otpData.expiresAt < Date.now()) {
        otpCache.delete(token);
        return res.status(400).json({ error: 'OTP has expired' });
    }
    
    if (otpData.used) {
        return res.status(400).json({ error: 'OTP already used' });
    }
    
    if (otpData.email !== email || otpData.otp !== otp) {
        const failResult = await recordFailedAttempt(prisma, 'special-admin-otp', identifier, req);
        const status = failResult.isLocked ? 429 : 400;
        return res.status(status).json({
            error: failResult.message || 'Invalid OTP',
            remainingAttempts: failResult.remainingAttempts,
            isLocked: failResult.isLocked,
            retryAfterSeconds: failResult.retryAfterSeconds,
            lockedUntil: failResult.lockedUntil
        });
    }
    
    await resetRateLimit(prisma, 'special-admin-otp', identifier, req);
    otpData.verified = true;
    otpCache.set(token, otpData);
    
    res.json({ success: true, message: 'OTP verified successfully' });
});

app.post('/auth/special-admin-update-credentials', async (req: Request, res: Response) => {
    const { email, otp, token, newUsername, newPassword } = req.body as { 
        email: string; 
        otp: string; 
        token: string; 
        newUsername?: string;
        newPassword?: string;
    };
    
    if (!email || !otp || !token) {
        return res.status(400).json({ error: 'Email, OTP, and token are required' });
    }
    
    if (!newUsername && !newPassword) {
        return res.status(400).json({ error: 'At least one of username or password must be provided' });
    }
    
    const otpData = otpCache.get(token);
    
    if (!otpData || otpData.type !== 'special_admin') {
        return res.status(400).json({ error: 'Invalid or expired OTP token' });
    }
    
    if (otpData.expiresAt < Date.now()) {
        otpCache.delete(token);
        return res.status(400).json({ error: 'OTP has expired' });
    }
    
    if (otpData.used) {
        return res.status(400).json({ error: 'OTP already used' });
    }
    
    if (!otpData.verified) {
        return res.status(400).json({ error: 'OTP not verified' });
    }
    
    if (otpData.email !== email || otpData.otp !== otp) {
        return res.status(400).json({ error: 'Invalid OTP' });
    }
    
    // In a real scenario, you would update the .env file or database
    // For now, we'll just mark as successful
    otpCache.delete(token);
    
    res.json({ 
        success: true, 
        message: 'Credentials updated successfully. Please contact system administrator to update environment variables.',
        newUsername: newUsername || process.env.SPECIAL_ADMIN_USERNAME,
        newPassword: newPassword ? '********' : undefined
    });
});

// Forgot Password endpoints
app.post('/auth/forgot-password', authMiddleware, async (req: Request, res: Response) => {
    const { email } = req.body as { email: string };
    const user = req.user;
    
    if (!email) {
        return res.status(400).json({ error: 'Email is required' });
    }
    
    if (!user?.id) {
        return res.status(401).json({ error: 'User not authenticated' });
    }
    
    try {
        // Check if user exists and email matches logged-in user
        const dbUser = await prisma.user.findUnique({ 
            where: { id: user.id },
            select: { email: true, role: true, username: true }
        });
        
        if (!dbUser) {
            return res.status(404).json({ error: 'User not found' });
        }
        
        console.log('User email in DB:', dbUser.email);
        console.log('Email entered:', email);
        console.log('User role:', dbUser.role);
        
        if (dbUser.email !== email) {
            return res.status(400).json({ error: `Email does not match your account. Your registered email is: ${dbUser.email}` });
        }
        
        if (dbUser.role !== 'HOST') {
            return res.status(403).json({ error: 'Only HOST users can reset secret password' });
        }
        
        // Generate OTP and token
        const otp = generateOTP();
        const token = crypto.randomBytes(32).toString('hex');
        const expiresAt = Date.now() + 2 * 60 * 1000; // 2 minutes
        
        // Store in memory cache
        otpCache.set(token, {
            email,
            otp,
            expiresAt,
            used: false
        });
        
        console.log('Generated OTP:', otp);
        
        // Try to send OTP email with timeout handling
        try {
            const emailSent = await Promise.race([
                sendOTPEmail(email, otp),
                new Promise<boolean>((_, reject) => 
                    setTimeout(() => reject(new Error('Email timeout')), 20000)
                )
            ]);
            
            if (!emailSent) {
                throw new Error('Email sending failed');
            }
            
            res.json({ success: true, token, message: 'OTP sent to your email address' });
        } catch (emailError) {
            console.error('Email sending failed:', emailError);
            // Don't fail the request, return success with fallback message
            res.json({ 
                success: true, 
                token, 
                message: `OTP generated: ${otp}. Email delivery failed, please use this OTP directly.`,
                fallback: true,
                otp: otp // Temporary fallback - remove in production
            });
        }
    } catch (err: any) {
        console.error('Forgot password error:', err);
        res.status(500).json({ error: 'Failed to process forgot password request' });
    }
});

app.post('/auth/verify-otp', authMiddleware, async (req: Request, res: Response) => {
    const { email, otp, token } = req.body as { email: string; otp: string; token: string };
    const user = req.user;
    
    console.log('OTP Verification - Received:', { email, otp, token: token?.substring(0, 10) + '...' });
    
    if (!email || !otp || !token) {
        return res.status(400).json({ error: 'Email, OTP, and token are required' });
    }
    
    if (!user) {
        return res.status(401).json({ error: 'User not authenticated' });
    }
    
    try {
        // Verify user email matches
        const dbUser = await prisma.user.findUnique({ 
            where: { id: user.id },
            select: { email: true }
        });
        
        console.log('User DB email:', dbUser?.email, 'Provided email:', email);
        
        if (!dbUser || dbUser.email !== email) {
            return res.status(400).json({ error: 'Invalid email' });
        }
        
        // Check cache for OTP
        const otpData = otpCache.get(token);
        
        console.log('OTP Data found:', !!otpData);
        if (otpData) {
            console.log('Stored OTP:', otpData.otp, 'Provided OTP:', otp);
            console.log('Expires at:', new Date(otpData.expiresAt), 'Current time:', new Date());
        }
        
        if (!otpData) {
            return res.status(400).json({ error: 'Invalid or expired OTP token' });
        }
        
        if (otpData.expiresAt < Date.now()) {
            otpCache.delete(token);
            return res.status(400).json({ error: 'OTP has expired' });
        }
        
        if (otpData.used) {
            return res.status(400).json({ error: 'OTP already used' });
        }
        
        if (otpData.email !== email || otpData.otp !== otp) {
            return res.status(400).json({ error: 'Invalid OTP code' });
        }
        
        // Mark OTP as verified (not used yet) after successful verification
        otpData.verified = true;
        otpCache.set(token, otpData);
        
        res.json({ success: true, message: 'OTP verified successfully' });
    } catch (err: any) {
        console.error('OTP verification error:', err);
        res.status(500).json({ error: 'Failed to verify OTP' });
    }
});

app.post('/auth/reset-password', authMiddleware, async (req: Request, res: Response) => {
    const { email, otp, token, newPassword } = req.body as { 
        email: string; 
        otp: string; 
        token: string; 
        newPassword: string; 
    };
    const user = req.user;
    
    if (!email || !otp || !token || !newPassword) {
        return res.status(400).json({ error: 'All fields are required' });
    }
    
    if (newPassword.length < 6) {
        return res.status(400).json({ error: 'Secret password must be at least 6 characters long' });
    }
    
    if (!user) {
        return res.status(401).json({ error: 'User not authenticated' });
    }
    
    try {
        // Verify user email matches
        const dbUser = await prisma.user.findUnique({ 
            where: { id: user.id },
            select: { email: true, role: true }
        });
        
        if (!dbUser || dbUser.email !== email) {
            return res.status(400).json({ error: 'Invalid email' });
        }
        
        if (dbUser.role !== 'HOST') {
            return res.status(403).json({ error: 'Only HOST users can reset secret password' });
        }
        
        // Verify OTP from cache
        const otpData = otpCache.get(token);
        
        if (!otpData) {
            return res.status(400).json({ error: 'Invalid or expired OTP token' });
        }
        
        if (otpData.expiresAt < Date.now()) {
            otpCache.delete(token);
            return res.status(400).json({ error: 'OTP has expired' });
        }
        
        if (otpData.used) {
            return res.status(400).json({ error: 'OTP already used' });
        }
        
        if (!otpData.verified) {
            return res.status(400).json({ error: 'OTP not verified. Please verify OTP first.' });
        }
        
        if (otpData.email !== email || otpData.otp !== otp) {
            return res.status(400).json({ error: 'Invalid OTP' });
        }
        
        // Update user secret password
        await prisma.user.update({
            where: { id: user.id },
            data: { secretPassword: await bcrypt.hash(newPassword, 10) }
        });
        
        // Mark OTP as used and delete from cache
        otpCache.delete(token);
        
        res.json({ success: true, message: 'Secret password reset successfully' });
    } catch (err: any) {
        res.status(500).json({ error: 'Failed to reset secret password' });
    }
});

// User endpoints - display purpose anywhere 
app.get("/users", authMiddleware, requireRole(['HOST', 'ADMIN', 'SPECIAL_ADMIN', 'SALES_ADMIN', 'ACCOUNTANT']), async (_req: Request, res: Response) => {
    try {
        const users = await prisma.user.findMany({ 
            select: { id: true, username: true, email: true, phone: true, role: true, brandName: true, createdAt: true } 
        });
        res.json(users);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

// to create user
app.post("/users", authMiddleware, requireRole(['HOST', 'SPECIAL_ADMIN']), async (req: Request, res: Response) => {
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
});

app.put("/users/:id", authMiddleware, requireRole(['HOST', 'SPECIAL_ADMIN']), async (req: Request, res: Response) => {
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
});

app.delete("/users/:id", authMiddleware, requireRole(['HOST', 'SPECIAL_ADMIN']), async (req: Request, res: Response) => {
    const userId = Number(req.params.id);
    if (!Number.isSafeInteger(userId) || userId < 1) return res.status(400).json({ error: 'Invalid user ID' });
    try {
        const { currentUser, calls } = await serializable(prisma, async tx => {
            const currentUser = await tx.user.findUnique({ where: { id: userId }, select: { id: true, username: true } });
            if (!currentUser) throw new HttpError(404, 'User not found');
            const calls = await tx.call.findMany({ where: { assignedTo: currentUser.username, status: { not: 'COMPLETED' } } });
            await tx.call.updateMany({ where: { assignedTo: currentUser.username, status: { not: 'COMPLETED' } }, data: {
                assignedTo: null, status: 'PENDING', assignedAt: null, assignedBy: null, engineerRemark: null
            } });
            const [callAudit, serviceAudit] = await Promise.all([
                tx.deletionHistory.count({ where: { deletedBy: userId } }),
                tx.serviceDeletionHistory.count({ where: { deletedBy: userId } })
            ]);
            if (callAudit || serviceAudit) throw new HttpError(409, 'This user has audit history and cannot be deleted');
            await tx.user.delete({ where: { id: userId } });
            return { currentUser, calls };
        });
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
});

// Call endpoints
app.get('/calls', authMiddleware, async (req: Request, res: Response) => {
    try {
        const userRole = req.user?.role;
        const username = req.user?.username;
        
        let whereClause = {};
        if (userRole === 'ENGINEER') {
            whereClause = {
                OR: [
                    { createdBy: username },
                    { assignedTo: username }
                ]
            };
        }
        
        const findArgs: any = {};
        if (Object.keys(whereClause).length > 0) findArgs.where = whereClause;
        const calls = await prisma.call.findMany(findArgs);
        res.json(calls);
    } catch (err: any) {
        res.status(500).json({ error: 'Failed to fetch calls', details: String(err) });
    }
});

// create call 
app.post('/calls', authMiddleware, async (req: Request, res: Response) => {
    const { customerName, phone, email, address, problem, category, assignedTo, engineerRemark, createdBy } = req.body as {
        customerName: string;
        phone: string;
        email?: string;
        address: string;
        problem: string;
        category: string;
        assignedTo?: string;
        engineerRemark?: string;
        createdBy?: string;
    };

    if (!customerName || !phone || !address || !problem || !category) {
        return res.status(400).json({ error: 'Customer name, phone, address, problem, and category are required' });
    }

    try {
        const call = await createCallWithCustomer(prisma, {
            customerName,
            phone,
            email: email || null,
            address: address,
            problem,
            category,
            status: assignedTo ? 'ASSIGNED' : 'PENDING',
            assignedTo: assignedTo || null,
            assignedAt: assignedTo ? new Date() : null,
            assignedBy: assignedTo ? (req.user?.username || 'system') : null,
            engineerRemark: engineerRemark || null,
            createdBy: req.user?.username || createdBy || 'system',
        });
        
        emitToAll('call_created', call);
        res.status(201).json(call);
    } catch (err: any) {
        res.status(500).json({ error: 'Failed to create call' });
    }
});


app.put('/calls/:id', authMiddleware, requireRole(['HOST', 'ADMIN']), async (req: Request, res: Response) => {
    const callId = parseInt(req.params.id || '');
    if (isNaN(callId)) {
        return res.status(400).json({ error: 'Invalid call ID' });
    }

    try {
        const existingCall = await prisma.call.findUnique({ where: { id: callId } });
        if (!existingCall) {
            return res.status(404).json({ error: 'Call not found' });
        }
        if (existingCall.status === 'COMPLETED') {
            return res.status(400).json({ error: 'Cannot edit completed calls' });
        }

        const { problem, category, status, assignedTo, customerName, phone, email, address } = req.body as {
            problem: string;
            category: string;
            status?: string;
            assignedTo?: string;
            customerName: string;
            phone: string;
            email?: string;
            address?: string;
        };

        const updateData: any = {
            customerName,
            phone,
            email: email || null,
            address: address || null,
            problem,
            category,
            status: assignedTo !== undefined && assignedTo ? 'ASSIGNED' : (assignedTo === null || assignedTo === '' ? 'PENDING' : status),
        };
        
        if (assignedTo !== undefined) {
            updateData.assignedTo = assignedTo || null;
        }

        const call = await prisma.call.update({
            where: { id: callId },
            data: updateData
        });
        
        emitToAll('call_updated', call);
        res.json(call);
    } catch (error: any) {
        res.status(500).json({ error: 'Failed to update call' });
    }
});

app.post('/calls/:id/assign', authMiddleware, requireRole(['HOST', 'ADMIN']), async (req: Request, res: Response) => {
    const callId = parseInt(req.params.id || '');
    const { assignee, engineerRemark } = req.body as { assignee: string; engineerRemark?: string };
    
    if (!assignee) {
        return res.status(400).json({ error: 'Assignee is required' });
    }
    
    try {
        const existingCall = await prisma.call.findUnique({ where: { id: callId } });
        
        if (!existingCall) {
            return res.status(404).json({ error: 'Call not found' });
        }
        
        if (existingCall.status === 'COMPLETED') {
            return res.status(400).json({ error: 'Cannot assign a completed call' });
        }

        const updateData = {
            assignedTo: assignee,
            assignedAt: new Date(),
            assignedBy: req.user?.username || 'system',
            status: existingCall.status === 'VISITED' ? 'VISITED' : 'ASSIGNED',
            engineerRemark: engineerRemark || null
        };

        const call = await prisma.call.update({
            where: { id: callId },
            data: updateData,
            include: { customer: true }
        });
        
        emitToAll('call_assigned', call);
        res.json(call);
    } catch (err: any) {
        res.status(500).json({ error: 'Failed to assign call' });
    }
});

app.post('/calls/:id/complete', authMiddleware, async (req: Request, res: Response) => {
    const callId = parseInt(req.params.id || '');
    const { remark, engineerRemark, dcRequired, dcRemark } = req.body as { 
        remark?: string; 
        engineerRemark?: string;
        dcRequired?: boolean;
        dcRemark?: string;
    };
    const user = req.user;
    
    try {
        const call = await prisma.call.findUnique({ where: { id: callId } });
        if (!call) {
            return res.status(404).json({ error: 'Call not found' });
        }
        
        const canComplete = call.assignedTo === user?.username || ['HOST', 'ADMIN'].includes(user?.role || '');
        if (!canComplete) {
            return res.status(403).json({ error: 'Cannot complete this call' });
        }
        
        const updateData: any = {
            status: 'COMPLETED',
            completedBy: user?.username || 'system',
            completedAt: new Date(),
            remark: remark || null,
            engineerRemark: engineerRemark !== undefined ? engineerRemark : call.engineerRemark,
            dcRequired: dcRequired === true,
            dcRemark: dcRequired === true ? (dcRemark || null) : null,
            dcStatus: dcRequired === true ? 'PENDING' : null
        };
        
        const updatedCall = await prisma.call.update({
            where: { id: callId },
            data: updateData,
            include: { customer: true }
        });
        
        emitToAll('call_completed', updatedCall);
        res.json(updatedCall);
    } catch (err: any) {
        res.status(500).json({ error: 'Failed to complete call' });
    }
});

app.post('/calls/:id/visited', authMiddleware, async (req: Request, res: Response) => {
    const callId = parseInt(req.params.id || '');
    const { visitedRemark } = req.body as { visitedRemark: string };
    const user = req.user;
    
    if (!visitedRemark || !visitedRemark.trim()) {
        return res.status(400).json({ error: 'Visited remark is required' });
    }
    
    try {
        const call = await prisma.call.findUnique({ where: { id: callId } });
        if (!call) {
            return res.status(404).json({ error: 'Call not found' });
        }
        
        // Check permissions: assigned engineer OR HOST/ADMIN
        const canMarkVisited = call.assignedTo === user?.username || ['HOST', 'ADMIN'].includes(user?.role || '');
        if (!canMarkVisited) {
            return res.status(403).json({ error: 'Cannot mark this call as visited' });
        }
        
        // Format new visit entry with timestamp and username
        const timestamp = new Date().toLocaleString('en-GB', {
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        });
        const newVisitEntry = `${user?.username} (${timestamp}): ${visitedRemark.trim()}`;
        
        // Append to existing visited remarks or create new
        const updatedVisitedRemark = call.visitedRemark 
            ? `${call.visitedRemark}\n${newVisitEntry}`
            : newVisitEntry;
        
        const updatedCall = await prisma.call.update({
            where: { id: callId },
            data: {
                status: 'VISITED',
                visitedRemark: updatedVisitedRemark,
                visitedBy: user?.username || 'system',
                visitedAt: new Date()
            },
            include: { customer: true }
        });
        
        emitToAll('call_visited', updatedCall);
        res.json(updatedCall);
    } catch (err: any) {
        res.status(500).json({ error: 'Failed to mark call as visited' });
    }
});

// DC endpoints
app.get('/calls/dc', authMiddleware, requireRole(['HOST', 'ADMIN']), async (req: Request, res: Response) => {
    const { status } = req.query as { status?: string };
    
    try {
        const whereClause: any = { dcRequired: true };
        
        if (status === 'pending') {
            whereClause.dcStatus = 'PENDING';
        } else if (status === 'completed') {
            whereClause.dcStatus = 'COMPLETED';
        }
        
        const dcCalls = await prisma.call.findMany({
            where: whereClause,
            orderBy: { completedAt: 'desc' }
        });
        
        res.json(dcCalls);
    } catch (err: any) {
        res.status(500).json({ error: 'Failed to fetch DC calls' });
    }
});

app.post('/calls/:id/complete-dc', authMiddleware, requireRole(['HOST', 'ADMIN']), async (req: Request, res: Response) => {
    const callId = parseInt(req.params.id || '');
    const user = req.user;
    
    try {
        const call = await prisma.call.findUnique({ where: { id: callId } });
        if (!call) {
            return res.status(404).json({ error: 'Call not found' });
        }
        
        if (!call.dcRequired) {
            return res.status(400).json({ error: 'This call does not require DC' });
        }
        
        if (call.dcStatus === 'COMPLETED') {
            return res.status(400).json({ error: 'DC already completed' });
        }
        
        const updatedCall = await prisma.call.update({
            where: { id: callId },
            data: {
                dcStatus: 'COMPLETED',
                dcCompletedBy: user?.username || 'system',
                dcCompletedAt: new Date()
            }
        });
        
        emitToAll('dc_completed', updatedCall);
        res.json(updatedCall);
    } catch (err: any) {
        res.status(500).json({ error: 'Failed to complete DC' });
    }
});

// Check for duplicate calls
app.post('/calls/check-duplicate', authMiddleware, async (req: Request, res: Response) => {
    const { phone, category } = req.body as { phone: string; category: string };
    
    if (!phone || !category) {
        return res.status(400).json({ error: 'Phone and category are required' });
    }
    
    try {
        const existingCall = await prisma.call.findFirst({
            where: {
                phone,
                category,
                status: { in: ['PENDING', 'ASSIGNED', 'VISITED'] }
            },
            select: {
                id: true,
                customerName: true,
                phone: true,
                category: true,
                problem: true,
                status: true,
                assignedTo: true,
                createdAt: true,
                createdBy: true,
                callCount: true
            }
        });
        
        res.json({ duplicate: !!existingCall, existingCall });
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

// Update existing call (increment call count)
app.put('/calls/:id/increment', authMiddleware, async (req: Request, res: Response) => {
    const callId = Number(req.params.id);
    if (!Number.isSafeInteger(callId) || callId < 1) return res.status(400).json({ error: 'Invalid call ID' });
    const user = req.user;
    
    try {
        const updatedCall = await prisma.call.update({
            where: { id: callId },
            data: {
                callCount: { increment: 1 },
                lastCalledAt: new Date()
            }
        });
        
        const call = updatedCall;
        emitToAll('call_updated', updatedCall);
        
        // Create notifications only if the call is assigned or has a creator
        try {
            const notificationUsers = new Set();
            
            // Notify original creator if different from current user
            if (call.createdBy && call.createdBy !== user?.username) {
                notificationUsers.add(call.createdBy);
            }
            
            // Notify assigned engineer if different from current user and call is assigned
            if (call.assignedTo && call.assignedTo !== user?.username) {
                notificationUsers.add(call.assignedTo);
            }
            
            // Notify all HOSTs and ADMINs
            const admins = await prisma.user.findMany({
                where: { role: { in: ['HOST', 'ADMIN'] } },
                select: { username: true }
            });
            
            admins.forEach(admin => {
                if (admin.username !== user?.username) {
                    notificationUsers.add(admin.username);
                }
            });
            
            // Create notifications for unique users
            if (notificationUsers.size > 0) {
                const isVisitedCall = !!call.visitedRemark;
                const visitCount = isVisitedCall ? call.visitedRemark?.split('\n').length : 0;
                
                const notificationType = isVisitedCall ? 'VISITED_DUPLICATE_CALL' : 'DUPLICATE_CALL';
                const message = isVisitedCall 
                    ? `${call.customerName} (${call.phone}) - Visited call repeated (${call.category}) - ${visitCount} visits`
                    : `${call.customerName} (${call.phone}) - Repeat call (${call.category})`;
                
                const notifications = Array.from(notificationUsers).map(userId => ({
                    userId: userId as string,
                    message,
                    type: notificationType,
                    callId: call.id
                }));
                
                await prisma.notification.createMany({ data: notifications });
                
                // Emit notification events
                notifications.forEach(notification => {
                    emitToAll('notification_created', notification);
                });
            }
        } catch (notificationError) {
            console.error('Failed to create notifications:', notificationError);
        }
        
        res.json(updatedCall);
    } catch (err: any) {
        if (err.code === 'P2025') return res.status(404).json({ error: 'Call not found' });
        res.status(500).json({ error: String(err) });
    }
});

// Customers endpoints
app.get('/customers/:id/history', authMiddleware, async (req: Request, res: Response) => {
    try {
        res.json(await customerHistory(prisma, req.user!, req.params.id, req.query));
    } catch (error) {
        if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
        console.error('Customer history failed:', error);
        res.status(500).json({ error: 'Failed to fetch customer history' });
    }
});

app.get('/customers', authMiddleware, async (_req: Request, res: Response) => {
    try {
        const customers = await prisma.customer.findMany({ orderBy: { createdAt: 'desc' } });
        res.json(customers);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.get('/customers/phone/:phone', authMiddleware, async (req: Request, res: Response) => {
    const phone = req.params.phone;
    if (!phone) return res.status(400).json({ error: 'phone is required' });
    try {
        const customer = await prisma.customer.findUnique({ where: { phone: phone as string } });
        if (!customer) return res.status(404).json({ error: 'Not found' });
        res.json(customer);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.get('/carry-in-customers/phone/:phone', authMiddleware, async (req: Request, res: Response) => {
    const phone = req.params.phone;
    if (!phone) return res.status(400).json({ error: 'phone is required' });
    try {
        const customer = await prisma.customer.findUnique({ where: { phone: phone as string } });
        if (!customer) return res.status(404).json({ error: 'Not found' });
        res.json(customer);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.get('/customers/analytics', authMiddleware, requireRole(['HOST']), async (_req: Request, res: Response) => {
    try {
        const customers = await prisma.customer.findMany({
            select: {
                id: true,
                name: true,
                phone: true,
                email: true,
                address: true,
                outsideCalls: true,
                carryInServices: true,
                totalInteractions: true,
                lastCallDate: true,
                lastServiceDate: true,
                lastActivityDate: true,
                createdAt: true
            },
            orderBy: { lastActivityDate: 'desc' }
        });
        res.json(customers);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.get('/customers/directory', authMiddleware, async (_req: Request, res: Response) => {
    try {
        const customers = await prisma.customer.findMany({
            select: {
                id: true,
                name: true,
                phone: true,
                email: true,
                address: true,
                outsideCalls: true,
                carryInServices: true,
                totalInteractions: true,
                lastActivityDate: true,
                createdAt: true
            },
            orderBy: { lastActivityDate: 'desc' }
        });
        res.json(customers);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.put('/customers/:id', authMiddleware, requireRole(['HOST', 'ADMIN']), async (req: Request, res: Response) => {
    const customerId = parseInt(req.params.id || '');
    const { name, phone, email, address } = req.body as {
        name?: string;
        phone?: string;
        email?: string;
        address?: string;
    };
    
    if (isNaN(customerId)) {
        return res.status(400).json({ error: 'Invalid customer ID' });
    }
    
    try {
        const updateData: any = {};
        if (name !== undefined) updateData.name = name;
        if (phone !== undefined) updateData.phone = phone;
        if (email !== undefined) updateData.email = email || null;
        if (address !== undefined) updateData.address = address || null;
        
        const customer = await prisma.customer.update({
            where: { id: customerId },
            data: updateData
        });
        
        emitToAll('customer_updated', customer);
        res.json(customer);
    } catch (err: any) {
        if (err.code === 'P2002') {
            return res.status(400).json({ error: 'Phone number already exists' });
        }
        if (err.code === 'P2025') {
            return res.status(404).json({ error: 'Customer not found' });
        }
        res.status(500).json({ error: String(err) });
    }
});

// Analytics endpoints
app.get('/analytics/engineers', authMiddleware, requireRole(['HOST']), async (req: Request, res: Response) => {
    try {
        const days = req.query.days;
        let since: Date | undefined;
        if (days !== undefined && days !== 'all') {
            if (typeof days !== 'string' || !/^\d+$/.test(days) || Number(days) < 1 || Number(days) > 36500) {
                throw new InputError('days must be a positive integer up to 36500, or all');
            }
            since = new Date(Date.now() - Number(days) * 86400000);
        }
        const rows = await prisma.$queryRaw<Array<{ name: string; totalAssigned: number; completed: number; avgResolutionTime: number }>>(engineerAnalyticsQuery(since));
        res.json(rows.map(row => ({ ...row, pending: row.totalAssigned - row.completed,
            completionRate: row.totalAssigned ? Math.round(row.completed / row.totalAssigned * 100) : 0 })));
    } catch (error) {
        if (error instanceof InputError) return res.status(400).json({ error: error.message });
        console.error('Engineer analytics failed:', error);
        res.status(500).json({ error: 'Failed to fetch engineer analytics' });
    }
});

// Deletion History endpoint
app.get('/analytics/deletion-history', authMiddleware, requireRole(['HOST']), async (_req: Request, res: Response) => {
    try {
        const history = await prisma.deletionHistory.findMany({
            orderBy: { deletedAt: 'desc' },
            take: 30
        });
        res.json(history);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

// Service Deletion History endpoint
app.get('/analytics/service-deletion-history', authMiddleware, requireRole(['HOST']), async (_req: Request, res: Response) => {
    try {
        const history = await prisma.serviceDeletionHistory.findMany({
            orderBy: { deletedAt: 'desc' },
            take: 30
        });
        res.json(history);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

// Bulk Delete Calls endpoint
app.post('/calls/bulk-delete', authMiddleware, requireRole(['HOST']), async (req: Request, res: Response) => {
    const { callIds, secretPassword } = req.body as { callIds: number[]; secretPassword: string };
    const user = req.user;
    
    if (!callIds || !Array.isArray(callIds) || callIds.length === 0) {
        return res.status(400).json({ error: 'Call IDs are required' });
    }
    
    if (!secretPassword) {
        return res.status(400).json({ error: 'Secret password is required' });
    }
    
    try {
        // Verify secret password
        const dbUser = await prisma.user.findUnique({ 
            where: { id: user!.id },
            select: { secretPassword: true, username: true, email: true }
        });
        
        if (!dbUser) {
            return res.status(404).json({ error: 'User not found' });
        }
        
        const isValidSecret = await bcrypt.compare(secretPassword, dbUser.secretPassword);
        if (!isValidSecret) {
            return res.status(401).json({ error: 'Invalid secret password' });
        }
        
        // Fetch calls to delete (only COMPLETED and either NO DC or DC COMPLETED)
        const callsToDelete = await prisma.call.findMany({
            where: { 
                id: { in: callIds },
                status: 'COMPLETED',
                OR: [
                    { dcRequired: false },
                    { dcRequired: true, dcStatus: 'COMPLETED' }
                ]
            }
        });
        
        if (callsToDelete.length === 0) {
            return res.status(400).json({ error: 'Some selected calls require DC completion and cannot be deleted' });
        }
        
        // Delete calls and create history record in transaction
        await prisma.$transaction([
            prisma.call.deleteMany({
                where: { id: { in: callsToDelete.map(c => c.id) } }
            }),
            prisma.deletionHistory.create({
                data: {
                    deletedBy: user!.id,
                    deletedByName: user!.username,
                    callCount: callsToDelete.length
                }
            })
        ]);
        
        // Get all other HOSTs
        const otherHosts = await prisma.user.findMany({
            where: { 
                role: 'HOST',
                id: { not: user!.id }
            },
            select: { username: true, email: true }
        });
        
        // Create notifications and send emails to other HOSTs
        if (otherHosts.length > 0) {
            await prisma.notification.createMany({
                data: otherHosts.map(host => ({
                    userId: host.username,
                    message: `${user!.username} deleted ${callsToDelete.length} completed calls`,
                    type: 'BULK_DELETION',
                    isRead: false
                }))
            });
            
            // Send Socket.io notification
            emitToAll('calls_bulk_deleted', {
                deletedBy: user!.username,
                deletedAt: new Date(),
                count: callsToDelete.length,
                deletedIds: callsToDelete.map(c => c.id)
            });
            
            // Send emails
            const hostEmails = otherHosts.map(h => h.email);
            await sendDeletionNotificationEmail(
                hostEmails, 
                user!.username, 
                new Date(), 
                callsToDelete.length
            );
        }
        
        res.json({ 
            success: true, 
            deletedCount: callsToDelete.length,
            callsData: callsToDelete
        });
    } catch (err: any) {
        console.error('Bulk delete error:', err);
        res.status(500).json({ error: 'Failed to delete calls' });
    }
});

// Notifications endpoints
app.get('/notifications', authMiddleware, async (req: Request, res: Response) => {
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
});

app.get('/notifications/unread-count', authMiddleware, async (req: Request, res: Response) => {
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
});

app.put('/notifications/:id/read', authMiddleware, async (req: Request, res: Response) => {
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
});

app.delete('/notifications/:id', authMiddleware, async (req: Request, res: Response) => {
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
});

// Bulk delete notifications (POST)
app.post('/notifications/bulk-delete', authMiddleware, async (req: Request, res: Response) => {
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
});

// Cities endpoints
app.get('/cities', async (_req: Request, res: Response) => {
    try {
        const cities = await prisma.city.findMany({
            where: { isActive: true },
            orderBy: { name: 'asc' }
        });
        res.json(cities);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.get('/cities/protected', authMiddleware, async (_req: Request, res: Response) => {
    try {
        const cities = await prisma.city.findMany({
            where: { isActive: true },
            orderBy: { name: 'asc' }
        });
        res.json(cities);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.post('/cities', authMiddleware, requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']), async (req: Request, res: Response) => {
    const { name } = req.body as { name: string };
    
    if (!name || !name.trim()) {
        return res.status(400).json({ error: 'City name is required' });
    }
    
    try {
        // Check if a city with this name already exists (including inactive ones)
        const existingCity = await prisma.city.findUnique({
            where: { name: name.trim() }
        });
        
        if (existingCity) {
            if (existingCity.isActive) {
                return res.status(400).json({ error: 'City already exists' });
            } else {
                // Reactivate the existing city
                const city = await prisma.city.update({
                    where: { id: existingCity.id },
                    data: { isActive: true }
                });
                emitToAll('city_created', city);
                return res.status(201).json(city);
            }
        }
        
        // Create new city if none exists
        const city = await prisma.city.create({
            data: { name: name.trim() }
        });
        
        emitToAll('city_created', city);
        res.status(201).json(city);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.put('/cities/:id', authMiddleware, requireRole(['HOST']), async (req: Request, res: Response) => {
    const cityId = parseInt(req.params.id || '');
    const { name } = req.body as { name: string };
    
    if (!name || !name.trim()) {
        return res.status(400).json({ error: 'City name is required' });
    }
    
    try {
        const city = await prisma.city.update({
            where: { id: cityId },
            data: { name: name.trim() }
        });
        
        emitToAll('city_updated', city);
        res.json(city);
    } catch (err: any) {
        if (err.code === 'P2002') {
            return res.status(400).json({ error: 'City already exists' });
        }
        res.status(500).json({ error: String(err) });
    }
});

app.delete('/cities/:id', authMiddleware, requireRole(['HOST']), async (req: Request, res: Response) => {
    const cityId = parseInt(req.params.id || '');
    
    try {
        const city = await prisma.city.update({
            where: { id: cityId },
            data: { isActive: false }
        });
        
        // Also deactivate all areas in this city
        await prisma.area.updateMany({
            where: { cityId: cityId },
            data: { isActive: false }
        });
        
        emitToAll('city_deleted', { id: cityId });
        res.json({ success: true, city });
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

// Areas endpoints
app.get('/areas', async (req: Request, res: Response) => {
    const { cityId } = req.query as { cityId?: string };
    
    try {
        const whereClause: any = { isActive: true };
        if (cityId) {
            whereClause.cityId = parseInt(cityId);
        }
        
        const areas = await prisma.area.findMany({
            where: whereClause,
            include: { city: true },
            orderBy: { name: 'asc' }
        });
        res.json(areas);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.get('/areas/protected', authMiddleware, async (req: Request, res: Response) => {
    const { cityId } = req.query as { cityId?: string };
    
    try {
        const whereClause: any = { isActive: true };
        if (cityId) {
            whereClause.cityId = parseInt(cityId);
        }
        
        const areas = await prisma.area.findMany({
            where: whereClause,
            include: { city: true },
            orderBy: { name: 'asc' }
        });
        res.json(areas);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.post('/areas', authMiddleware, requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']), async (req: Request, res: Response) => {
    const { name, cityId } = req.body as { name: string; cityId: number };
    
    if (!name || !name.trim() || !cityId) {
        return res.status(400).json({ error: 'Area name and city are required' });
    }
    
    try {
        // Check if city exists
        const city = await prisma.city.findUnique({ where: { id: cityId } });
        if (!city || !city.isActive) {
            return res.status(400).json({ error: 'Invalid city selected' });
        }
        
        // Check if area already exists in this city
        const existingArea = await prisma.area.findUnique({
            where: { 
                name_cityId: {
                    name: name.trim(),
                    cityId: cityId
                }
            }
        });
        
        if (existingArea) {
            if (existingArea.isActive) {
                return res.status(400).json({ error: 'Area already exists in this city' });
            } else {
                // Reactivate the existing area
                const area = await prisma.area.update({
                    where: { id: existingArea.id },
                    data: { isActive: true },
                    include: { city: true }
                });
                emitToAll('area_created', area);
                return res.status(201).json(area);
            }
        }
        
        // Create new area
        const area = await prisma.area.create({
            data: { 
                name: name.trim(),
                cityId: cityId
            },
            include: { city: true }
        });
        
        emitToAll('area_created', area);
        res.status(201).json(area);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.put('/areas/:id', authMiddleware, requireRole(['HOST']), async (req: Request, res: Response) => {
    const areaId = parseInt(req.params.id || '');
    const { name, cityId } = req.body as { name: string; cityId: number };
    
    if (!name || !name.trim() || !cityId) {
        return res.status(400).json({ error: 'Area name and city are required' });
    }
    
    try {
        const area = await prisma.area.update({
            where: { id: areaId },
            data: { 
                name: name.trim(),
                cityId: cityId
            },
            include: { city: true }
        });
        
        emitToAll('area_updated', area);
        res.json(area);
    } catch (err: any) {
        if (err.code === 'P2002') {
            return res.status(400).json({ error: 'Area already exists in this city' });
        }
        res.status(500).json({ error: String(err) });
    }
});

app.delete('/areas/:id', authMiddleware, requireRole(['HOST']), async (req: Request, res: Response) => {
    const areaId = parseInt(req.params.id || '');
    
    try {
        const area = await prisma.area.update({
            where: { id: areaId },
            data: { isActive: false }
        });
        
        emitToAll('area_deleted', { id: areaId });
        res.json({ success: true, area });
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

// Categories endpoints
app.get('/categories', async (_req: Request, res: Response) => {
    try {
        const categories = await prisma.category.findMany({
            where: { isActive: true },
            orderBy: { name: 'asc' }
        });
        res.json(categories);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.get('/categories/protected', authMiddleware, async (_req: Request, res: Response) => {
    try {
        const categories = await prisma.category.findMany({
            where: { isActive: true },
            orderBy: { name: 'asc' }
        });
        res.json(categories);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.post('/categories', authMiddleware, requireRole(['HOST']), async (req: Request, res: Response) => {
    const { name } = req.body as { name: string };
    
    if (!name || !name.trim()) {
        return res.status(400).json({ error: 'Category name is required' });
    }
    
    try {
        // Check if a category with this name already exists (including inactive ones)
        const existingCategory = await prisma.category.findUnique({
            where: { name: name.trim() }
        });
        
        if (existingCategory) {
            if (existingCategory.isActive) {
                return res.status(400).json({ error: 'Category already exists' });
            } else {
                // Reactivate the existing category
                const category = await prisma.category.update({
                    where: { id: existingCategory.id },
                    data: { isActive: true }
                });
                emitToAll('category_created', category);
                return res.status(201).json(category);
            }
        }
        
        // Create new category if none exists
        const category = await prisma.category.create({
            data: { name: name.trim() }
        });
        
        emitToAll('category_created', category);
        res.status(201).json(category);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.put('/categories/:id', authMiddleware, requireRole(['HOST']), async (req: Request, res: Response) => {
    const categoryId = parseInt(req.params.id || '');
    const { name } = req.body as { name: string };
    
    if (!name || !name.trim()) {
        return res.status(400).json({ error: 'Category name is required' });
    }
    
    try {
        const category = await prisma.category.update({
            where: { id: categoryId },
            data: { name: name.trim() }
        });
        
        emitToAll('category_updated', category);
        res.json(category);
    } catch (err: any) {
        if (err.code === 'P2002') {
            return res.status(400).json({ error: 'Category already exists' });
        }
        res.status(500).json({ error: String(err) });
    }
});

app.delete('/categories/:id', authMiddleware, requireRole(['HOST']), async (req: Request, res: Response) => {
    const categoryId = parseInt(req.params.id || '');
    
    // CSRF protection: require X-Requested-With header
    if (!req.headers['x-requested-with']) {
        return res.status(403).json({ error: 'CSRF protection: X-Requested-With header required' });
    }
    
    try {
        const category = await prisma.category.update({
            where: { id: categoryId },
            data: { isActive: false }
        });
        
        emitToAll('category_deleted', { id: categoryId });
        res.json({ success: true, category });
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

// Service Categories endpoints
app.get('/service-categories', async (_req: Request, res: Response) => {
    try {
        const categories = await prisma.serviceCategory.findMany({
            where: { isActive: true },
            orderBy: { name: 'asc' }
        });
        res.json(categories);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.get('/service-categories/protected', authMiddleware, async (_req: Request, res: Response) => {
    try {
        const categories = await prisma.serviceCategory.findMany({
            where: { isActive: true },
            orderBy: { name: 'asc' }
        });
        res.json(categories);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.post('/service-categories', authMiddleware, requireRole(['HOST']), async (req: Request, res: Response) => {
    const { name } = req.body as { name: string };
    
    if (!name || !name.trim()) {
        return res.status(400).json({ error: 'Service category name is required' });
    }
    
    try {
        const category = await prisma.serviceCategory.create({
            data: { name: name.trim() }
        });
        
        emitToAll('service_category_created', category);
        res.status(201).json(category);
    } catch (err: any) {
        if (err.code === 'P2002') {
            return res.status(400).json({ error: 'Service category already exists' });
        }
        res.status(500).json({ error: String(err) });
    }
});

app.put('/service-categories/:id', authMiddleware, requireRole(['HOST']), async (req: Request, res: Response) => {
    const categoryId = parseInt(req.params.id || '');
    const { name } = req.body as { name: string };
    
    if (!name || !name.trim()) {
        return res.status(400).json({ error: 'Service category name is required' });
    }
    
    try {
        const category = await prisma.serviceCategory.update({
            where: { id: categoryId },
            data: { name: name.trim() }
        });
        
        emitToAll('service_category_updated', category);
        res.json(category);
    } catch (err: any) {
        if (err.code === 'P2002') {
            return res.status(400).json({ error: 'Service category already exists' });
        }
        res.status(500).json({ error: String(err) });
    }
});

app.delete('/service-categories/:id', authMiddleware, requireRole(['HOST']), async (req: Request, res: Response) => {
    const categoryId = parseInt(req.params.id || '');
    
    try {
        const category = await prisma.serviceCategory.update({
            where: { id: categoryId },
            data: { isActive: false }
        });
        
        emitToAll('service_category_deleted', { id: categoryId });
        res.json({ success: true, category });
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

// CarryInService endpoints
app.get('/carry-in-services', authMiddleware, async (_req: Request, res: Response) => {
    try {
        const services = await prisma.carryInService.findMany({
            orderBy: { createdAt: 'desc' }
        });
        res.json(services);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.post('/carry-in-services', authMiddleware, async (req: Request, res: Response) => {
    const { customerName, phone, email, address, category, serviceDescription } = req.body as {
        customerName: string;
        phone: string;
        email?: string;
        address: string;
        category: string;
        serviceDescription?: string;
    };
    
    if (!customerName || !phone || !address || !category) {
        return res.status(400).json({ error: 'Customer name, phone, address, and category are required' });
    }
    
    try {
        const service = await createServiceWithCustomer(prisma, {
            customerName,
            phone,
            email: email || null,
            address: address,
            category,
            serviceDescription: serviceDescription || null,
            createdBy: req.user?.username || 'system'
        });
        
        emitToAll('service_created', service);
        res.status(201).json(service);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.put('/carry-in-services/:id', authMiddleware, requireRole(['HOST', 'ADMIN']), async (req: Request, res: Response) => {
    const serviceId = parseInt(req.params.id || '');
    if (isNaN(serviceId)) {
        return res.status(400).json({ error: 'Invalid service ID' });
    }

    try {
        const existingService = await prisma.carryInService.findUnique({ where: { id: serviceId } });
        if (!existingService) {
            return res.status(404).json({ error: 'Service not found' });
        }
        if (existingService.status !== 'PENDING') {
            return res.status(400).json({ error: 'Cannot edit completed services' });
        }

        const { customerName, phone, email, address, category, serviceDescription } = req.body as {
            customerName: string;
            phone: string;
            email?: string;
            address?: string;
            category: string;
            serviceDescription?: string;
        };

        if (!customerName || !phone || !address || !category) {
            return res.status(400).json({ error: 'Customer name, phone, address, and category are required' });
        }

        const service = await prisma.carryInService.update({
            where: { id: serviceId },
            data: {
                customerName,
                phone,
                email: email || null,
                address: address || null,
                category,
                serviceDescription: serviceDescription || null
            }
        });
        
        emitToAll('service_updated', service);
        res.json(service);
    } catch (error: any) {
        res.status(500).json({ error: 'Failed to update service' });
    }
});

app.post('/carry-in-services/:id/complete', authMiddleware, async (req: Request, res: Response) => {
    const serviceId = parseInt(req.params.id || '');
    const { completeRemark } = req.body as { completeRemark?: string };
    
    if (!req.user?.username) {
        return res.status(401).json({ error: 'User not authenticated' });
    }
    
    try {
        // Check if service exists and is in PENDING status
        const existingService = await prisma.carryInService.findUnique({ where: { id: serviceId } });
        if (!existingService) {
            return res.status(404).json({ error: 'Service not found' });
        }
        
        if (existingService.status !== 'PENDING') {
            return res.status(400).json({ error: 'Service must be in PENDING status to complete' });
        }
        
        const service = await prisma.carryInService.update({
            where: { id: serviceId },
            data: {
                status: 'COMPLETED_NOT_COLLECTED',
                completedBy: req.user.username,
                completedAt: new Date(),
                completeRemark: completeRemark || null
            }
        });
        
        emitToAll('service_updated', service);
        res.json(service);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.post('/carry-in-services/:id/deliver', authMiddleware, async (req: Request, res: Response) => {
    const serviceId = parseInt(req.params.id || '');
    const { deliverRemark } = req.body as { deliverRemark?: string };
    
    if (!req.user?.username) {
        return res.status(401).json({ error: 'User not authenticated' });
    }
    
    try {
        // Check if service exists and is in COMPLETED_NOT_COLLECTED status
        const existingService = await prisma.carryInService.findUnique({ where: { id: serviceId } });
        if (!existingService) {
            return res.status(404).json({ error: 'Service not found' });
        }
        
        if (existingService.status !== 'COMPLETED_NOT_COLLECTED') {
            return res.status(400).json({ error: 'Service must be completed before delivery' });
        }
        
        const service = await prisma.carryInService.update({
            where: { id: serviceId },
            data: {
                status: 'COMPLETED_AND_COLLECTED',
                deliveredBy: req.user.username,
                deliveredAt: new Date(),
                deliverRemark: deliverRemark || null
            }
        });
        
        emitToAll('service_updated', service);
        res.json(service);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.post('/carry-in-services/:id/check', authMiddleware, async (req: Request, res: Response) => {
    const serviceId = parseInt(req.params.id || '');
    const { checkRemark } = req.body as { checkRemark: string };
    
    if (!req.user?.username) {
        return res.status(401).json({ error: 'User not authenticated' });
    }
    
    if (!['HOST', 'ADMIN', 'ENGINEER'].includes(req.user.role)) {
        return res.status(403).json({ error: 'Insufficient permissions' });
    }
    
    if (!checkRemark || !checkRemark.trim()) {
        return res.status(400).json({ error: 'Check remark is required' });
    }
    
    try {
        const existingService = await prisma.carryInService.findUnique({ where: { id: serviceId } });
        if (!existingService) {
            return res.status(404).json({ error: 'Service not found' });
        }
        
        if (existingService.status !== 'PENDING') {
            return res.status(400).json({ error: 'Can only check services in PENDING status' });
        }
        
        const timestamp = new Date().toLocaleString('en-GB', {
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        });
        const newCheckEntry = `${req.user.username} (${timestamp}): ${checkRemark.trim()}`;
        const updatedCheckRemark = existingService.checkRemark
            ? `${existingService.checkRemark}\n${newCheckEntry}`
            : newCheckEntry;
        
        const service = await prisma.carryInService.update({
            where: { id: serviceId },
            data: {
                checkRemark: updatedCheckRemark,
                checkedBy: req.user.username,
                checkedAt: new Date()
            }
        });
        
        emitToAll('service_updated', service);
        res.json(service);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.post('/carry-in-services/:id/warranty', authMiddleware, async (req: Request, res: Response) => {
    const serviceId = parseInt(req.params.id || '');
    const { warrantyRemark } = req.body as { warrantyRemark: string };
    if (!req.user?.username) return res.status(401).json({ error: 'User not authenticated' });
    if (!warrantyRemark || !warrantyRemark.trim()) return res.status(400).json({ error: 'Warranty remark is required' });
    try {
        const existingService = await prisma.carryInService.findUnique({ where: { id: serviceId } });
        if (!existingService) return res.status(404).json({ error: 'Service not found' });
        if (existingService.status !== 'PENDING') return res.status(400).json({ error: 'Can only mark PENDING services as warranty' });
        const service = await prisma.carryInService.update({
            where: { id: serviceId },
            data: { warrantyRemark: warrantyRemark.trim(), warrantyBy: req.user.username, warrantyAt: new Date(), repairingRemark: null, repairingBy: null, repairingAt: null }
        });
        emitToAll('service_updated', service);
        res.json(service);
    } catch (err: any) { res.status(500).json({ error: String(err) }); }
});

app.post('/carry-in-services/:id/repairing', authMiddleware, async (req: Request, res: Response) => {
    const serviceId = parseInt(req.params.id || '');
    const { repairingRemark } = req.body as { repairingRemark: string };
    if (!req.user?.username) return res.status(401).json({ error: 'User not authenticated' });
    if (!repairingRemark || !repairingRemark.trim()) return res.status(400).json({ error: 'Repairing remark is required' });
    try {
        const existingService = await prisma.carryInService.findUnique({ where: { id: serviceId } });
        if (!existingService) return res.status(404).json({ error: 'Service not found' });
        if (existingService.status !== 'PENDING') return res.status(400).json({ error: 'Can only mark PENDING services as repairing' });
        const service = await prisma.carryInService.update({
            where: { id: serviceId },
            data: { repairingRemark: repairingRemark.trim(), repairingBy: req.user.username, repairingAt: new Date(), warrantyRemark: null, warrantyBy: null, warrantyAt: null }
        });
        emitToAll('service_updated', service);
        res.json(service);
    } catch (err: any) { res.status(500).json({ error: String(err) }); }
});

// Bulk Delete Carry-In Services endpoint
app.post('/carry-in-services/bulk-delete', authMiddleware, async (req: Request, res: Response) => {
    const { serviceIds, secretPassword } = req.body as { serviceIds: number[]; secretPassword: string };
    const user = req.user;
    
    if (!serviceIds || !Array.isArray(serviceIds) || serviceIds.length === 0) {
        return res.status(400).json({ error: 'Service IDs are required' });
    }
    
    if (!secretPassword) {
        return res.status(400).json({ error: 'Secret password is required' });
    }
    
    // Check if user is HOST
    if (user?.role !== 'HOST') {
        return res.status(403).json({ error: 'Only HOST users can delete services' });
    }
    
    try {
        // Verify secret password
        const dbUser = await prisma.user.findUnique({ 
            where: { id: user!.id },
            select: { secretPassword: true, username: true, email: true }
        });
        
        if (!dbUser) {
            return res.status(404).json({ error: 'User not found' });
        }
        
        const isValidSecret = await bcrypt.compare(secretPassword, dbUser.secretPassword);
        if (!isValidSecret) {
            return res.status(401).json({ error: 'Invalid secret password' });
        }
        
        // Fetch services to delete (only COMPLETED_AND_COLLECTED)
        const servicesToDelete = await prisma.carryInService.findMany({
            where: { 
                id: { in: serviceIds },
                status: 'COMPLETED_AND_COLLECTED'
            }
        });
        
        if (servicesToDelete.length === 0) {
            return res.status(400).json({ error: 'No delivered services found to delete' });
        }
        
        // Delete services and create history record in transaction
        await prisma.$transaction([
            prisma.carryInService.deleteMany({
                where: { id: { in: servicesToDelete.map(s => s.id) } }
            }),
            prisma.serviceDeletionHistory.create({
                data: {
                    deletedBy: user!.id,
                    deletedByName: user!.username,
                    serviceCount: servicesToDelete.length
                }
            })
        ]);
        
        // Auto-cleanup: Keep only latest 30 entries
        const otherHosts = await prisma.user.findMany({
            where: { 
                role: 'HOST',
                id: { not: user!.id }
            },
            select: { username: true, email: true }
        });
        
        // Create notifications and send emails to other HOSTs
        if (otherHosts.length > 0) {
            await prisma.notification.createMany({
                data: otherHosts.map(host => ({
                    userId: host.username,
                    message: `${user!.username} deleted ${servicesToDelete.length} delivered services`,
                    type: 'SERVICE_BULK_DELETION',
                    isRead: false
                }))
            });
            
            // Send Socket.io notification
            emitToAll('services_bulk_deleted', {
                deletedBy: user!.username,
                deletedAt: new Date(),
                count: servicesToDelete.length,
                serviceIds: servicesToDelete.map(s => s.id)
            });
            
            // Send emails
            const hostEmails = otherHosts.map(h => h.email);
            await sendServiceDeletionNotificationEmail(
                hostEmails, 
                user!.username, 
                new Date(), 
                servicesToDelete.length
            );
        }
        
        res.json({ 
            success: true, 
            deletedCount: servicesToDelete.length,
            servicesData: servicesToDelete
        });
    } catch (err: any) {
        console.error('Service bulk delete error:', err);
        res.status(500).json({ error: 'Failed to delete services' });
    }
});

// Public API middleware for token validation (query param for cross-origin production)
function validatePublicAccess(req: Request, res: Response, next: NextFunction) {
    const token = (req.query.token as string) || req.cookies?.publicAccessToken;
    
    if (!token) {
        return res.status(401).json({ error: 'Access token required' });
    }
    
    // Validate token in database
    prisma.publicAccessToken.findFirst({
        where: {
            token,
            expiresAt: { gt: new Date() },
            used: false
        }
    }).then(tokenRecord => {
        if (!tokenRecord) {
            return res.status(401).json({ error: 'Invalid or expired access token' });
        }
        next();
    }).catch(err => {
        console.error('Token validation error:', err);
        res.status(500).json({ error: 'Token validation failed' });
    });
}

// Public endpoints for sales share form
app.get('/api/public/cities', validatePublicAccess, async (req: Request, res: Response) => {
    try {
        const cities = await prisma.city.findMany({
            where: { isActive: true },
            select: { id: true, name: true },
            orderBy: { name: 'asc' }
        });
        
        res.json(cities);
    } catch (err: any) {
        res.status(500).json({ error: 'Failed to fetch cities' });
    }
});

app.get('/api/public/areas', validatePublicAccess, async (req: Request, res: Response) => {
    const { cityId } = req.query as { cityId?: string };
    
    try {
        const whereClause: any = { isActive: true };
        if (cityId) {
            whereClause.cityId = parseInt(cityId);
        }
        
        const areas = await prisma.area.findMany({
            where: whereClause,
            select: { name: true },
            orderBy: { name: 'asc' }
        });
        
        const areaList = areas.map(area => area.name);
        res.json(areaList);
    } catch (err: any) {
        res.status(500).json({ error: 'Failed to fetch areas' });
    }
});

// Create public access token when share link is accessed
app.post('/api/public/create-access-token', async (req: Request, res: Response) => {
    try {
        const token = crypto.randomBytes(32).toString('hex');
        const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
        
        await prisma.publicAccessToken.create({
            data: {
                token,
                expiresAt
            }
        });
        
        // Set cookie for 1 hour
        res.cookie('publicAccessToken', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 60 * 60 * 1000 // 1 hour
        });
        
        res.json({ success: true, expiresAt });
    } catch (err: any) {
        res.status(500).json({ error: 'Failed to create access token' });
    }
});

// Cleanup expired tokens (run periodically)
setInterval(async () => {
    try {
        const result = await prisma.publicAccessToken.deleteMany({
            where: {
                OR: [
                    { expiresAt: { lt: new Date() } },
                    { used: true }
                ]
            }
        });
        if (result.count > 0) {
            console.log(`Cleaned up ${result.count} expired public access tokens`);
        }
    } catch (error) {
        console.error('Failed to cleanup expired tokens:', error);
    }
}, 10 * 60 * 1000); // Every 10 minutes
app.post('/share/create-link', authMiddleware, async (req: Request, res: Response) => {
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
        
        const shareUrl = `${process.env.FRONTEND_ORIGIN || 'http://localhost:5173'}/share/${token}`;
        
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
});

app.post('/share/create-service-link', authMiddleware, async (req: Request, res: Response) => {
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
        
        const shareUrl = `${process.env.FRONTEND_ORIGIN || 'http://localhost:5173'}/share-service/${token}`;
        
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
});

app.post('/share/create-sales-link', authMiddleware, async (req: Request, res: Response) => {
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
        
        const shareUrl = `${process.env.FRONTEND_ORIGIN || 'http://localhost:5173'}/share/sales/${token}`;
        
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
});

app.get('/share/:linkId', async (req: Request, res: Response) => {
    const { linkId } = req.params;
    
    if (!linkId) {
        return res.status(400).json({ error: 'Link ID is required' });
    }
    
    try {
        // Check if token was already used
        if (usedShareTokens.has(linkId)) {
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
        if (err.name === 'JsonWebTokenError') {
            return res.status(404).json({ error: 'Invalid share link' });
        }
        console.error('Validate share link error:', err);
        res.status(500).json({ error: 'Failed to validate share link' });
    }
});

app.get('/share/sales/:linkId', async (req: Request, res: Response) => {
    const { linkId } = req.params;
    
    if (!linkId) {
        return res.status(400).json({ error: 'Link ID is required' });
    }
    
    try {
        // Check if token was already used
        if (usedShareTokens.has(linkId)) {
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
        if (err.name === 'JsonWebTokenError') {
            return res.status(404).json({ error: 'Invalid share link' });
        }
        console.error('Validate sales share link error:', err);
        res.status(500).json({ error: 'Failed to validate share link' });
    }
});

app.post('/share/sales/:linkId/submit', async (req: Request, res: Response) => {
    const { linkId } = req.params;
    const { firmName, gstNo, contactPerson1Name, contactPerson1Number, contactPerson2Name, contactPerson2Number, accountContactName, accountContactNumber, address, landmark, area, city, pincode, email, whatsappNumber } = req.body;
    
    if (!linkId) {
        return res.status(400).json({ error: 'Link ID is required' });
    }
    
    if (!firmName || !gstNo || !contactPerson1Name || !contactPerson1Number || !address || !area || !city || !pincode) {
        return res.status(400).json({ error: 'Required fields missing (area is required)' });
    }
    
    const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
    if (!gstRegex.test(gstNo)) {
        return res.status(400).json({ error: 'Invalid GST number format' });
    }
    
    try {
        // Check if token was already used
        if (usedShareTokens.has(linkId)) {
            return res.status(404).json({ error: 'Share link has already been used' });
        }
        
        // Verify JWT token
        const decoded = jwt.verify(linkId, JWT_SECRET) as any;
        
        if (decoded.type !== 'sales-share-link') {
            return res.status(404).json({ error: 'Invalid sales share link' });
        }
        
        // Mark public access token as used and delete cookie
        const publicToken = req.cookies?.publicAccessToken;
        if (publicToken) {
            await prisma.publicAccessToken.updateMany({
                where: { token: publicToken },
                data: { used: true }
            });
            res.clearCookie('publicAccessToken');
        }
        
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
            
            const entry = await prisma.salesEntry.create({
                data: {
                    firmName,
                    gstNo: gstNo.toUpperCase(),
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
            
            usedShareTokens.add(linkId);
            emitToAll('sales_entry_created', entry);
            
            return res.status(201).json({ 
                success: true, 
                entry,
                message: 'Sales entry submitted successfully' 
            });
        }
        
        const entry = await prisma.salesEntry.create({
            data: {
                firmName,
                gstNo: gstNo.toUpperCase(),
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
        
        usedShareTokens.add(linkId);
        emitToAll('sales_entry_created', entry);
        
        res.status(201).json({ 
            success: true, 
            entry,
            message: 'Sales entry submitted successfully' 
        });
    } catch (err: any) {
        if (err.name === 'TokenExpiredError') {
            return res.status(404).json({ error: 'Share link has expired' });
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
});

app.get('/share-service/:linkId', async (req: Request, res: Response) => {
    const { linkId } = req.params;
    
    if (!linkId) {
        return res.status(400).json({ error: 'Link ID is required' });
    }
    
    try {
        if (usedShareTokens.has(linkId)) {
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
        if (err.name === 'JsonWebTokenError') {
            return res.status(404).json({ error: 'Invalid share link' });
        }
        res.status(500).json({ error: 'Failed to validate share link' });
    }
});

app.post('/share/:linkId/submit', async (req: Request, res: Response) => {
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
        if (usedShareTokens.has(linkId)) {
            return res.status(404).json({ error: 'Share link has already been used' });
        }
        
        // Verify JWT token
        const decoded = jwt.verify(linkId, JWT_SECRET) as any;
        
        if (decoded.type !== 'share-link') {
            return res.status(404).json({ error: 'Invalid share link' });
        }
        
        // Create customer if doesn't exist
        const call = await createCallWithCustomer(prisma, {
            customerName,
            phone,
            email: email || null,
            address: address,
            problem,
            category,
            status: 'PENDING',
            createdBy: `${decoded.createdBy || 'Unknown'}(Share Link)`,
        });
        
        usedShareTokens.add(linkId);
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
        if (err.name === 'JsonWebTokenError') {
            return res.status(404).json({ error: 'Invalid share link' });
        }
        console.error('Submit share link call error:', err);
        res.status(500).json({ error: 'Failed to submit call' });
    }
});

app.post('/share/:linkId/submit-service', async (req: Request, res: Response) => {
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
        if (usedShareTokens.has(linkId)) {
            return res.status(404).json({ error: 'Share link has already been used' });
        }
        
        // Verify JWT token
        const decoded = jwt.verify(linkId, JWT_SECRET) as any;
        
        if (decoded.type !== 'share-link') {
            return res.status(404).json({ error: 'Invalid share link' });
        }
        
        // Create customer if doesn't exist
        const service = await createServiceWithCustomer(prisma, {
            customerName,
            phone,
            email: email || null,
            address: address,
            category,
            serviceDescription: serviceDescription || null,
            createdBy: `${decoded.createdBy || 'Unknown'}(Share Link)`
        });
        
        usedShareTokens.add(linkId);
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
        if (err.name === 'JsonWebTokenError') {
            return res.status(404).json({ error: 'Invalid share link' });
        }
        console.error('Submit share link service error:', err);
        res.status(500).json({ error: 'Failed to submit service' });
    }
});
app.post('/share-service/:linkId/submit', async (req: Request, res: Response) => {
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
        if (usedShareTokens.has(linkId)) {
            return res.status(404).json({ error: 'Share link has already been used' });
        }
        
        const decoded = jwt.verify(linkId, JWT_SECRET) as any;
        
        if (decoded.type !== 'service-share-link') {
            return res.status(404).json({ error: 'Invalid service share link' });
        }
        
        const service = await createServiceWithCustomer(prisma, {
            customerName,
            phone,
            email: email || null,
            address: address,
            category,
            serviceDescription: serviceDescription || null,
            createdBy: `${decoded.createdBy || 'Unknown'}(Share Link)`
        });
        
        usedShareTokens.add(linkId);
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
        if (err.name === 'JsonWebTokenError') {
            return res.status(404).json({ error: 'Invalid share link' });
        }
        console.error('Submit service share link error:', err);
        res.status(500).json({ error: 'Failed to submit service' });
    }
});


app.get('/sales-logs', authMiddleware, requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']), async (_req: Request, res: Response) => {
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
});

app.get('/sales-logs/full', authMiddleware, requireRole(['HOST', 'SALES_ADMIN']), async (_req: Request, res: Response) => {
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
});

// Sales Executive endpoints
app.get('/sales-entries', authMiddleware, requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']), async (req: Request, res: Response) => {
    try {
        const range = parseDateRange(req.query.startDate, req.query.endDate);
        const entries = await prisma.$queryRaw(salesEntriesQuery(range));
        res.json(entries);
    } catch (error) {
        if (error instanceof InputError) return res.status(400).json({ error: error.message });
        console.error('Sales entries fetch error:', error);
        res.status(500).json({ error: 'Failed to fetch sales entries' });
    }
});

app.get('/sales-entries/search', authMiddleware, async (req: Request, res: Response) => {
    const { q } = req.query as { q?: string };
    const allowedRoles = ['HOST', 'SALES_EXECUTIVE', 'ACCOUNTANT', 'COMPANY_PAYROLL', 'TALLY_CALLER', 'SALES_ADMIN'];
    if (!req.user || !allowedRoles.includes(req.user.role)) {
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
});

app.get('/sales-entries/:id', authMiddleware, requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']), async (req: Request, res: Response) => {
    const entryId = parseInt(req.params.id || '');
    try {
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
        res.status(500).json({ error: String(err) });
    }
});

app.post('/sales-entries', authMiddleware, requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']), async (req: Request, res: Response) => {
    const { firmName, gstNo, contactPerson1Name, contactPerson1Number, contactPerson2Name, contactPerson2Number, accountContactName, accountContactNumber, address, landmark, area, city, pincode, email, whatsappNumber } = req.body;
    
    if (!firmName || !gstNo || !contactPerson1Name || !contactPerson1Number || !address || !city || !pincode) {
        return res.status(400).json({ error: 'Required fields missing' });
    }
    
    const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
    if (!gstRegex.test(gstNo)) {
        return res.status(400).json({ error: 'Invalid GST number format' });
    }
    
    try {
        const entry = await prisma.salesEntry.create({
            data: {
                firmName,
                gstNo: gstNo.toUpperCase(),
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
});

app.post('/sales-entries/:id/visit', authMiddleware, requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']), async (req: Request, res: Response) => {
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
});

app.post('/sales-entries/:id/call', authMiddleware, requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']), async (req: Request, res: Response) => {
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
});

app.put('/sales-entries/:id', authMiddleware, requireRole(['HOST', 'SALES_ADMIN']), async (req: Request, res: Response) => {
    const entryId = parseInt(req.params.id || '');
    const { firmName, gstNo, contactPerson1Name, contactPerson1Number, contactPerson2Name, contactPerson2Number, accountContactName, accountContactNumber, address, landmark, area, city, pincode, email, whatsappNumber } = req.body;
    
    try {
        const updateData: any = {};
        if (firmName) updateData.firmName = firmName;
        if (gstNo) updateData.gstNo = gstNo.toUpperCase();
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
});


// ─── Brands ───────────────────────────────────────────────────────────────
app.get('/brands', authMiddleware, async (_req: Request, res: Response) => {
    try {
        const brands = await prisma.brand.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
        res.json(brands);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.post('/brands', authMiddleware, requireRole(['HOST']), async (req: Request, res: Response) => {
    const { name, secretPassword: sp } = req.body as { name: string; secretPassword: string };
    if (!name || !name.trim()) return res.status(400).json({ error: 'Brand name is required' });
    if (!sp) return res.status(400).json({ error: 'Secret password is required' });
    try {
        const dbUser = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { secretPassword: true } });
        if (!dbUser || !await bcrypt.compare(sp, dbUser.secretPassword)) {
            return res.status(401).json({ error: 'Invalid secret password' });
        }
        const normalizedName = capitalize(name);
        const existing = await prisma.brand.findFirst({ where: { name: { equals: normalizedName, mode: 'insensitive' } } });
        if (existing) {
            if (existing.isActive) return res.status(400).json({ error: 'Brand already exists' });
            const brand = await prisma.brand.update({ where: { id: existing.id }, data: { isActive: true, name: normalizedName } });
            emitToAll('brand_created', brand);
            return res.status(201).json(brand);
        }
        const brand = await prisma.brand.create({ data: { name: normalizedName } });
        emitToAll('brand_created', brand);
        res.status(201).json(brand);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.put('/brands/:id', authMiddleware, requireRole(['HOST']), async (req: Request, res: Response) => {
    const brandId = parseInt(req.params.id || '');
    const { name, secretPassword: sp } = req.body as { name: string; secretPassword: string };
    if (!name || !name.trim()) return res.status(400).json({ error: 'Brand name is required' });
    if (!sp) return res.status(400).json({ error: 'Secret password is required' });
    try {
        const dbUser = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { secretPassword: true } });
        if (!dbUser || !await bcrypt.compare(sp, dbUser.secretPassword)) {
            return res.status(401).json({ error: 'Invalid secret password' });
        }
        const normalizedName = capitalize(name);
        const brand = await prisma.brand.update({ where: { id: brandId }, data: { name: normalizedName } });
        emitToAll('brand_updated', brand);
        res.json(brand);
    } catch (err: any) {
        if (err.code === 'P2002') return res.status(400).json({ error: 'Brand already exists' });
        res.status(500).json({ error: String(err) });
    }
});

app.delete('/brands/:id', authMiddleware, requireRole(['HOST']), async (req: Request, res: Response) => {
    const brandId = parseInt(req.params.id || '');
    const { secretPassword: sp } = req.body as { secretPassword: string };
    if (!sp) return res.status(400).json({ error: 'Secret password is required' });
    try {
        const dbUser = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { secretPassword: true } });
        if (!dbUser || !await bcrypt.compare(sp, dbUser.secretPassword)) {
            return res.status(401).json({ error: 'Invalid secret password' });
        }
        const brand = await prisma.brand.findUnique({ where: { id: brandId } });
        if (!brand) return res.status(404).json({ error: 'Brand not found' });
        // Check if any users are assigned this brand
        const assignedUsers = await prisma.user.findMany({ where: { brandName: brand.name, role: 'COMPANY_BASED_ACCESS' }, select: { username: true } });
        const updated = await prisma.brand.update({ where: { id: brandId }, data: { isActive: false } });

        // Clear brandName from COMPANY_BASED_ACCESS users
        await prisma.user.updateMany({
            where: { brandName: brand.name, role: 'COMPANY_BASED_ACCESS' },
            data: { brandName: null }
        });

        for (const socket of io.sockets.sockets.values()) {
            if (socket.data.user?.brandName === brand.name) revokeSockets(socket.data.user.id);
        }
        emitToAll('brand_deleted', { id: brandId });
        res.json({ success: true, brand: updated });
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});
// ─── Brand Products ──────────────────────────────────────────────────────────
app.get('/brands/:brandName/products', authMiddleware, async (req: Request, res: Response) => {
    const { brandName } = req.params;
    if (!brandName) return res.status(400).json({ error: 'Brand name is required' });
    try {
        const products = await prisma.brandProduct.findMany({
            where: { brandName },
            select: { id: true, code: true, configuration: true },
            orderBy: { code: 'asc' }
        });
        res.json(products);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.post('/brands/:brandName/products', authMiddleware, requireRole(['HOST']), async (req: Request, res: Response) => {
    const { brandName } = req.params;
    const { products, mode } = req.body;
    if (!brandName || !Array.isArray(products) || !products.length || products.length > 10000 || !['replace', 'merge'].includes(mode)) {
        return res.status(400).json({ error: 'A brand, 1-10000 products and replace or merge mode are required' });
    }
    const codes = new Set<string>();
    const data: Array<{ brandName: string; code: string; configuration: string }> = [];
    for (const product of products) {
        if (!product || typeof product.code !== 'string' || !product.code.trim() || product.code.trim().length > 100 ||
            typeof product.configuration !== 'string' || !product.configuration.trim() || product.configuration.trim().length > 500) {
            return res.status(400).json({ error: 'Each product needs a code (1-100 characters) and configuration (1-500 characters)' });
        }
        const code = product.code.trim();
        if (codes.has(code)) return res.status(400).json({ error: `Duplicate product code: ${code}` });
        codes.add(code);
        data.push({ brandName, code, configuration: product.configuration.trim() });
    }
    try {
        const count = await serializable(prisma, async tx => {
            const brand = await tx.brand.findFirst({ where: { name: brandName, isActive: true } });
            if (!brand) return null;
            if (mode === 'replace') await tx.brandProduct.deleteMany({ where: { brandName } });
            const result = await tx.brandProduct.createMany({ data, skipDuplicates: mode === 'merge' });
            return result.count;
        });
        if (count === null) return res.status(404).json({ error: 'Brand not found' });
        res.json({ success: true, count, skipped: data.length - count, mode });
    } catch (error) {
        console.error('Product import failed:', error);
        res.status(500).json({ error: 'Failed to import products' });
    }
});

app.delete('/brands/:brandName/products', authMiddleware, requireRole(['HOST']), async (req: Request, res: Response) => {
    const { brandName } = req.params;
    if (!brandName) return res.status(400).json({ error: 'Brand name is required' });
    try {
        const result = await prisma.brandProduct.deleteMany({ where: { brandName } });
        res.json({ success: true, deletedCount: result.count });
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});
// ─── End Brand Products ────────────────────────────────────────────────────────

// ─── End Brands ────────────────────────────────────────────────────────────

// ─── Locations ────────────────────────────────────────────────────────────
app.get('/locations', authMiddleware, async (_req: Request, res: Response) => {
    try {
        const locations = await prisma.location.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
        res.json(locations);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.post('/locations', authMiddleware, requireRole(['HOST']), async (req: Request, res: Response) => {
    const { name, secretPassword: sp } = req.body as { name: string; secretPassword: string };
    if (!name || !name.trim()) return res.status(400).json({ error: 'Location name is required' });
    if (!sp) return res.status(400).json({ error: 'Secret password is required' });
    try {
        const dbUser = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { secretPassword: true } });
        if (!dbUser || !await bcrypt.compare(sp, dbUser.secretPassword)) {
            return res.status(401).json({ error: 'Invalid secret password' });
        }
        const normalizedName = capitalize(name);
        const existing = await prisma.location.findFirst({ where: { name: { equals: normalizedName, mode: 'insensitive' } } });
        if (existing) {
            if (existing.isActive) return res.status(400).json({ error: 'Location already exists' });
            const location = await prisma.location.update({ where: { id: existing.id }, data: { isActive: true, name: normalizedName } });
            emitToAll('location_created', location);
            return res.status(201).json(location);
        }
        const location = await prisma.location.create({ data: { name: normalizedName } });
        emitToAll('location_created', location);
        res.status(201).json(location);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.put('/locations/:id', authMiddleware, requireRole(['HOST']), async (req: Request, res: Response) => {
    const locationId = parseInt(req.params.id || '');
    const { name, secretPassword: sp } = req.body as { name: string; secretPassword: string };
    if (!name || !name.trim()) return res.status(400).json({ error: 'Location name is required' });
    if (!sp) return res.status(400).json({ error: 'Secret password is required' });
    try {
        const dbUser = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { secretPassword: true } });
        if (!dbUser || !await bcrypt.compare(sp, dbUser.secretPassword)) {
            return res.status(401).json({ error: 'Invalid secret password' });
        }
        const normalizedName = capitalize(name);
        const location = await prisma.location.update({ where: { id: locationId }, data: { name: normalizedName } });
        emitToAll('location_updated', location);
        res.json(location);
    } catch (err: any) {
        if (err.code === 'P2002') return res.status(400).json({ error: 'Location already exists' });
        res.status(500).json({ error: String(err) });
    }
});

app.delete('/locations/:id', authMiddleware, requireRole(['HOST']), async (req: Request, res: Response) => {
    const locationId = parseInt(req.params.id || '');
    const { secretPassword: sp } = req.body as { secretPassword: string };
    if (!sp) return res.status(400).json({ error: 'Secret password is required' });
    try {
        const dbUser = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { secretPassword: true } });
        if (!dbUser || !await bcrypt.compare(sp, dbUser.secretPassword)) {
            return res.status(401).json({ error: 'Invalid secret password' });
        }
        const location = await prisma.location.findUnique({ where: { id: locationId } });
        if (!location) return res.status(404).json({ error: 'Location not found' });
        const updated = await prisma.location.update({ where: { id: locationId }, data: { isActive: false } });

        // Remove this location from all orders' dispatchFrom
        const ordersWithLocation = await prisma.order.findMany({
            where: { dispatchFrom: { contains: location.name } },
            include: {
                salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                holds: { orderBy: { heldAt: 'asc' } }
            }
        });
        for (const order of ordersWithLocation) {
            const remaining = (order.dispatchFrom || '').split(',').filter(l => l.trim() !== location.name).join(',');
            const updatedOrder = await prisma.order.update({
                where: { id: order.id },
                data: { dispatchFrom: remaining || null },
                include: {
                    salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                    holds: { orderBy: { heldAt: 'asc' } }
                }
            });
            emitToAll('order_updated', updatedOrder);
        }

        emitToAll('location_deleted', { id: locationId });
        res.json({ success: true, location: updated });
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});
// ─── End Locations ─────────────────────────────────────────────────────────

// ─── Orders ───────────────────────────────────────────────────────────────
const ORDER_PAGE_ROLES = ['HOST', 'ACCOUNTANT', 'SALES_EXECUTIVE', 'COMPANY_PAYROLL', 'SALES_ADMIN', 'COMPANY_BASED_ACCESS'];
const ORDER_ACTION_ROLES = ['HOST', 'ACCOUNTANT', 'SALES_ADMIN'];

app.get('/orders', authMiddleware, async (req: Request, res: Response) => {
    if (!req.user || !ORDER_PAGE_ROLES.includes(req.user.role)) {
        return res.status(403).json({ error: 'Insufficient permissions' });
    }
    const { status, startDate, endDate } = req.query as { status?: string; startDate?: string; endDate?: string };
    try {
        const where: Prisma.OrderWhereInput = { ...orderScope(req.user), createdAt: parseDateRange(startDate, endDate) };
        if (status && status !== 'ALL') {
            if (!['PENDING', 'ON_HOLD', 'BILLED', 'COMPLETED', 'CANCELLED'].includes(status)) throw new InputError('Invalid order status');
            where.status = status;
        }
        const orders = await prisma.order.findMany({
            where,
            include: {
                salesEntry: {
                    select: {
                        id: true,
                        firmName: true,
                        city: true,
                        area: true,
                        contactPerson1Name: true,
                        contactPerson1Number: true,
                        gstNo: true
                    }
                },
                holds: { orderBy: { heldAt: 'asc' } }
            },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }]
        });
        res.json(orders);
    } catch (err: any) {
        if (err instanceof InputError) return res.status(400).json({ error: err.message });
        res.status(500).json({ error: String(err) });
    }
});

app.post('/orders', authMiddleware, async (req: Request, res: Response) => {
    if (!req.user || !ORDER_PAGE_ROLES.includes(req.user.role) || req.user.role === 'COMPANY_BASED_ACCESS') {
        return res.status(403).json({ error: 'Insufficient permissions' });
    }
    const { salesEntryId, orderRemark, calledBy, dispatchFrom, brandName: orderBrandName } = req.body as {
        salesEntryId: number;
        orderRemark: string;
        calledBy?: string;
        dispatchFrom?: string;
        brandName?: string;
    };
    if (!salesEntryId || !orderRemark || !orderRemark.trim() || !dispatchFrom || !dispatchFrom.trim()) {
        return res.status(400).json({ error: 'salesEntryId, orderRemark and dispatchFrom are required' });
    }
    if (!orderBrandName || !orderBrandName.trim()) {
        return res.status(400).json({ error: 'brandName is required' });
    }
    const brandExists = await prisma.brand.findFirst({ where: { name: orderBrandName.trim(), isActive: true } });
    if (!brandExists) return res.status(400).json({ error: 'Invalid or inactive brand' });
    try {
        const entry = await prisma.salesEntry.findUnique({ where: { id: Number(salesEntryId) } });
        if (!entry) return res.status(404).json({ error: 'Sales entry not found' });

        const order = await prisma.order.create({
            data: {
                salesEntryId: Number(salesEntryId),
                orderRemark: orderRemark.trim(),
                calledBy: ORDER_ACTION_ROLES.includes(req.user.role) ? (calledBy || null) : null,
                dispatchFrom: dispatchFrom || null,
                brandName: orderBrandName!.trim(),
                status: 'PENDING',
                createdBy: req.user.username,
                createdById: req.user.id
            },
            include: {
                salesEntry: {
                    select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true }
                },
                holds: true
            }
        });
        emitToAll('order_created', order);
        res.status(201).json(order);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
});

app.put('/orders/:id', authMiddleware, requireRole(['HOST']), async (req: Request, res: Response) => {
    const orderId = Number(req.params.id);
    if (!Number.isSafeInteger(orderId) || orderId < 1) return res.status(400).json({ error: 'Invalid order ID' });
    const { orderRemark, calledBy, brandName, dispatchFrom } = req.body as {
        orderRemark?: string;
        calledBy?: string;
        brandName?: string;
        dispatchFrom?: string;
    };
    try {
        const updated = await serializable(prisma, async tx => {
            const order = await tx.order.findUnique({ where: { id: orderId } });
            if (!order) throw new HttpError(404, 'Order not found');
            if (brandName) {
                const brandExists = await tx.brand.findFirst({ where: { name: brandName.trim(), isActive: true } });
                if (!brandExists) throw new HttpError(400, 'Invalid or inactive brand');
            }
            return tx.order.update({
                where: { id: orderId },
                data: {
                    ...(orderRemark !== undefined && { orderRemark: orderRemark.trim() }),
                    ...(calledBy !== undefined && { calledBy: calledBy || null }),
                    ...(brandName !== undefined && { brandName: brandName.trim() }),
                    ...(dispatchFrom !== undefined && { dispatchFrom: dispatchFrom || null }),
                },
                include: {
                    salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                    holds: { orderBy: { heldAt: 'asc' } }
                }
            });
        });
        emitToAll('order_updated', updated);
        res.json(updated);
    } catch (err: any) {
        if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
        if (err.code === 'P2034') return res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' });
        res.status(500).json({ error: String(err) });
    }
});

app.post('/orders/:id/hold', authMiddleware, async (req: Request, res: Response) => {
    if (!req.user || !ORDER_ACTION_ROLES.includes(req.user.role)) {
        return res.status(403).json({ error: 'Insufficient permissions' });
    }
    const orderId = Number(req.params.id);
    if (!Number.isSafeInteger(orderId) || orderId < 1) return res.status(400).json({ error: 'Invalid order ID' });
    const { remark } = req.body as { remark: string };
    if (!remark || !remark.trim()) {
        return res.status(400).json({ error: 'Hold remark is required' });
    }
    try {
        const updated = await serializable(prisma, async tx => {
            const order = await tx.order.findUnique({ where: { id: orderId } });
            if (!order) throw new HttpError(404, 'Order not found');
            if (['CANCELLED', 'COMPLETED'].includes(order.status)) {
                throw new HttpError(400, `Cannot hold a ${order.status.toLowerCase()} order`);
            }
            await tx.orderHold.create({
                data: {
                    orderId,
                    remark: remark.trim(),
                    heldBy: req.user!.username,
                    heldById: req.user!.id
                }
            });
            return tx.order.update({
                where: { id: orderId },
                data: { status: 'ON_HOLD' },
                include: {
                    salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                    holds: { orderBy: { heldAt: 'asc' } }
                }
            });
        });
        emitToAll('order_updated', updated);
        res.json(updated);
    } catch (err: any) {
        if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
        if (err.code === 'P2034') return res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' });
        res.status(500).json({ error: String(err) });
    }
});

app.post('/orders/:id/bill', authMiddleware, async (req: Request, res: Response) => {
    if (!req.user || !ORDER_ACTION_ROLES.includes(req.user.role)) {
        return res.status(403).json({ error: 'Insufficient permissions' });
    }
    const orderId = Number(req.params.id);
    if (!Number.isSafeInteger(orderId) || orderId < 1) return res.status(400).json({ error: 'Invalid order ID' });
    const { billingRemark } = req.body as { billingRemark: string };
    if (!billingRemark || !billingRemark.trim()) {
        return res.status(400).json({ error: 'Billing remark is required' });
    }
    try {
        const updated = await serializable(prisma, async tx => {
            const order = await tx.order.findUnique({ where: { id: orderId } });
            if (!order) throw new HttpError(404, 'Order not found');
            if (['CANCELLED', 'COMPLETED', 'BILLED'].includes(order.status)) {
                throw new HttpError(400, `Cannot bill a ${order.status.toLowerCase()} order`);
            }
            return tx.order.update({
                where: { id: orderId },
                data: {
                    status: 'BILLED',
                    billingRemark: billingRemark.trim(),
                    billedBy: req.user!.username,
                    billedAt: new Date()
                },
                include: {
                    salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                    holds: { orderBy: { heldAt: 'asc' } }
                }
            });
        });
        emitToAll('order_updated', updated);
        res.json(updated);
    } catch (err: any) {
        if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
        if (err.code === 'P2034') return res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' });
        res.status(500).json({ error: String(err) });
    }
});

app.post('/orders/:id/complete', authMiddleware, async (req: Request, res: Response) => {
    if (!req.user || !ORDER_ACTION_ROLES.includes(req.user.role)) {
        return res.status(403).json({ error: 'Insufficient permissions' });
    }
    const orderId = Number(req.params.id);
    if (!Number.isSafeInteger(orderId) || orderId < 1) return res.status(400).json({ error: 'Invalid order ID' });
    const { completionRemark } = req.body as { completionRemark: string };
    if (!completionRemark || !completionRemark.trim()) {
        return res.status(400).json({ error: 'Completion remark is required' });
    }
    try {
        const updated = await serializable(prisma, async tx => {
            const order = await tx.order.findUnique({ where: { id: orderId } });
            if (!order) throw new HttpError(404, 'Order not found');
            if (order.status !== 'BILLED') {
                throw new HttpError(400, 'Order must be BILLED before completing');
            }
            return tx.order.update({
                where: { id: orderId },
                data: {
                    status: 'COMPLETED',
                    completionRemark: completionRemark.trim(),
                    completedBy: req.user!.username,
                    completedAt: new Date()
                },
                include: {
                    salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                    holds: { orderBy: { heldAt: 'asc' } }
                }
            });
        });
        emitToAll('order_updated', updated);
        res.json(updated);
    } catch (err: any) {
        if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
        if (err.code === 'P2034') return res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' });
        res.status(500).json({ error: String(err) });
    }
});

app.post('/orders/:id/cancel', authMiddleware, async (req: Request, res: Response) => {
    if (!req.user || !ORDER_PAGE_ROLES.includes(req.user.role)) {
        return res.status(403).json({ error: 'Insufficient permissions' });
    }
    const orderId = Number(req.params.id);
    if (!Number.isSafeInteger(orderId) || orderId < 1) return res.status(400).json({ error: 'Invalid order ID' });
    try {
        const updated = await serializable(prisma, async tx => {
            const order = await tx.order.findUnique({ where: { id: orderId } });
            if (!order) throw new HttpError(404, 'Order not found');
            if (!canCancelOrder(req.user!, order)) throw new HttpError(403, 'Insufficient permissions');
            if (['CANCELLED', 'COMPLETED'].includes(order.status)) {
                throw new HttpError(400, `Order is already ${order.status.toLowerCase()}`);
            }
            return tx.order.update({
                where: { id: orderId },
                data: {
                    status: 'CANCELLED',
                    cancelledBy: req.user!.username,
                    cancelledAt: new Date()
                },
                include: {
                    salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                    holds: { orderBy: { heldAt: 'asc' } }
                }
            });
        });
        emitToAll('order_updated', updated);
        res.json(updated);
    } catch (err: any) {
        if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
        if (err.code === 'P2034') return res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' });
        res.status(500).json({ error: String(err) });
    }
});

app.post('/orders/:id/revert', authMiddleware, requireRole(['HOST']), async (req: Request, res: Response) => {
    const orderId = Number(req.params.id);
    if (!Number.isSafeInteger(orderId) || orderId < 1) return res.status(400).json({ error: 'Invalid order ID' });
    const { secretPassword, targetStatus, remark } = req.body as { secretPassword: string; targetStatus: string; remark?: string };
    if (!secretPassword || !targetStatus) {
        return res.status(400).json({ error: 'secretPassword and targetStatus are required' });
    }
    if (!['ON_HOLD', 'BILLED', 'PENDING'].includes(targetStatus)) {
        return res.status(400).json({ error: 'targetStatus must be ON_HOLD, BILLED, or PENDING' });
    }
    try {
        const verifiedCredential = await verifyHostCredential(prisma, req.user!.id, secretPassword);
        const updated = await serializable(prisma, async tx => {
            await assertHostCredentialUnchanged(tx, verifiedCredential);
            const order = await tx.order.findUnique({ where: { id: orderId } });
            if (!order) throw new HttpError(404, 'Order not found');
            if (order.status !== 'CANCELLED') {
                throw new HttpError(400, 'Only cancelled orders can be reverted');
            }
            const updateData: any = {
                status: targetStatus,
                cancelledBy: null,
                cancelledAt: null
            };

            if (targetStatus === 'ON_HOLD' && remark) {
                await tx.orderHold.create({
                    data: {
                        orderId,
                        remark: remark.trim(),
                        heldBy: req.user!.username,
                        heldById: req.user!.id
                    }
                });
            }
            if (targetStatus === 'BILLED' && remark) {
                updateData.billingRemark = remark.trim();
                updateData.billedBy = req.user!.username;
                updateData.billedAt = new Date();
            }

            return tx.order.update({
                where: { id: orderId },
                data: updateData,
                include: {
                    salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                    holds: { orderBy: { heldAt: 'asc' } }
                }
            });
        });
        emitToAll('order_updated', updated);
        res.json(updated);
    } catch (err: any) {
        if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
        if (err.code === 'P2034') return res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' });
        res.status(500).json({ error: String(err) });
    }
});
// ─── End Orders ────────────────────────────────────────────────────────────

io.use(async (socket, next) => {
    try {
        const token = socket.handshake.auth?.token;
        if (typeof token !== 'string') return next(new Error('Authentication required'));
        const user = await authenticateSession(prisma, token, JWT_SECRET);
        if (!user) return next(new Error('Invalid token'));
        socket.data.user = user;
        socket.data.expiresAt = (jwt.decode(token) as jwt.JwtPayload).exp! * 1000;
        next();
    } catch { next(new Error('Authentication is temporarily unavailable')); }
});
io.on('connection', (socket) => {
    socket.join(`user:${socket.data.user.id}`);
    const timer = setTimeout(() => {
        socket.emit('force_logout', { message: 'Your session has expired. Please log in again.' });
        socket.disconnect(true);
    }, Math.max(0, socket.data.expiresAt - Date.now()));
    timer.unref();
    socket.on('disconnect', () => clearTimeout(timer));
});

// Global error handler
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
    console.error('Unhandled error:', err);
    
    // Don't leak error details in production
    if (process.env.NODE_ENV === 'production') {
        res.status(500).json({ error: 'Internal server error' });
    } else {
        res.status(500).json({ error: err.message, stack: err.stack });
    }
});

// Handle 404 routes
app.use('*', (req: Request, res: Response) => {
    res.status(404).json({ error: 'Route not found' });
});

// Start server with proper error handling
async function startServer() {
    try {
        await initializeDatabase();
        
        httpServer.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
            console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
            console.log(`Health check: http://localhost:${PORT}/health`);
        });
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
}

startServer();
// Handle graceful shutdown
process.on("SIGINT", async () => {
    console.log('Received SIGINT, shutting down gracefully...');
    try {
        if (keepAliveInterval) {
            clearInterval(keepAliveInterval);
            console.log('Keep-alive interval cleared');
        }
        await prisma.$disconnect();
        console.log('Database disconnected');
        process.exit(0);
    } catch (err) {
        console.error('Error during shutdown:', err);
        process.exit(1);
    }
});

process.on("SIGTERM", async () => {
    console.log('Received SIGTERM, shutting down gracefully...');
    try {
        if (keepAliveInterval) {
            clearInterval(keepAliveInterval);
            console.log('Keep-alive interval cleared');
        }
        await prisma.$disconnect();
        console.log('Database disconnected');
        process.exit(0);
    } catch (err) {
        console.error('Error during shutdown:', err);
        process.exit(1);
    }
});

// Handle uncaught exceptions
process.on('uncaughtException', (err: Error) => {
    console.error('Uncaught Exception:', err);
    process.exit(1);
});

process.on('unhandledRejection', (reason: any, promise: Promise<any>) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
    process.exit(1);
});
