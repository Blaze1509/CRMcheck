# API inventory

Static registration inventory; order below is execution registration order. Express implicit HEAD reuses GET handlers; CORS handles preflight, wildcard 404 is middleware. No Router, nested mounts, computed routes, or dynamic registrations exist in inspected source. All registered legacy aliases remain included. No handler is verified through HTTP execution. Global sequence: JSON → cookie parser → no-store → CORS → route middleware in order below → handler → error middleware → wildcard 404. Express JSON/CORS failures may reach the global handler; per-handler early errors and uncaught async rejections must be characterized. `/socket.io/` Engine.IO transport is separately managed by Socket.IO, not an Express API registration.

## API-001: GET /live

- Module: live; handler: FN-d59518fa54a5; source: [backend/src/index.ts:486](../../backend/src/index.ts#L486).
- Middleware: none beyond globals.
- Authentication: No session middleware; inspect inline share/OTP credentials.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-001; DB sites: none direct (helper effects below); event sites: none direct.
- Helper calls: app.get, res.json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json({ status: 'ok' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
(_req: Request, res: Response) => res.json({ status: 'ok' })
```
- Proposed destinations: {"route":"src/routes/live.routes.ts","controller":"src/controllers/live.controller.ts","service":"src/services/live.service.ts"}.

## API-002: GET /health

- Module: health; handler: FN-6fe2f8b11cff; source: [backend/src/index.ts:489](../../backend/src/index.ts#L489).
- Middleware: none beyond globals.
- Authentication: No session middleware; inspect inline share/OTP credentials.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-002; DB sites: DB-e485bbb714d5; event sites: none direct.
- Helper calls: app.get, Date.now, withRetry, prisma.$queryRaw, res.json, new Date().toISOString, console.error, res.status(500).json, res.status. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json({ 
            status: "ok", 
            message: "Server and database are running",
            latency: `${latency}ms`,
            timestamp: new Date().toISOString()
        })
```
```ts
res.status(500).json({ 
            status: "error", 
            error: 'Database connection failed', 
            details: err.message,
            timestamp: new Date().toISOString()
        })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (_req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/health.routes.ts","controller":"src/controllers/health.controller.ts","service":"src/services/health.service.ts"}.

## API-003: GET /auth/rate-limit-status

- Module: auth; handler: FN-b1a22cb54dbe; source: [backend/src/index.ts:513](../../backend/src/index.ts#L513).
- Middleware: none beyond globals.
- Authentication: No session middleware; inspect inline share/OTP credentials.
- Request sources: req.query.action, req.query.identifier. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-003; DB sites: none direct (helper effects below); event sites: none direct.
- Helper calls: app.get, checkRateLimit, res.json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(check)
```
```ts
res.json({ isLocked: false, remainingAttempts: 5 })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
    const action = (req.query.action as string) || 'login';
    const identifier = (req.query.identifier as string) || 'device';

    try {
        const check = await checkRateLimit(prisma, action, identifier, req);
        res.json(check);
    } catch (err) {
        res.json({ isLocked: false, remainingAttempts: 5 });
    }
}
```
- Proposed destinations: {"route":"src/routes/auth.routes.ts","controller":"src/controllers/auth.controller.ts","service":"src/services/auth.service.ts"}.

## API-004: POST /auth/login

- Module: auth; handler: FN-286357046a7e; source: [backend/src/index.ts:526](../../backend/src/index.ts#L526).
- Middleware: none beyond globals.
- Authentication: No session middleware; inspect inline share/OTP credentials.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-464551db1935: user.role === 'COMPANY_BASED_ACCESS' && user.brandName.
- Validation: RULE-336aaf038a98: !username || !password.
- Business operation: OP-API-004; DB sites: DB-606b65cb2811; event sites: none direct.
- Helper calls: app.post, res.status(400).json, res.status, checkRateLimit, res.status(429).json, withRetry, prisma.user.findUnique, recordFailedAttempt, res.status(status).json, /^\$2[aby]\$\d{2}\$/.test, bcrypt.compare, console.error, resetRateLimit, credentialStamp, signToken, res.json, isTransientDatabaseConnectionError, res.setHeader, res.status(503).json, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Username and password are required' })
```
```ts
res.status(429).json({
            error: limitCheck.message,
            isLocked: true,
            retryAfterSeconds: limitCheck.retryAfterSeconds,
            lockedUntil: limitCheck.lockedUntil
        })
```
```ts
res.status(status).json({
                error: failResult.message,
                remainingAttempts: failResult.remainingAttempts,
                isLocked: failResult.isLocked,
                retryAfterSeconds: failResult.retryAfterSeconds,
                lockedUntil: failResult.lockedUntil
            })
```
```ts
res.status(status).json({
                error: failResult.message,
                remainingAttempts: failResult.remainingAttempts,
                isLocked: failResult.isLocked,
                retryAfterSeconds: failResult.retryAfterSeconds,
                lockedUntil: failResult.lockedUntil
            })
```
```ts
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
        })
```
```ts
res.setHeader('Retry-After', '3')
```
```ts
res.status(503).json({ error: 'Database connection is temporarily unavailable. Please try again.', retryable: true })
```
```ts
res.status(500).json({ error: 'Login failed' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/auth.routes.ts","controller":"src/controllers/auth.controller.ts","service":"src/services/auth.service.ts"}.

## API-005: GET /auth/me

- Module: auth; handler: FN-115abcbd2b41; source: [backend/src/index.ts:608](../../backend/src/index.ts#L608).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-005; DB sites: none direct (helper effects below); event sites: none direct.
- Helper calls: app.get, res.status(404).json, res.status, res.json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(404).json({ error: 'User not found' })
```
```ts
res.json(req.accountProfile)
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
(req: Request, res: Response) => {
    // authMiddleware has already validated the live account and fetched this public profile.
    if (!req.accountProfile) return res.status(404).json({ error: 'User not found' });
    res.json(req.accountProfile);
}
```
- Proposed destinations: {"route":"src/routes/auth.routes.ts","controller":"src/controllers/auth.controller.ts","service":"src/services/auth.service.ts"}.

## API-006: POST /auth/verify-secret

- Module: auth; handler: FN-df99bab95833; source: [backend/src/index.ts:614](../../backend/src/index.ts#L614).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-dda1167e996c: !secretPassword.
- Business operation: OP-API-006; DB sites: DB-53a8d027be01; event sites: none direct.
- Helper calls: app.post, res.status(400).json, res.status, res.status(401).json, checkRateLimit, res.status(429).json, prisma.user.findUnique, res.status(404).json, bcrypt.compare, recordFailedAttempt, res.status(status).json, resetRateLimit, res.json, console.error, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Secret password is required' })
```
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(429).json({
            error: limitCheck.message,
            isLocked: true,
            retryAfterSeconds: limitCheck.retryAfterSeconds,
            lockedUntil: limitCheck.lockedUntil
        })
```
```ts
res.status(404).json({ error: 'User not found' })
```
```ts
res.status(status).json({
                error: failResult.message,
                remainingAttempts: failResult.remainingAttempts,
                isLocked: failResult.isLocked,
                retryAfterSeconds: failResult.retryAfterSeconds,
                lockedUntil: failResult.lockedUntil
            })
```
```ts
res.json({ success: true, hasAccess: dbUser.role === 'HOST' })
```
```ts
res.status(500).json({ error: 'Failed to verify secret password' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/auth.routes.ts","controller":"src/controllers/auth.controller.ts","service":"src/services/auth.service.ts"}.

## API-007: POST /auth/special-admin-login

- Module: auth; handler: FN-19ef6abab59f; source: [backend/src/index.ts:671](../../backend/src/index.ts#L671).
- Middleware: none beyond globals.
- Authentication: No session middleware; inspect inline share/OTP credentials.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-2ba952425f8a: !username || !password.
- Business operation: OP-API-007; DB sites: none direct (helper effects below); event sites: none direct.
- Helper calls: app.post, res.status(400).json, res.status, checkRateLimit, res.status(429).json, res.status(503).json, resetRateLimit, signToken, credentialStamp, res.json, recordFailedAttempt, res.status(status).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Username and password are required' })
```
```ts
res.status(429).json({
            error: limitCheck.message,
            isLocked: true,
            retryAfterSeconds: limitCheck.retryAfterSeconds,
            lockedUntil: limitCheck.lockedUntil
        })
```
```ts
res.status(503).json({ error: 'Special administrator access is not configured' })
```
```ts
res.json({ 
            success: true,
            token,
            user: { 
                id: -1, 
                username: adminUsername, 
                role: 'SPECIAL_ADMIN' 
            } 
        })
```
```ts
res.status(status).json({
            error: failResult.message,
            remainingAttempts: failResult.remainingAttempts,
            isLocked: failResult.isLocked,
            retryAfterSeconds: failResult.retryAfterSeconds,
            lockedUntil: failResult.lockedUntil
        })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/auth.routes.ts","controller":"src/controllers/auth.controller.ts","service":"src/services/auth.service.ts"}.

## API-008: POST /auth/special-admin-verify-secret

- Module: auth; handler: FN-bdbc4ba637aa; source: [backend/src/index.ts:726](../../backend/src/index.ts#L726).
- Middleware: none beyond globals.
- Authentication: No session middleware; inspect inline share/OTP credentials.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-664f69d309e7: !secret.
- Business operation: OP-API-008; DB sites: none direct (helper effects below); event sites: none direct.
- Helper calls: app.post, res.status(400).json, res.status, checkRateLimit, res.status(429).json, resetRateLimit, res.json, recordFailedAttempt, res.status(status).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Secret is required' })
```
```ts
res.status(429).json({
            error: limitCheck.message,
            isLocked: true,
            retryAfterSeconds: limitCheck.retryAfterSeconds,
            lockedUntil: limitCheck.lockedUntil
        })
```
```ts
res.json({ success: true })
```
```ts
res.status(status).json({
            error: failResult.message,
            remainingAttempts: failResult.remainingAttempts,
            isLocked: failResult.isLocked,
            retryAfterSeconds: failResult.retryAfterSeconds,
            lockedUntil: failResult.lockedUntil
        })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
    
    const adminSecret = process.env.SPECIAL_ADMIN_SECRET || "[REDACTED_DEFAULT]";
    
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
}
```
- Proposed destinations: {"route":"src/routes/auth.routes.ts","controller":"src/controllers/auth.controller.ts","service":"src/services/auth.service.ts"}.

## API-009: POST /auth/special-admin-request-otp

- Module: auth; handler: FN-ec4bdafa0ad6; source: [backend/src/index.ts:762](../../backend/src/index.ts#L762).
- Middleware: none beyond globals.
- Authentication: No session middleware; inspect inline share/OTP credentials.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-971f1b7dfcc5: !email || !secret; RULE-5cfffe9f9ea1: email !== adminEmail.
- Business operation: OP-API-009; DB sites: none direct (helper effects below); event sites: none direct.
- Helper calls: app.post, res.status(400).json, res.status, res.status(401).json, generateOTP, crypto.randomBytes(32).toString, crypto.randomBytes, Date.now, otpCache.set, emailTransporter.sendMail, res.json, console.error, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Email and secret are required' })
```
```ts
res.status(401).json({ error: 'Invalid secret' })
```
```ts
res.status(400).json({ error: 'Email does not match admin email' })
```
```ts
res.json({ success: true, token, message: 'OTP sent to your email' })
```
```ts
res.status(500).json({ error: 'Failed to send OTP' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
    const { email, secret } = req.body as { email: string; secret: string };
    
    if (!email || !secret) {
        return res.status(400).json({ error: 'Email and secret are required' });
    }
    
    const adminSecret = process.env.SPECIAL_ADMIN_SECRET || "[REDACTED_DEFAULT]";
    const adminEmail = process.env.SPECIAL_ADMIN_EMAIL || "[REDACTED_DEFAULT]";
    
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
}
```
- Proposed destinations: {"route":"src/routes/auth.routes.ts","controller":"src/controllers/auth.controller.ts","service":"src/services/auth.service.ts"}.

## API-010: POST /auth/special-admin-verify-otp

- Module: auth; handler: FN-3ec4a481336a; source: [backend/src/index.ts:821](../../backend/src/index.ts#L821).
- Middleware: none beyond globals.
- Authentication: No session middleware; inspect inline share/OTP credentials.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-4344e9a286f6: !email || !otp || !token; RULE-893bb164c22c: !otpData || otpData.type !== 'special_admin'; RULE-8d6db4e15a5b: otpData.expiresAt < Date.now(); RULE-f896b59b63c6: otpData.used.
- Business operation: OP-API-010; DB sites: none direct (helper effects below); event sites: none direct.
- Helper calls: app.post, res.status(400).json, res.status, checkRateLimit, res.status(429).json, otpCache.get, Date.now, otpCache.delete, recordFailedAttempt, res.status(status).json, resetRateLimit, otpCache.set, res.json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Email, OTP, and token are required' })
```
```ts
res.status(429).json({
            error: limitCheck.message,
            isLocked: true,
            retryAfterSeconds: limitCheck.retryAfterSeconds,
            lockedUntil: limitCheck.lockedUntil
        })
```
```ts
res.status(400).json({ error: 'Invalid or expired OTP token' })
```
```ts
res.status(400).json({ error: 'OTP has expired' })
```
```ts
res.status(400).json({ error: 'OTP already used' })
```
```ts
res.status(status).json({
            error: failResult.message || 'Invalid OTP',
            remainingAttempts: failResult.remainingAttempts,
            isLocked: failResult.isLocked,
            retryAfterSeconds: failResult.retryAfterSeconds,
            lockedUntil: failResult.lockedUntil
        })
```
```ts
res.json({ success: true, message: 'OTP verified successfully' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/auth.routes.ts","controller":"src/controllers/auth.controller.ts","service":"src/services/auth.service.ts"}.

## API-011: POST /auth/special-admin-update-credentials

- Module: auth; handler: FN-e4f5ee4ef116; source: [backend/src/index.ts:873](../../backend/src/index.ts#L873).
- Middleware: none beyond globals.
- Authentication: No session middleware; inspect inline share/OTP credentials.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-bcfd9c9d48fb: !email || !otp || !token; RULE-18c336a2e594: !newUsername && !newPassword; RULE-a1409c0a7d4f: !otpData || otpData.type !== 'special_admin'; RULE-7858669b2383: otpData.expiresAt < Date.now(); RULE-3931b900ce9c: otpData.used; RULE-f99bbff83d6e: !otpData.verified; RULE-3f149d1a75d7: otpData.email !== email || otpData.otp !== otp.
- Business operation: OP-API-011; DB sites: none direct (helper effects below); event sites: none direct.
- Helper calls: app.post, res.status(400).json, res.status, otpCache.get, Date.now, otpCache.delete, res.json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Email, OTP, and token are required' })
```
```ts
res.status(400).json({ error: 'At least one of username or password must be provided' })
```
```ts
res.status(400).json({ error: 'Invalid or expired OTP token' })
```
```ts
res.status(400).json({ error: 'OTP has expired' })
```
```ts
res.status(400).json({ error: 'OTP already used' })
```
```ts
res.status(400).json({ error: 'OTP not verified' })
```
```ts
res.status(400).json({ error: 'Invalid OTP' })
```
```ts
res.json({ 
        success: true, 
        message: 'Credentials updated successfully. Please contact system administrator to update environment variables.',
        newUsername: newUsername || process.env.SPECIAL_ADMIN_USERNAME,
        newPassword: newPassword ? '********' : undefined
    })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/auth.routes.ts","controller":"src/controllers/auth.controller.ts","service":"src/services/auth.service.ts"}.

## API-012: POST /auth/forgot-password

- Module: auth; handler: FN-08b9f7ccc9b3; source: [backend/src/index.ts:926](../../backend/src/index.ts#L926).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-43fb25662e80: dbUser.role !== 'HOST'.
- Validation: RULE-125049053184: !email; RULE-fa14a5671d7e: dbUser.email !== email.
- Business operation: OP-API-012; DB sites: DB-7bd5ab751274; event sites: none direct.
- Helper calls: app.post, res.status(400).json, res.status, res.status(401).json, prisma.user.findUnique, res.status(404).json, console.log, res.status(403).json, generateOTP, crypto.randomBytes(32).toString, crypto.randomBytes, Date.now, otpCache.set, Promise.race, sendOTPEmail, setTimeout, reject, res.json, console.error, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Email is required' })
```
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(404).json({ error: 'User not found' })
```
```ts
res.status(400).json({ error: `Email does not match your account. Your registered email is: ${dbUser.email}` })
```
```ts
res.status(403).json({ error: 'Only HOST users can reset secret password' })
```
```ts
res.json({ success: true, token, message: 'OTP sent to your email address' })
```
```ts
res.json({ 
                success: true, 
                token, 
                message: `OTP generated: ${otp}. Email delivery failed, please use this OTP directly.`,
                fallback: true,
                otp: otp // Temporary fallback - remove in production
            })
```
```ts
res.status(500).json({ error: 'Failed to process forgot password request' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/auth.routes.ts","controller":"src/controllers/auth.controller.ts","service":"src/services/auth.service.ts"}.

## API-013: POST /auth/verify-otp

- Module: auth; handler: FN-52b471319205; source: [backend/src/index.ts:1007](../../backend/src/index.ts#L1007).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-eaac25ba4877: !email || !otp || !token; RULE-116bb91eb7c4: !dbUser || dbUser.email !== email; RULE-32ce1729fc44: !otpData; RULE-b8d3e4465c20: otpData.expiresAt < Date.now(); RULE-7db5842be4f3: otpData.used; RULE-7c520680554d: otpData.email !== email || otpData.otp !== otp.
- Business operation: OP-API-013; DB sites: DB-da9327edb88a; event sites: none direct.
- Helper calls: app.post, console.log, token?.substring, res.status(400).json, res.status, res.status(401).json, prisma.user.findUnique, otpCache.get, Date.now, otpCache.delete, otpCache.set, res.json, console.error, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Email, OTP, and token are required' })
```
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(400).json({ error: 'Invalid email' })
```
```ts
res.status(400).json({ error: 'Invalid or expired OTP token' })
```
```ts
res.status(400).json({ error: 'OTP has expired' })
```
```ts
res.status(400).json({ error: 'OTP already used' })
```
```ts
res.status(400).json({ error: 'Invalid OTP code' })
```
```ts
res.json({ success: true, message: 'OTP verified successfully' })
```
```ts
res.status(500).json({ error: 'Failed to verify OTP' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/auth.routes.ts","controller":"src/controllers/auth.controller.ts","service":"src/services/auth.service.ts"}.

## API-014: POST /auth/reset-password

- Module: auth; handler: FN-3f997dfe8be6; source: [backend/src/index.ts:1071](../../backend/src/index.ts#L1071).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-d4bb50c18ff4: dbUser.role !== 'HOST'.
- Validation: RULE-1ef988b882a5: !email || !otp || !token || !newPassword; RULE-b1f0f2cc61e2: newPassword.length < 6; RULE-b27731ea691d: !dbUser || dbUser.email !== email; RULE-c9d170ace8d0: !otpData; RULE-137cf491ef64: otpData.expiresAt < Date.now(); RULE-26eb23f7eec5: otpData.used; RULE-16ed6986df5d: !otpData.verified; RULE-c583278a515c: otpData.email !== email || otpData.otp !== otp.
- Business operation: OP-API-014; DB sites: DB-5a7872dbf257, DB-9d29e4b0337a; event sites: none direct.
- Helper calls: app.post, res.status(400).json, res.status, res.status(401).json, prisma.user.findUnique, res.status(403).json, otpCache.get, Date.now, otpCache.delete, prisma.user.update, bcrypt.hash, res.json, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'All fields are required' })
```
```ts
res.status(400).json({ error: 'Secret password must be at least 6 characters long' })
```
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(400).json({ error: 'Invalid email' })
```
```ts
res.status(403).json({ error: 'Only HOST users can reset secret password' })
```
```ts
res.status(400).json({ error: 'Invalid or expired OTP token' })
```
```ts
res.status(400).json({ error: 'OTP has expired' })
```
```ts
res.status(400).json({ error: 'OTP already used' })
```
```ts
res.status(400).json({ error: 'OTP not verified. Please verify OTP first.' })
```
```ts
res.status(400).json({ error: 'Invalid OTP' })
```
```ts
res.json({ success: true, message: 'Secret password reset successfully' })
```
```ts
res.status(500).json({ error: 'Failed to reset secret password' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/auth.routes.ts","controller":"src/controllers/auth.controller.ts","service":"src/services/auth.service.ts"}.

## API-015: GET /users

- Module: users; handler: FN-8713d06943cb; source: [backend/src/index.ts:1147](../../backend/src/index.ts#L1147).
- Middleware: authMiddleware → requireRole(['HOST', 'ADMIN', 'SPECIAL_ADMIN', 'SALES_ADMIN', 'ACCOUNTANT']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-aa1c4994f111: requireRole(['HOST', 'ADMIN', 'SPECIAL_ADMIN', 'SALES_ADMIN', 'ACCOUNTANT']).
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-015; DB sites: DB-7f12ade15254; event sites: none direct.
- Helper calls: app.get, requireRole, prisma.user.findMany, res.json, res.status(500).json, res.status, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(users)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (_req: Request, res: Response) => {
    try {
        const users = await prisma.user.findMany({ 
            select: { id: true, username: true, email: true, phone: true, role: true, brandName: true, createdAt: true } 
        });
        res.json(users);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
}
```
- Proposed destinations: {"route":"src/routes/users.routes.ts","controller":"src/controllers/users.controller.ts","service":"src/services/users.service.ts"}.

## API-016: POST /users

- Module: users; handler: FN-0ed9faf6594e; source: [backend/src/index.ts:1159](../../backend/src/index.ts#L1159).
- Middleware: authMiddleware → requireRole(['HOST', 'SPECIAL_ADMIN']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-b7bb33629700: requireRole(['HOST', 'SPECIAL_ADMIN']).
- Validation: RULE-cf6c293b8bb5: !username || !password || !email || !phone || !role; RULE-a633ebdc5222: !['HOST', 'ADMIN', 'ENGINEER', 'SALES_EXECUTIVE', 'ACCOUNTANT', 'COMPANY_PAYROLL', 'TALLY_CALLER', 'SALES_ADMIN', 'COMPANY_BASED_ACCESS'].includes(role); RULE-e23356b64cae: role === 'COMPANY_BASED_ACCESS'; RULE-120c335776bd: !brandName || !brandName.trim(); RULE-7ed76a1bc5e7: !brand; RULE-89e6625552b0: err.code === 'P2002'.
- Business operation: OP-API-016; DB sites: DB-06ed821bf80c, DB-193abc5b820f; event sites: EVENT-005.
- Helper calls: app.post, requireRole, res.status(400).json, res.status, ['HOST', 'ADMIN', 'ENGINEER', 'SALES_EXECUTIVE', 'ACCOUNTANT', 'COMPANY_PAYROLL', 'TALLY_CALLER', 'SALES_ADMIN', 'COMPANY_BASED_ACCESS'].includes, brandName.trim, prisma.brand.findFirst, bcrypt.hash, prisma.user.create, brandName!.trim, emitToAll, res.status(201).json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: "username, password, email, phone, and role are required" })
```
```ts
res.status(400).json({ error: "Invalid role" })
```
```ts
res.status(400).json({ error: 'brandName is required for COMPANY_BASED_ACCESS role' })
```
```ts
res.status(400).json({ error: 'Invalid or inactive brand name' })
```
```ts
res.status(201).json(userResponse)
```
```ts
res.status(400).json({ error: 'Username, email, or phone already exists' })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
        const hashedSecretPassword = await bcrypt.hash(secretPassword || '[REDACTED_DEFAULT_SECRET]', 10);
        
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
}
```
- Proposed destinations: {"route":"src/routes/users.routes.ts","controller":"src/controllers/users.controller.ts","service":"src/services/users.service.ts"}.

## API-017: PUT /users/:id

- Module: users; handler: FN-1b2b501bb5a3; source: [backend/src/index.ts:1207](../../backend/src/index.ts#L1207).
- Middleware: authMiddleware → requireRole(['HOST', 'SPECIAL_ADMIN']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-71bbb8970ae0: requireRole(['HOST', 'SPECIAL_ADMIN']); RULE-81f3c5f981d6: role === 'HOST' && currentUser.role !== 'HOST'; RULE-23fa5e09d4ad: role !== 'HOST' && currentUser.role === 'HOST'; RULE-0651456c24db: updateBrandName !== undefined && currentUser.role === 'COMPANY_BASED_ACCESS'.
- Validation: RULE-1d93403ab4d2: role && ['HOST', 'ADMIN', 'ENGINEER', 'SALES_EXECUTIVE', 'ACCOUNTANT', 'COMPANY_PAYROLL', 'TALLY_CALLER', 'SALES_ADMIN', 'COMPANY_BASED_ACCESS'].includes(role); RULE-c968efb102a7: role === 'COMPANY_BASED_ACCESS'; RULE-8a49fc3a69c6: !bn; RULE-1c131f36d1b2: !brand; RULE-a5a179d8b946: !bn; RULE-1e0ffa4dc509: !brand; RULE-8ac884fe36c9: err.code === 'P2002'.
- Business operation: OP-API-017; DB sites: DB-4490219a32f5, DB-4f0a62f9745a, DB-144cce60ade4, DB-cb4647a64846; event sites: EVENT-006.
- Helper calls: app.put, requireRole, parseInt, prisma.user.findUnique, res.status(404).json, res.status, bcrypt.hash, ['HOST', 'ADMIN', 'ENGINEER', 'SALES_EXECUTIVE', 'ACCOUNTANT', 'COMPANY_PAYROLL', 'TALLY_CALLER', 'SALES_ADMIN', 'COMPANY_BASED_ACCESS'].includes, updateBrandName?.trim, res.status(400).json, prisma.brand.findFirst, updateBrandName.trim, prisma.user.update, revokeSockets, emitToAll, res.json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(404).json({ error: 'User not found' })
```
```ts
res.status(400).json({ error: 'brandName is required for COMPANY_BASED_ACCESS role' })
```
```ts
res.status(400).json({ error: 'Invalid or inactive brand name' })
```
```ts
res.status(400).json({ error: 'brandName is required for COMPANY_BASED_ACCESS role' })
```
```ts
res.status(400).json({ error: 'Invalid or inactive brand name' })
```
```ts
res.json(user)
```
```ts
res.status(400).json({ error: 'Username, email, or phone already exists' })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
                updateData.secretPassword = await bcrypt.hash(secretPassword || '[REDACTED_DEFAULT_SECRET]', 10);
            } else if (role !== 'HOST' && currentUser.role === 'HOST') {
                updateData.secretPassword = await bcrypt.hash('[REDACTED_DEFAULT_SECRET]', 10);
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
}
```
- Proposed destinations: {"route":"src/routes/users.routes.ts","controller":"src/controllers/users.controller.ts","service":"src/services/users.service.ts"}.

## API-018: DELETE /users/:id

- Module: users; handler: FN-4659452b31a1; source: [backend/src/index.ts:1288](../../backend/src/index.ts#L1288).
- Middleware: authMiddleware → requireRole(['HOST', 'SPECIAL_ADMIN']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-e5bf7323a48b: requireRole(['HOST', 'SPECIAL_ADMIN']).
- Validation: RULE-98075d6687d0: !Number.isSafeInteger(userId) || userId < 1.
- Business operation: OP-API-018; DB sites: DB-eef87d4c16c9, DB-304bc225ea14, DB-c794b8306a43, DB-61bd7b663308, DB-b3e48a119eab, DB-a6a19a99ea35; event sites: EVENT-007, EVENT-008.
- Helper calls: app.delete, requireRole, Number, Number.isSafeInteger, res.status(400).json, res.status, serializable, tx.user.findUnique, tx.call.findMany, tx.call.updateMany, Promise.all, tx.deletionHistory.count, tx.serviceDeletionHistory.count, tx.user.delete, revokeSockets, emitToAll, res.json, res.status(error.status).json, res.status(409).json, console.error, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Invalid user ID' })
```
```ts
res.json({ success: true })
```
```ts
res.status(error.status).json({ error: error.message })
```
```ts
res.status(409).json({ error: 'This user has historical records and cannot be deleted' })
```
```ts
res.status(500).json({ error: 'Failed to delete user' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/users.routes.ts","controller":"src/controllers/users.controller.ts","service":"src/services/users.service.ts"}.

## API-019: GET /calls

- Module: calls; handler: FN-8e8d03863ed1; source: [backend/src/index.ts:1322](../../backend/src/index.ts#L1322).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-019; DB sites: DB-a8b36765c6be; event sites: none direct.
- Helper calls: app.get, Object.keys, prisma.call.findMany, res.json, res.status(500).json, res.status, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(calls)
```
```ts
res.status(500).json({ error: 'Failed to fetch calls', details: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/calls.routes.ts","controller":"src/controllers/calls.controller.ts","service":"src/services/calls.service.ts"}.

## API-020: POST /calls

- Module: calls; handler: FN-89314a65657d; source: [backend/src/index.ts:1347](../../backend/src/index.ts#L1347).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-ce207d4aebe7: !customerName || !phone || !address || !problem || !category.
- Business operation: OP-API-020; DB sites: none direct (helper effects below); event sites: EVENT-009.
- Helper calls: app.post, res.status(400).json, res.status, createCallWithCustomer, emitToAll, res.status(201).json, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Customer name, phone, address, problem, and category are required' })
```
```ts
res.status(201).json(call)
```
```ts
res.status(500).json({ error: 'Failed to create call' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/calls.routes.ts","controller":"src/controllers/calls.controller.ts","service":"src/services/calls.service.ts"}.

## API-021: PUT /calls/:id

- Module: calls; handler: FN-7515a5dca6aa; source: [backend/src/index.ts:1388](../../backend/src/index.ts#L1388).
- Middleware: authMiddleware → requireRole(['HOST', 'ADMIN']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-bcf23a2152f7: requireRole(['HOST', 'ADMIN']); RULE-b537997588ac: assignedTo !== undefined.
- Validation: RULE-f9bed15d6356: isNaN(callId); RULE-1b8557c6ced0: existingCall.status === 'COMPLETED'.
- Business operation: OP-API-021; DB sites: DB-16f9de851ecd, DB-28f53a801b71; event sites: EVENT-010.
- Helper calls: app.put, requireRole, parseInt, isNaN, res.status(400).json, res.status, prisma.call.findUnique, res.status(404).json, prisma.call.update, emitToAll, res.json, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Invalid call ID' })
```
```ts
res.status(404).json({ error: 'Call not found' })
```
```ts
res.status(400).json({ error: 'Cannot edit completed calls' })
```
```ts
res.json(call)
```
```ts
res.status(500).json({ error: 'Failed to update call' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/calls.routes.ts","controller":"src/controllers/calls.controller.ts","service":"src/services/calls.service.ts"}.

## API-022: POST /calls/:id/assign

- Module: calls; handler: FN-c4fa6b41b009; source: [backend/src/index.ts:1440](../../backend/src/index.ts#L1440).
- Middleware: authMiddleware → requireRole(['HOST', 'ADMIN']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-58553ecdb453: requireRole(['HOST', 'ADMIN']).
- Validation: RULE-481f66d83e92: !assignee; RULE-10233c810788: existingCall.status === 'COMPLETED'.
- Business operation: OP-API-022; DB sites: DB-e7bc964b1471, DB-6ac2b57976fa; event sites: EVENT-011.
- Helper calls: app.post, requireRole, parseInt, res.status(400).json, res.status, prisma.call.findUnique, res.status(404).json, prisma.call.update, emitToAll, res.json, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Assignee is required' })
```
```ts
res.status(404).json({ error: 'Call not found' })
```
```ts
res.status(400).json({ error: 'Cannot assign a completed call' })
```
```ts
res.json(call)
```
```ts
res.status(500).json({ error: 'Failed to assign call' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/calls.routes.ts","controller":"src/controllers/calls.controller.ts","service":"src/services/calls.service.ts"}.

## API-023: POST /calls/:id/complete

- Module: calls; handler: FN-9188f2766478; source: [backend/src/index.ts:1480](../../backend/src/index.ts#L1480).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-023; DB sites: DB-bc61fee706be, DB-05f90700b89d; event sites: EVENT-012.
- Helper calls: app.post, parseInt, prisma.call.findUnique, res.status(404).json, res.status, ['HOST', 'ADMIN'].includes, res.status(403).json, prisma.call.update, emitToAll, res.json, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(404).json({ error: 'Call not found' })
```
```ts
res.status(403).json({ error: 'Cannot complete this call' })
```
```ts
res.json(updatedCall)
```
```ts
res.status(500).json({ error: 'Failed to complete call' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/calls.routes.ts","controller":"src/controllers/calls.controller.ts","service":"src/services/calls.service.ts"}.

## API-024: POST /calls/:id/visited

- Module: calls; handler: FN-49693d374033; source: [backend/src/index.ts:1525](../../backend/src/index.ts#L1525).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-ee1a0cb8103f: !visitedRemark || !visitedRemark.trim().
- Business operation: OP-API-024; DB sites: DB-da4a6e8a202e, DB-4766725805da; event sites: EVENT-013.
- Helper calls: app.post, parseInt, visitedRemark.trim, res.status(400).json, res.status, prisma.call.findUnique, res.status(404).json, ['HOST', 'ADMIN'].includes, res.status(403).json, new Date().toLocaleString, prisma.call.update, emitToAll, res.json, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Visited remark is required' })
```
```ts
res.status(404).json({ error: 'Call not found' })
```
```ts
res.status(403).json({ error: 'Cannot mark this call as visited' })
```
```ts
res.json(updatedCall)
```
```ts
res.status(500).json({ error: 'Failed to mark call as visited' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/calls.routes.ts","controller":"src/controllers/calls.controller.ts","service":"src/services/calls.service.ts"}.

## API-025: GET /calls/dc

- Module: calls; handler: FN-437b25862067; source: [backend/src/index.ts:1580](../../backend/src/index.ts#L1580).
- Middleware: authMiddleware → requireRole(['HOST', 'ADMIN']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.query. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-518471b71617: requireRole(['HOST', 'ADMIN']).
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-025; DB sites: DB-d1a3fe3da982; event sites: none direct.
- Helper calls: app.get, requireRole, prisma.call.findMany, res.json, res.status(500).json, res.status. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(dcCalls)
```
```ts
res.status(500).json({ error: 'Failed to fetch DC calls' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/calls.routes.ts","controller":"src/controllers/calls.controller.ts","service":"src/services/calls.service.ts"}.

## API-026: POST /calls/:id/complete-dc

- Module: calls; handler: FN-05d5115bc627; source: [backend/src/index.ts:1603](../../backend/src/index.ts#L1603).
- Middleware: authMiddleware → requireRole(['HOST', 'ADMIN']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-8a4b2d68ef5f: requireRole(['HOST', 'ADMIN']).
- Validation: RULE-7a1e3e3d6555: !call.dcRequired; RULE-9b53e6bf513f: call.dcStatus === 'COMPLETED'.
- Business operation: OP-API-026; DB sites: DB-86dd26008e81, DB-32bf943fb4b4; event sites: EVENT-014.
- Helper calls: app.post, requireRole, parseInt, prisma.call.findUnique, res.status(404).json, res.status, res.status(400).json, prisma.call.update, emitToAll, res.json, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(404).json({ error: 'Call not found' })
```
```ts
res.status(400).json({ error: 'This call does not require DC' })
```
```ts
res.status(400).json({ error: 'DC already completed' })
```
```ts
res.json(updatedCall)
```
```ts
res.status(500).json({ error: 'Failed to complete DC' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/calls.routes.ts","controller":"src/controllers/calls.controller.ts","service":"src/services/calls.service.ts"}.

## API-027: POST /calls/check-duplicate

- Module: calls; handler: FN-de222adff599; source: [backend/src/index.ts:1638](../../backend/src/index.ts#L1638).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-daa7ade16edc: !phone || !category.
- Business operation: OP-API-027; DB sites: DB-1364b8a59201; event sites: none direct.
- Helper calls: app.post, res.status(400).json, res.status, prisma.call.findFirst, res.json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Phone and category are required' })
```
```ts
res.json({ duplicate: !!existingCall, existingCall })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/calls.routes.ts","controller":"src/controllers/calls.controller.ts","service":"src/services/calls.service.ts"}.

## API-028: PUT /calls/:id/increment

- Module: calls; handler: FN-8f7d1aa16885; source: [backend/src/index.ts:1673](../../backend/src/index.ts#L1673).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-5667e39cbf69: call.createdBy && call.createdBy !== user?.username; RULE-ef0b8a7e44b5: call.assignedTo && call.assignedTo !== user?.username.
- Validation: RULE-c056b9bb03fb: !Number.isSafeInteger(callId) || callId < 1.
- Business operation: OP-API-028; DB sites: DB-8670eda3c27d, DB-efccc6a7a729, DB-94e2dc258de3; event sites: EVENT-015, EVENT-016.
- Helper calls: app.put, Number, Number.isSafeInteger, res.status(400).json, res.status, prisma.call.update, emitToAll, notificationUsers.add, prisma.user.findMany, admins.forEach, call.visitedRemark?.split, Array.from(notificationUsers).map, Array.from, prisma.notification.createMany, notifications.forEach, console.error, res.json, res.status(404).json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Invalid call ID' })
```
```ts
res.json(updatedCall)
```
```ts
res.status(404).json({ error: 'Call not found' })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/calls.routes.ts","controller":"src/controllers/calls.controller.ts","service":"src/services/calls.service.ts"}.

## API-029: GET /customers/:id/history

- Module: customers; handler: FN-42c7cef94c82; source: [backend/src/index.ts:1752](../../backend/src/index.ts#L1752).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.query. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-029; DB sites: none direct (helper effects below); event sites: none direct.
- Helper calls: app.get, res.json, customerHistory, res.status(error.status).json, res.status, console.error, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(await customerHistory(prisma, req.user!, req.params.id, req.query))
```
```ts
res.status(error.status).json({ error: error.message })
```
```ts
res.status(500).json({ error: 'Failed to fetch customer history' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
    try {
        res.json(await customerHistory(prisma, req.user!, req.params.id, req.query));
    } catch (error) {
        if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
        console.error('Customer history failed:', error);
        res.status(500).json({ error: 'Failed to fetch customer history' });
    }
}
```
- Proposed destinations: {"route":"src/routes/customers.routes.ts","controller":"src/controllers/customers.controller.ts","service":"src/services/customers.service.ts"}.

## API-030: GET /customers

- Module: customers; handler: FN-a20d222638ee; source: [backend/src/index.ts:1762](../../backend/src/index.ts#L1762).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-030; DB sites: DB-92e8e389c3f5; event sites: none direct.
- Helper calls: app.get, prisma.customer.findMany, res.json, res.status(500).json, res.status, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(customers)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (_req: Request, res: Response) => {
    try {
        const customers = await prisma.customer.findMany({ orderBy: { createdAt: 'desc' } });
        res.json(customers);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
}
```
- Proposed destinations: {"route":"src/routes/customers.routes.ts","controller":"src/controllers/customers.controller.ts","service":"src/services/customers.service.ts"}.

## API-031: GET /customers/phone/:phone

- Module: customers; handler: FN-38abd84ccb98; source: [backend/src/index.ts:1771](../../backend/src/index.ts#L1771).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.phone. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-f98c098bc8b2: !phone.
- Business operation: OP-API-031; DB sites: DB-e78d8ed93e7c; event sites: none direct.
- Helper calls: app.get, res.status(400).json, res.status, prisma.customer.findUnique, res.status(404).json, res.json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'phone is required' })
```
```ts
res.status(404).json({ error: 'Not found' })
```
```ts
res.json(customer)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
    const phone = req.params.phone;
    if (!phone) return res.status(400).json({ error: 'phone is required' });
    try {
        const customer = await prisma.customer.findUnique({ where: { phone: phone as string } });
        if (!customer) return res.status(404).json({ error: 'Not found' });
        res.json(customer);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
}
```
- Proposed destinations: {"route":"src/routes/customers.routes.ts","controller":"src/controllers/customers.controller.ts","service":"src/services/customers.service.ts"}.

## API-032: GET /carry-in-customers/phone/:phone

- Module: carry-in-customers; handler: FN-3451b88e14a6; source: [backend/src/index.ts:1783](../../backend/src/index.ts#L1783).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.phone. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-13b40b320697: !phone.
- Business operation: OP-API-032; DB sites: DB-6164005143c2; event sites: none direct.
- Helper calls: app.get, res.status(400).json, res.status, prisma.customer.findUnique, res.status(404).json, res.json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'phone is required' })
```
```ts
res.status(404).json({ error: 'Not found' })
```
```ts
res.json(customer)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
    const phone = req.params.phone;
    if (!phone) return res.status(400).json({ error: 'phone is required' });
    try {
        const customer = await prisma.customer.findUnique({ where: { phone: phone as string } });
        if (!customer) return res.status(404).json({ error: 'Not found' });
        res.json(customer);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
}
```
- Proposed destinations: {"route":"src/routes/carry-in-customers.routes.ts","controller":"src/controllers/carry-in-customers.controller.ts","service":"src/services/carry-in-customers.service.ts"}.

## API-033: GET /customers/analytics

- Module: customers; handler: FN-71aceb680856; source: [backend/src/index.ts:1795](../../backend/src/index.ts#L1795).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-ed26bfe32680: requireRole(['HOST']).
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-033; DB sites: DB-a33a02816797; event sites: none direct.
- Helper calls: app.get, requireRole, prisma.customer.findMany, res.json, res.status(500).json, res.status, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(customers)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (_req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/customers.routes.ts","controller":"src/controllers/customers.controller.ts","service":"src/services/customers.service.ts"}.

## API-034: GET /customers/directory

- Module: customers; handler: FN-fbd27e792368; source: [backend/src/index.ts:1820](../../backend/src/index.ts#L1820).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-034; DB sites: DB-b996023223c9; event sites: none direct.
- Helper calls: app.get, prisma.customer.findMany, res.json, res.status(500).json, res.status, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(customers)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (_req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/customers.routes.ts","controller":"src/controllers/customers.controller.ts","service":"src/services/customers.service.ts"}.

## API-035: PUT /customers/:id

- Module: customers; handler: FN-6bf09e5896df; source: [backend/src/index.ts:1843](../../backend/src/index.ts#L1843).
- Middleware: authMiddleware → requireRole(['HOST', 'ADMIN']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-a5cd9bdb8278: requireRole(['HOST', 'ADMIN']).
- Validation: RULE-6de0932b4742: isNaN(customerId); RULE-609c13ce3df6: err.code === 'P2002'.
- Business operation: OP-API-035; DB sites: DB-ce47c4bde6a4; event sites: EVENT-017.
- Helper calls: app.put, requireRole, parseInt, isNaN, res.status(400).json, res.status, prisma.customer.update, emitToAll, res.json, res.status(404).json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Invalid customer ID' })
```
```ts
res.json(customer)
```
```ts
res.status(400).json({ error: 'Phone number already exists' })
```
```ts
res.status(404).json({ error: 'Customer not found' })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/customers.routes.ts","controller":"src/controllers/customers.controller.ts","service":"src/services/customers.service.ts"}.

## API-036: GET /analytics/engineers

- Module: analytics; handler: FN-b88cc86a0fed; source: [backend/src/index.ts:1882](../../backend/src/index.ts#L1882).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.query.days. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-cd7154425aa7: requireRole(['HOST']).
- Validation: RULE-b02ea3335f16: days !== undefined && days !== 'all'; RULE-43804be62829: typeof days !== 'string' || !/^\d+$/.test(days) || Number(days) < 1 || Number(days) > 36500; RULE-01e72274ecd9: error instanceof InputError.
- Business operation: OP-API-036; DB sites: DB-4705c6126f7b; event sites: none direct.
- Helper calls: app.get, requireRole, /^\d+$/.test, Number, Date.now, prisma.$queryRaw, engineerAnalyticsQuery, res.json, rows.map, Math.round, res.status(400).json, res.status, console.error, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(rows.map(row => ({ ...row, pending: row.totalAssigned - row.completed,
            completionRate: row.totalAssigned ? Math.round(row.completed / row.totalAssigned * 100) : 0 })))
```
```ts
res.status(400).json({ error: error.message })
```
```ts
res.status(500).json({ error: 'Failed to fetch engineer analytics' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/analytics.routes.ts","controller":"src/controllers/analytics.controller.ts","service":"src/services/analytics.service.ts"}.

## API-037: GET /analytics/deletion-history

- Module: analytics; handler: FN-7cb6a6304a4b; source: [backend/src/index.ts:1903](../../backend/src/index.ts#L1903).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-020df696e300: requireRole(['HOST']).
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-037; DB sites: DB-5f8c5506b0a5; event sites: none direct.
- Helper calls: app.get, requireRole, prisma.deletionHistory.findMany, res.json, res.status(500).json, res.status, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(history)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (_req: Request, res: Response) => {
    try {
        const history = await prisma.deletionHistory.findMany({
            orderBy: { deletedAt: 'desc' },
            take: 30
        });
        res.json(history);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
}
```
- Proposed destinations: {"route":"src/routes/analytics.routes.ts","controller":"src/controllers/analytics.controller.ts","service":"src/services/analytics.service.ts"}.

## API-038: GET /analytics/service-deletion-history

- Module: analytics; handler: FN-5eb7de07b17f; source: [backend/src/index.ts:1916](../../backend/src/index.ts#L1916).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-5d790850da63: requireRole(['HOST']).
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-038; DB sites: DB-ca0b84cf9c44; event sites: none direct.
- Helper calls: app.get, requireRole, prisma.serviceDeletionHistory.findMany, res.json, res.status(500).json, res.status, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(history)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (_req: Request, res: Response) => {
    try {
        const history = await prisma.serviceDeletionHistory.findMany({
            orderBy: { deletedAt: 'desc' },
            take: 30
        });
        res.json(history);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
}
```
- Proposed destinations: {"route":"src/routes/analytics.routes.ts","controller":"src/controllers/analytics.controller.ts","service":"src/services/analytics.service.ts"}.

## API-039: POST /calls/bulk-delete

- Module: calls; handler: FN-6b122ff6feab; source: [backend/src/index.ts:1929](../../backend/src/index.ts#L1929).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-3df91e4dc5f1: requireRole(['HOST']).
- Validation: RULE-19221b484790: !callIds || !Array.isArray(callIds) || callIds.length === 0; RULE-140d8cf17428: !secretPassword; RULE-c4a79715c872: callsToDelete.length === 0.
- Business operation: OP-API-039; DB sites: DB-6ae3e9721a32, DB-2df8387d2ccd, DB-1d9aba386f5a, DB-954d0dbfc19e, DB-1b59515c767c, DB-7026a5eaffe5, DB-e1fc178c5048; event sites: EVENT-018.
- Helper calls: app.post, requireRole, Array.isArray, res.status(400).json, res.status, prisma.user.findUnique, res.status(404).json, bcrypt.compare, res.status(401).json, prisma.call.findMany, prisma.$transaction, prisma.call.deleteMany, callsToDelete.map, prisma.deletionHistory.create, prisma.user.findMany, prisma.notification.createMany, otherHosts.map, emitToAll, sendDeletionNotificationEmail, res.json, console.error, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Call IDs are required' })
```
```ts
res.status(400).json({ error: 'Secret password is required' })
```
```ts
res.status(404).json({ error: 'User not found' })
```
```ts
res.status(401).json({ error: 'Invalid secret password' })
```
```ts
res.status(400).json({ error: 'Some selected calls require DC completion and cannot be deleted' })
```
```ts
res.json({ 
            success: true, 
            deletedCount: callsToDelete.length,
            callsData: callsToDelete
        })
```
```ts
res.status(500).json({ error: 'Failed to delete calls' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/calls.routes.ts","controller":"src/controllers/calls.controller.ts","service":"src/services/calls.service.ts"}.

## API-040: GET /notifications

- Module: notifications; handler: FN-8d07678837be; source: [backend/src/index.ts:2037](../../backend/src/index.ts#L2037).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-040; DB sites: DB-0e0cb744f604; event sites: none direct.
- Helper calls: app.get, res.status(401).json, res.status, prisma.notification.findMany, res.json, console.error, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.json(notifications)
```
```ts
res.status(500).json({ error: 'Failed to fetch notifications' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/notifications.routes.ts","controller":"src/controllers/notifications.controller.ts","service":"src/services/notifications.service.ts"}.

## API-041: GET /notifications/unread-count

- Module: notifications; handler: FN-abeb2d6f8670; source: [backend/src/index.ts:2055](../../backend/src/index.ts#L2055).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-041; DB sites: DB-6fc99bb186f6; event sites: none direct.
- Helper calls: app.get, res.status(401).json, res.status, prisma.notification.count, res.json, console.error, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.json({ count })
```
```ts
res.status(500).json({ error: 'Failed to fetch unread count' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/notifications.routes.ts","controller":"src/controllers/notifications.controller.ts","service":"src/services/notifications.service.ts"}.

## API-042: PUT /notifications/:id/read

- Module: notifications; handler: FN-906aca87d838; source: [backend/src/index.ts:2074](../../backend/src/index.ts#L2074).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-f3d4a7af9e20: isNaN(notificationId).
- Business operation: OP-API-042; DB sites: DB-0d46e2d0a6fd; event sites: none direct.
- Helper calls: app.put, parseInt, res.status(401).json, res.status, isNaN, res.status(400).json, prisma.notification.update, res.json, console.error, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(400).json({ error: 'Invalid notification ID' })
```
```ts
res.json({ success: true })
```
```ts
res.status(500).json({ error: 'Failed to mark notification as read' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/notifications.routes.ts","controller":"src/controllers/notifications.controller.ts","service":"src/services/notifications.service.ts"}.

## API-043: DELETE /notifications/:id

- Module: notifications; handler: FN-6e387b47c7ad; source: [backend/src/index.ts:2100](../../backend/src/index.ts#L2100).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-d93903b6070e: isNaN(notificationId).
- Business operation: OP-API-043; DB sites: DB-f13898a11a7e; event sites: none direct.
- Helper calls: app.delete, parseInt, res.status(401).json, res.status, isNaN, res.status(400).json, prisma.notification.delete, res.json, console.error, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(400).json({ error: 'Invalid notification ID' })
```
```ts
res.json({ success: true })
```
```ts
res.status(500).json({ error: 'Failed to delete notification' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/notifications.routes.ts","controller":"src/controllers/notifications.controller.ts","service":"src/services/notifications.service.ts"}.

## API-044: POST /notifications/bulk-delete

- Module: notifications; handler: FN-66eb3e538404; source: [backend/src/index.ts:2126](../../backend/src/index.ts#L2126).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-150375c7f2b9: !notificationIds || !Array.isArray(notificationIds) || notificationIds.length === 0; RULE-75beb59cf034: notificationIds.length > 100.
- Business operation: OP-API-044; DB sites: DB-7dfb968af745; event sites: none direct.
- Helper calls: app.post, res.status(401).json, res.status, Array.isArray, res.status(400).json, prisma.notification.deleteMany, res.json, console.error, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(400).json({ error: 'Invalid or empty notification IDs array' })
```
```ts
res.status(400).json({ error: 'Cannot delete more than 100 notifications at once' })
```
```ts
res.json({ success: true, deletedCount: result.count })
```
```ts
res.status(500).json({ error: 'Failed to delete notifications' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/notifications.routes.ts","controller":"src/controllers/notifications.controller.ts","service":"src/services/notifications.service.ts"}.

## API-045: GET /cities

- Module: cities; handler: FN-4d1613ff361d; source: [backend/src/index.ts:2156](../../backend/src/index.ts#L2156).
- Middleware: none beyond globals.
- Authentication: No session middleware; inspect inline share/OTP credentials.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-045; DB sites: DB-0a2e7a53a140; event sites: none direct.
- Helper calls: app.get, prisma.city.findMany, res.json, res.status(500).json, res.status, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(cities)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (_req: Request, res: Response) => {
    try {
        const cities = await prisma.city.findMany({
            where: { isActive: true },
            orderBy: { name: 'asc' }
        });
        res.json(cities);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
}
```
- Proposed destinations: {"route":"src/routes/cities.routes.ts","controller":"src/controllers/cities.controller.ts","service":"src/services/cities.service.ts"}.

## API-046: GET /cities/protected

- Module: cities; handler: FN-b79817bea368; source: [backend/src/index.ts:2168](../../backend/src/index.ts#L2168).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-046; DB sites: DB-037c3bf2e912; event sites: none direct.
- Helper calls: app.get, prisma.city.findMany, res.json, res.status(500).json, res.status, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(cities)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (_req: Request, res: Response) => {
    try {
        const cities = await prisma.city.findMany({
            where: { isActive: true },
            orderBy: { name: 'asc' }
        });
        res.json(cities);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
}
```
- Proposed destinations: {"route":"src/routes/cities.routes.ts","controller":"src/controllers/cities.controller.ts","service":"src/services/cities.service.ts"}.

## API-047: POST /cities

- Module: cities; handler: FN-4a12c716958d; source: [backend/src/index.ts:2180](../../backend/src/index.ts#L2180).
- Middleware: authMiddleware → requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-0777bc23e61e: requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']).
- Validation: RULE-f49678df039c: !name || !name.trim(); RULE-4e30ad943ee5: existingCity; RULE-6053c0c81fcb: existingCity.isActive.
- Business operation: OP-API-047; DB sites: DB-60c04cb96063, DB-69edf85ea070, DB-0e4f352890c4; event sites: EVENT-019, EVENT-020.
- Helper calls: app.post, requireRole, name.trim, res.status(400).json, res.status, prisma.city.findUnique, prisma.city.update, emitToAll, res.status(201).json, prisma.city.create, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'City name is required' })
```
```ts
res.status(400).json({ error: 'City already exists' })
```
```ts
res.status(201).json(city)
```
```ts
res.status(201).json(city)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/cities.routes.ts","controller":"src/controllers/cities.controller.ts","service":"src/services/cities.service.ts"}.

## API-048: PUT /cities/:id

- Module: cities; handler: FN-88afd7e4c4c0; source: [backend/src/index.ts:2219](../../backend/src/index.ts#L2219).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-adb7546c9965: requireRole(['HOST']).
- Validation: RULE-2615c55437af: !name || !name.trim(); RULE-793af777569d: err.code === 'P2002'.
- Business operation: OP-API-048; DB sites: DB-f788fae20b26; event sites: EVENT-021.
- Helper calls: app.put, requireRole, parseInt, name.trim, res.status(400).json, res.status, prisma.city.update, emitToAll, res.json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'City name is required' })
```
```ts
res.json(city)
```
```ts
res.status(400).json({ error: 'City already exists' })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/cities.routes.ts","controller":"src/controllers/cities.controller.ts","service":"src/services/cities.service.ts"}.

## API-049: DELETE /cities/:id

- Module: cities; handler: FN-1c003103ae87; source: [backend/src/index.ts:2243](../../backend/src/index.ts#L2243).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-5482370c276c: requireRole(['HOST']).
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-049; DB sites: DB-f87f846129bc, DB-38fbb51c6439; event sites: EVENT-022.
- Helper calls: app.delete, requireRole, parseInt, prisma.city.update, prisma.area.updateMany, emitToAll, res.json, res.status(500).json, res.status, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json({ success: true, city })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/cities.routes.ts","controller":"src/controllers/cities.controller.ts","service":"src/services/cities.service.ts"}.

## API-050: GET /areas

- Module: areas; handler: FN-fce6fbc081dc; source: [backend/src/index.ts:2266](../../backend/src/index.ts#L2266).
- Middleware: none beyond globals.
- Authentication: No session middleware; inspect inline share/OTP credentials.
- Request sources: req.query. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-050; DB sites: DB-05b41b34cf56; event sites: none direct.
- Helper calls: app.get, parseInt, prisma.area.findMany, res.json, res.status(500).json, res.status, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(areas)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/areas.routes.ts","controller":"src/controllers/areas.controller.ts","service":"src/services/areas.service.ts"}.

## API-051: GET /areas/protected

- Module: areas; handler: FN-712684e387e6; source: [backend/src/index.ts:2286](../../backend/src/index.ts#L2286).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.query. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-051; DB sites: DB-cce27fa0616c; event sites: none direct.
- Helper calls: app.get, parseInt, prisma.area.findMany, res.json, res.status(500).json, res.status, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(areas)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/areas.routes.ts","controller":"src/controllers/areas.controller.ts","service":"src/services/areas.service.ts"}.

## API-052: POST /areas

- Module: areas; handler: FN-46c9c4587147; source: [backend/src/index.ts:2306](../../backend/src/index.ts#L2306).
- Middleware: authMiddleware → requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-52e5c50fe928: requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']).
- Validation: RULE-95897467bd9d: !name || !name.trim() || !cityId; RULE-e9f7e3f394bb: !city || !city.isActive; RULE-452510dff29a: existingArea; RULE-de29c7e5c528: existingArea.isActive.
- Business operation: OP-API-052; DB sites: DB-09e89a7d2a69, DB-29a8d2218af8, DB-a4b9014a3dcf, DB-725e66edb7d8; event sites: EVENT-023, EVENT-024.
- Helper calls: app.post, requireRole, name.trim, res.status(400).json, res.status, prisma.city.findUnique, prisma.area.findUnique, prisma.area.update, emitToAll, res.status(201).json, prisma.area.create, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Area name and city are required' })
```
```ts
res.status(400).json({ error: 'Invalid city selected' })
```
```ts
res.status(400).json({ error: 'Area already exists in this city' })
```
```ts
res.status(201).json(area)
```
```ts
res.status(201).json(area)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/areas.routes.ts","controller":"src/controllers/areas.controller.ts","service":"src/services/areas.service.ts"}.

## API-053: PUT /areas/:id

- Module: areas; handler: FN-24a5ac720b80; source: [backend/src/index.ts:2361](../../backend/src/index.ts#L2361).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-fc4c487f109c: requireRole(['HOST']).
- Validation: RULE-5312b944d94c: !name || !name.trim() || !cityId; RULE-32217c52eb5a: err.code === 'P2002'.
- Business operation: OP-API-053; DB sites: DB-363ce2ceacb4; event sites: EVENT-025.
- Helper calls: app.put, requireRole, parseInt, name.trim, res.status(400).json, res.status, prisma.area.update, emitToAll, res.json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Area name and city are required' })
```
```ts
res.json(area)
```
```ts
res.status(400).json({ error: 'Area already exists in this city' })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/areas.routes.ts","controller":"src/controllers/areas.controller.ts","service":"src/services/areas.service.ts"}.

## API-054: DELETE /areas/:id

- Module: areas; handler: FN-5685b6566614; source: [backend/src/index.ts:2389](../../backend/src/index.ts#L2389).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-6a2042d6619a: requireRole(['HOST']).
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-054; DB sites: DB-6fb9670af179; event sites: EVENT-026.
- Helper calls: app.delete, requireRole, parseInt, prisma.area.update, emitToAll, res.json, res.status(500).json, res.status, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json({ success: true, area })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/areas.routes.ts","controller":"src/controllers/areas.controller.ts","service":"src/services/areas.service.ts"}.

## API-055: GET /categories

- Module: categories; handler: FN-5c85d7347319; source: [backend/src/index.ts:2406](../../backend/src/index.ts#L2406).
- Middleware: none beyond globals.
- Authentication: No session middleware; inspect inline share/OTP credentials.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-055; DB sites: DB-20293251e04a; event sites: none direct.
- Helper calls: app.get, prisma.category.findMany, res.json, res.status(500).json, res.status, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(categories)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (_req: Request, res: Response) => {
    try {
        const categories = await prisma.category.findMany({
            where: { isActive: true },
            orderBy: { name: 'asc' }
        });
        res.json(categories);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
}
```
- Proposed destinations: {"route":"src/routes/categories.routes.ts","controller":"src/controllers/categories.controller.ts","service":"src/services/categories.service.ts"}.

## API-056: GET /categories/protected

- Module: categories; handler: FN-778a0277d061; source: [backend/src/index.ts:2418](../../backend/src/index.ts#L2418).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-056; DB sites: DB-14c0e176589b; event sites: none direct.
- Helper calls: app.get, prisma.category.findMany, res.json, res.status(500).json, res.status, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(categories)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (_req: Request, res: Response) => {
    try {
        const categories = await prisma.category.findMany({
            where: { isActive: true },
            orderBy: { name: 'asc' }
        });
        res.json(categories);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
}
```
- Proposed destinations: {"route":"src/routes/categories.routes.ts","controller":"src/controllers/categories.controller.ts","service":"src/services/categories.service.ts"}.

## API-057: POST /categories

- Module: categories; handler: FN-bab7f28f4ae1; source: [backend/src/index.ts:2430](../../backend/src/index.ts#L2430).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-6db295f53918: requireRole(['HOST']).
- Validation: RULE-5b7bd4763315: !name || !name.trim(); RULE-0e9a8c028212: existingCategory; RULE-eb587c3576b4: existingCategory.isActive.
- Business operation: OP-API-057; DB sites: DB-787d1af34925, DB-691ef2029e6f, DB-abe78db0f8b2; event sites: EVENT-027, EVENT-028.
- Helper calls: app.post, requireRole, name.trim, res.status(400).json, res.status, prisma.category.findUnique, prisma.category.update, emitToAll, res.status(201).json, prisma.category.create, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Category name is required' })
```
```ts
res.status(400).json({ error: 'Category already exists' })
```
```ts
res.status(201).json(category)
```
```ts
res.status(201).json(category)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/categories.routes.ts","controller":"src/controllers/categories.controller.ts","service":"src/services/categories.service.ts"}.

## API-058: PUT /categories/:id

- Module: categories; handler: FN-33191b0148fa; source: [backend/src/index.ts:2469](../../backend/src/index.ts#L2469).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-c4cf15c9865b: requireRole(['HOST']).
- Validation: RULE-18a908961941: !name || !name.trim(); RULE-24f1f159f60e: err.code === 'P2002'.
- Business operation: OP-API-058; DB sites: DB-28f76ecbf63d; event sites: EVENT-029.
- Helper calls: app.put, requireRole, parseInt, name.trim, res.status(400).json, res.status, prisma.category.update, emitToAll, res.json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Category name is required' })
```
```ts
res.json(category)
```
```ts
res.status(400).json({ error: 'Category already exists' })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/categories.routes.ts","controller":"src/controllers/categories.controller.ts","service":"src/services/categories.service.ts"}.

## API-059: DELETE /categories/:id

- Module: categories; handler: FN-88aa55b7a77b; source: [backend/src/index.ts:2493](../../backend/src/index.ts#L2493).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.headers. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-4cf76f690203: requireRole(['HOST']).
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-059; DB sites: DB-8c884dac38be; event sites: EVENT-030.
- Helper calls: app.delete, requireRole, parseInt, res.status(403).json, res.status, prisma.category.update, emitToAll, res.json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(403).json({ error: 'CSRF protection: X-Requested-With header required' })
```
```ts
res.json({ success: true, category })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/categories.routes.ts","controller":"src/controllers/categories.controller.ts","service":"src/services/categories.service.ts"}.

## API-060: GET /service-categories

- Module: service-categories; handler: FN-6fedbfcea8a9; source: [backend/src/index.ts:2515](../../backend/src/index.ts#L2515).
- Middleware: none beyond globals.
- Authentication: No session middleware; inspect inline share/OTP credentials.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-060; DB sites: DB-0a58fbf15b7b; event sites: none direct.
- Helper calls: app.get, prisma.serviceCategory.findMany, res.json, res.status(500).json, res.status, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(categories)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (_req: Request, res: Response) => {
    try {
        const categories = await prisma.serviceCategory.findMany({
            where: { isActive: true },
            orderBy: { name: 'asc' }
        });
        res.json(categories);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
}
```
- Proposed destinations: {"route":"src/routes/service-categories.routes.ts","controller":"src/controllers/service-categories.controller.ts","service":"src/services/service-categories.service.ts"}.

## API-061: GET /service-categories/protected

- Module: service-categories; handler: FN-6f4e1f4d0fbf; source: [backend/src/index.ts:2527](../../backend/src/index.ts#L2527).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-061; DB sites: DB-0d5a22a2ec2a; event sites: none direct.
- Helper calls: app.get, prisma.serviceCategory.findMany, res.json, res.status(500).json, res.status, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(categories)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (_req: Request, res: Response) => {
    try {
        const categories = await prisma.serviceCategory.findMany({
            where: { isActive: true },
            orderBy: { name: 'asc' }
        });
        res.json(categories);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
}
```
- Proposed destinations: {"route":"src/routes/service-categories.routes.ts","controller":"src/controllers/service-categories.controller.ts","service":"src/services/service-categories.service.ts"}.

## API-062: POST /service-categories

- Module: service-categories; handler: FN-22d5190c61fe; source: [backend/src/index.ts:2539](../../backend/src/index.ts#L2539).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-ef07ca0de07e: requireRole(['HOST']).
- Validation: RULE-102733853b89: !name || !name.trim(); RULE-8845c42fdb2b: err.code === 'P2002'.
- Business operation: OP-API-062; DB sites: DB-33963f505dde; event sites: EVENT-031.
- Helper calls: app.post, requireRole, name.trim, res.status(400).json, res.status, prisma.serviceCategory.create, emitToAll, res.status(201).json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Service category name is required' })
```
```ts
res.status(201).json(category)
```
```ts
res.status(400).json({ error: 'Service category already exists' })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/service-categories.routes.ts","controller":"src/controllers/service-categories.controller.ts","service":"src/services/service-categories.service.ts"}.

## API-063: PUT /service-categories/:id

- Module: service-categories; handler: FN-86aeb98e705e; source: [backend/src/index.ts:2561](../../backend/src/index.ts#L2561).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-3c3dd337b3ff: requireRole(['HOST']).
- Validation: RULE-0c78d839465e: !name || !name.trim(); RULE-612a9e840f52: err.code === 'P2002'.
- Business operation: OP-API-063; DB sites: DB-887988546cfb; event sites: EVENT-032.
- Helper calls: app.put, requireRole, parseInt, name.trim, res.status(400).json, res.status, prisma.serviceCategory.update, emitToAll, res.json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Service category name is required' })
```
```ts
res.json(category)
```
```ts
res.status(400).json({ error: 'Service category already exists' })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/service-categories.routes.ts","controller":"src/controllers/service-categories.controller.ts","service":"src/services/service-categories.service.ts"}.

## API-064: DELETE /service-categories/:id

- Module: service-categories; handler: FN-952168a720a7; source: [backend/src/index.ts:2585](../../backend/src/index.ts#L2585).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-468bf29b52ff: requireRole(['HOST']).
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-064; DB sites: DB-f84bd184a79e; event sites: EVENT-033.
- Helper calls: app.delete, requireRole, parseInt, prisma.serviceCategory.update, emitToAll, res.json, res.status(500).json, res.status, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json({ success: true, category })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/service-categories.routes.ts","controller":"src/controllers/service-categories.controller.ts","service":"src/services/service-categories.service.ts"}.

## API-065: GET /carry-in-services

- Module: carry-in-services; handler: FN-05c661e392b9; source: [backend/src/index.ts:2602](../../backend/src/index.ts#L2602).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-065; DB sites: DB-1d6cddb85ed1; event sites: none direct.
- Helper calls: app.get, prisma.carryInService.findMany, res.json, res.status(500).json, res.status, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(services)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (_req: Request, res: Response) => {
    try {
        const services = await prisma.carryInService.findMany({
            orderBy: { createdAt: 'desc' }
        });
        res.json(services);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
}
```
- Proposed destinations: {"route":"src/routes/carry-in-services.routes.ts","controller":"src/controllers/carry-in-services.controller.ts","service":"src/services/carry-in-services.service.ts"}.

## API-066: POST /carry-in-services

- Module: carry-in-services; handler: FN-a326454d0abc; source: [backend/src/index.ts:2613](../../backend/src/index.ts#L2613).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-3ea04a600b40: !customerName || !phone || !address || !category.
- Business operation: OP-API-066; DB sites: none direct (helper effects below); event sites: EVENT-034.
- Helper calls: app.post, res.status(400).json, res.status, createServiceWithCustomer, emitToAll, res.status(201).json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Customer name, phone, address, and category are required' })
```
```ts
res.status(201).json(service)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/carry-in-services.routes.ts","controller":"src/controllers/carry-in-services.controller.ts","service":"src/services/carry-in-services.service.ts"}.

## API-067: PUT /carry-in-services/:id

- Module: carry-in-services; handler: FN-9259df7c1d03; source: [backend/src/index.ts:2645](../../backend/src/index.ts#L2645).
- Middleware: authMiddleware → requireRole(['HOST', 'ADMIN']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-59d0f23bfd5b: requireRole(['HOST', 'ADMIN']).
- Validation: RULE-ce8048c8e1ec: isNaN(serviceId); RULE-a882f6339ff2: existingService.status !== 'PENDING'; RULE-aabbc519f68b: !customerName || !phone || !address || !category.
- Business operation: OP-API-067; DB sites: DB-fba3ee0edd6c, DB-002a216cf80d; event sites: EVENT-035.
- Helper calls: app.put, requireRole, parseInt, isNaN, res.status(400).json, res.status, prisma.carryInService.findUnique, res.status(404).json, prisma.carryInService.update, emitToAll, res.json, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Invalid service ID' })
```
```ts
res.status(404).json({ error: 'Service not found' })
```
```ts
res.status(400).json({ error: 'Cannot edit completed services' })
```
```ts
res.status(400).json({ error: 'Customer name, phone, address, and category are required' })
```
```ts
res.json(service)
```
```ts
res.status(500).json({ error: 'Failed to update service' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/carry-in-services.routes.ts","controller":"src/controllers/carry-in-services.controller.ts","service":"src/services/carry-in-services.service.ts"}.

## API-068: POST /carry-in-services/:id/complete

- Module: carry-in-services; handler: FN-a5b4507832c4; source: [backend/src/index.ts:2692](../../backend/src/index.ts#L2692).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-a959bca881b4: existingService.status !== 'PENDING'.
- Business operation: OP-API-068; DB sites: DB-96fed6537409, DB-d443f399574d; event sites: EVENT-036.
- Helper calls: app.post, parseInt, res.status(401).json, res.status, prisma.carryInService.findUnique, res.status(404).json, res.status(400).json, prisma.carryInService.update, emitToAll, res.json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(404).json({ error: 'Service not found' })
```
```ts
res.status(400).json({ error: 'Service must be in PENDING status to complete' })
```
```ts
res.json(service)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/carry-in-services.routes.ts","controller":"src/controllers/carry-in-services.controller.ts","service":"src/services/carry-in-services.service.ts"}.

## API-069: POST /carry-in-services/:id/deliver

- Module: carry-in-services; handler: FN-fdde18240b45; source: [backend/src/index.ts:2728](../../backend/src/index.ts#L2728).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-637719422ab2: existingService.status !== 'COMPLETED_NOT_COLLECTED'.
- Business operation: OP-API-069; DB sites: DB-4341381fabc5, DB-6a0ef1cf4f24; event sites: EVENT-037.
- Helper calls: app.post, parseInt, res.status(401).json, res.status, prisma.carryInService.findUnique, res.status(404).json, res.status(400).json, prisma.carryInService.update, emitToAll, res.json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(404).json({ error: 'Service not found' })
```
```ts
res.status(400).json({ error: 'Service must be completed before delivery' })
```
```ts
res.json(service)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/carry-in-services.routes.ts","controller":"src/controllers/carry-in-services.controller.ts","service":"src/services/carry-in-services.service.ts"}.

## API-070: POST /carry-in-services/:id/check

- Module: carry-in-services; handler: FN-bc1f4ff52afb; source: [backend/src/index.ts:2764](../../backend/src/index.ts#L2764).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-b8745514d4d4: !['HOST', 'ADMIN', 'ENGINEER'].includes(req.user.role).
- Validation: RULE-0767c8dab6c0: !checkRemark || !checkRemark.trim(); RULE-74b85598d8fc: existingService.status !== 'PENDING'.
- Business operation: OP-API-070; DB sites: DB-a1d2477a6d3b, DB-6b6405d76ec0; event sites: EVENT-038.
- Helper calls: app.post, parseInt, res.status(401).json, res.status, ['HOST', 'ADMIN', 'ENGINEER'].includes, res.status(403).json, checkRemark.trim, res.status(400).json, prisma.carryInService.findUnique, res.status(404).json, new Date().toLocaleString, prisma.carryInService.update, emitToAll, res.json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(403).json({ error: 'Insufficient permissions' })
```
```ts
res.status(400).json({ error: 'Check remark is required' })
```
```ts
res.status(404).json({ error: 'Service not found' })
```
```ts
res.status(400).json({ error: 'Can only check services in PENDING status' })
```
```ts
res.json(service)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/carry-in-services.routes.ts","controller":"src/controllers/carry-in-services.controller.ts","service":"src/services/carry-in-services.service.ts"}.

## API-071: POST /carry-in-services/:id/warranty

- Module: carry-in-services; handler: FN-340126c96dda; source: [backend/src/index.ts:2818](../../backend/src/index.ts#L2818).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-05425762cbc8: !warrantyRemark || !warrantyRemark.trim(); RULE-ba1381665e28: existingService.status !== 'PENDING'.
- Business operation: OP-API-071; DB sites: DB-a6405cda0e70, DB-36b4f660be49; event sites: EVENT-039.
- Helper calls: app.post, parseInt, res.status(401).json, res.status, warrantyRemark.trim, res.status(400).json, prisma.carryInService.findUnique, res.status(404).json, prisma.carryInService.update, emitToAll, res.json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(400).json({ error: 'Warranty remark is required' })
```
```ts
res.status(404).json({ error: 'Service not found' })
```
```ts
res.status(400).json({ error: 'Can only mark PENDING services as warranty' })
```
```ts
res.json(service)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/carry-in-services.routes.ts","controller":"src/controllers/carry-in-services.controller.ts","service":"src/services/carry-in-services.service.ts"}.

## API-072: POST /carry-in-services/:id/repairing

- Module: carry-in-services; handler: FN-4d9dff138a52; source: [backend/src/index.ts:2836](../../backend/src/index.ts#L2836).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-24b1fa63b5aa: !repairingRemark || !repairingRemark.trim(); RULE-7586adec916e: existingService.status !== 'PENDING'.
- Business operation: OP-API-072; DB sites: DB-007f7d1b8513, DB-e1e13b39b4d1; event sites: EVENT-040.
- Helper calls: app.post, parseInt, res.status(401).json, res.status, repairingRemark.trim, res.status(400).json, prisma.carryInService.findUnique, res.status(404).json, prisma.carryInService.update, emitToAll, res.json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(400).json({ error: 'Repairing remark is required' })
```
```ts
res.status(404).json({ error: 'Service not found' })
```
```ts
res.status(400).json({ error: 'Can only mark PENDING services as repairing' })
```
```ts
res.json(service)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/carry-in-services.routes.ts","controller":"src/controllers/carry-in-services.controller.ts","service":"src/services/carry-in-services.service.ts"}.

## API-073: POST /carry-in-services/bulk-delete

- Module: carry-in-services; handler: FN-6d344b9d1761; source: [backend/src/index.ts:2855](../../backend/src/index.ts#L2855).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-4957b988bd3a: user?.role !== 'HOST'.
- Validation: RULE-80225535fc4c: !serviceIds || !Array.isArray(serviceIds) || serviceIds.length === 0; RULE-4ef44c372a54: !secretPassword; RULE-e90e1f0b0de9: servicesToDelete.length === 0.
- Business operation: OP-API-073; DB sites: DB-c60e4737a694, DB-2225c1265218, DB-797f9a118a09, DB-664c3397109d, DB-e758d658e831, DB-cb70a5b6eaae, DB-e62608220a33; event sites: EVENT-041.
- Helper calls: app.post, Array.isArray, res.status(400).json, res.status, res.status(403).json, prisma.user.findUnique, res.status(404).json, bcrypt.compare, res.status(401).json, prisma.carryInService.findMany, prisma.$transaction, prisma.carryInService.deleteMany, servicesToDelete.map, prisma.serviceDeletionHistory.create, prisma.user.findMany, prisma.notification.createMany, otherHosts.map, emitToAll, sendServiceDeletionNotificationEmail, res.json, console.error, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Service IDs are required' })
```
```ts
res.status(400).json({ error: 'Secret password is required' })
```
```ts
res.status(403).json({ error: 'Only HOST users can delete services' })
```
```ts
res.status(404).json({ error: 'User not found' })
```
```ts
res.status(401).json({ error: 'Invalid secret password' })
```
```ts
res.status(400).json({ error: 'No delivered services found to delete' })
```
```ts
res.json({ 
            success: true, 
            deletedCount: servicesToDelete.length,
            servicesData: servicesToDelete
        })
```
```ts
res.status(500).json({ error: 'Failed to delete services' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/carry-in-services.routes.ts","controller":"src/controllers/carry-in-services.controller.ts","service":"src/services/carry-in-services.service.ts"}.

## API-074: GET /api/public/cities

- Module: api; handler: FN-31787a868e33; source: [backend/src/index.ts:2990](../../backend/src/index.ts#L2990).
- Middleware: validatePublicAccess.
- Authentication: query token or publicAccessToken cookie + DB validity.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-074; DB sites: DB-1d498ea65a47; event sites: none direct.
- Helper calls: app.get, prisma.city.findMany, res.json, res.status(500).json, res.status. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(cities)
```
```ts
res.status(500).json({ error: 'Failed to fetch cities' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/api.routes.ts","controller":"src/controllers/api.controller.ts","service":"src/services/api.service.ts"}.

## API-075: GET /api/public/areas

- Module: api; handler: FN-ee834ae20b80; source: [backend/src/index.ts:3004](../../backend/src/index.ts#L3004).
- Middleware: validatePublicAccess.
- Authentication: query token or publicAccessToken cookie + DB validity.
- Request sources: req.query. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-075; DB sites: DB-c1307566e6dd; event sites: none direct.
- Helper calls: app.get, parseInt, prisma.area.findMany, areas.map, res.json, res.status(500).json, res.status. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(areaList)
```
```ts
res.status(500).json({ error: 'Failed to fetch areas' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/api.routes.ts","controller":"src/controllers/api.controller.ts","service":"src/services/api.service.ts"}.

## API-076: POST /api/public/create-access-token

- Module: api; handler: FN-1911409159b4; source: [backend/src/index.ts:3027](../../backend/src/index.ts#L3027).
- Middleware: none beyond globals.
- Authentication: No session middleware; inspect inline share/OTP credentials.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-076; DB sites: DB-20ae1f09005a; event sites: none direct.
- Helper calls: app.post, crypto.randomBytes(32).toString, crypto.randomBytes, Date.now, prisma.publicAccessToken.create, res.cookie, res.json, res.status(500).json, res.status. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.cookie('publicAccessToken', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 60 * 60 * 1000 // 1 hour
        })
```
```ts
res.json({ success: true, expiresAt })
```
```ts
res.status(500).json({ error: 'Failed to create access token' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/api.routes.ts","controller":"src/controllers/api.controller.ts","service":"src/services/api.service.ts"}.

## API-077: POST /share/create-link

- Module: share; handler: FN-4e43586e2e30; source: [backend/src/index.ts:3071](../../backend/src/index.ts#L3071).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-077; DB sites: none direct (helper effects below); event sites: none direct.
- Helper calls: app.post, jwt.sign, crypto.randomUUID, Date.now, Math.floor, res.json, new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString, console.error, res.status(500).json, res.status. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json({ 
            success: true, 
            shareUrl,
            linkId: token,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
        })
```
```ts
res.status(500).json({ error: 'Failed to create share link' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/share.routes.ts","controller":"src/controllers/share.controller.ts","service":"src/services/share.service.ts"}.

## API-078: POST /share/create-service-link

- Module: share; handler: FN-7d8655a3a631; source: [backend/src/index.ts:3099](../../backend/src/index.ts#L3099).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-078; DB sites: none direct (helper effects below); event sites: none direct.
- Helper calls: app.post, jwt.sign, crypto.randomUUID, Date.now, Math.floor, res.json, new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString, console.error, res.status(500).json, res.status. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json({ 
            success: true, 
            shareUrl,
            linkId: token,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
        })
```
```ts
res.status(500).json({ error: 'Failed to create service share link' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/share.routes.ts","controller":"src/controllers/share.controller.ts","service":"src/services/share.service.ts"}.

## API-079: POST /share/create-sales-link

- Module: share; handler: FN-a48316e50259; source: [backend/src/index.ts:3126](../../backend/src/index.ts#L3126).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-079; DB sites: none direct (helper effects below); event sites: none direct.
- Helper calls: app.post, jwt.sign, crypto.randomUUID, Date.now, Math.floor, res.json, new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString, console.error, res.status(500).json, res.status. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json({ 
            success: true, 
            shareUrl,
            linkId: token,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
        })
```
```ts
res.status(500).json({ error: 'Failed to create sales share link' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/share.routes.ts","controller":"src/controllers/share.controller.ts","service":"src/services/share.service.ts"}.

## API-080: GET /share/:linkId

- Module: share; handler: FN-4c3800349018; source: [backend/src/index.ts:3154](../../backend/src/index.ts#L3154).
- Middleware: none beyond globals.
- Authentication: No session middleware; inspect inline share/OTP credentials.
- Request sources: req.params. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-5d3e2b7fd800: !linkId.
- Business operation: OP-API-080; DB sites: none direct (helper effects below); event sites: none direct.
- Helper calls: app.get, res.status(400).json, res.status, usedShareTokens.has, res.status(404).json, jwt.verify, res.json, new Date(decoded.createdAt).toISOString, new Date(decoded.exp * 1000).toISOString, console.error, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Link ID is required' })
```
```ts
res.status(404).json({ error: 'Share link has already been used' })
```
```ts
res.status(404).json({ error: 'Invalid share link' })
```
```ts
res.json({ 
            success: true, 
            valid: true,
            createdAt: new Date(decoded.createdAt).toISOString(),
            expiresAt: new Date(decoded.exp * 1000).toISOString()
        })
```
```ts
res.status(404).json({ error: 'Share link has expired' })
```
```ts
res.status(404).json({ error: 'Invalid share link' })
```
```ts
res.status(500).json({ error: 'Failed to validate share link' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/share.routes.ts","controller":"src/controllers/share.controller.ts","service":"src/services/share.service.ts"}.

## API-081: GET /share/sales/:linkId

- Module: share; handler: FN-6b9bba5da781; source: [backend/src/index.ts:3192](../../backend/src/index.ts#L3192).
- Middleware: none beyond globals.
- Authentication: No session middleware; inspect inline share/OTP credentials.
- Request sources: req.params. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-0678c60bfd21: !linkId.
- Business operation: OP-API-081; DB sites: DB-542d872e625f; event sites: none direct.
- Helper calls: app.get, res.status(400).json, res.status, usedShareTokens.has, res.status(404).json, jwt.verify, crypto.randomBytes(32).toString, crypto.randomBytes, Date.now, prisma.publicAccessToken.create, res.cookie, res.json, new Date(decoded.createdAt).toISOString, new Date(decoded.exp * 1000).toISOString, expiresAt.toISOString, console.error, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Link ID is required' })
```
```ts
res.status(404).json({ error: 'Share link has already been used' })
```
```ts
res.status(404).json({ error: 'Invalid sales share link' })
```
```ts
res.cookie('publicAccessToken', publicToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 60 * 60 * 1000 // 1 hour
        })
```
```ts
res.json({ 
            success: true, 
            valid: true,
            publicToken,
            createdAt: new Date(decoded.createdAt).toISOString(),
            expiresAt: new Date(decoded.exp * 1000).toISOString(),
            publicAccessExpiresAt: expiresAt.toISOString()
        })
```
```ts
res.status(404).json({ error: 'Share link has expired' })
```
```ts
res.status(404).json({ error: 'Invalid share link' })
```
```ts
res.status(500).json({ error: 'Failed to validate share link' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/share.routes.ts","controller":"src/controllers/share.controller.ts","service":"src/services/share.service.ts"}.

## API-082: POST /share/sales/:linkId/submit

- Module: share; handler: FN-aea43d960d85; source: [backend/src/index.ts:3251](../../backend/src/index.ts#L3251).
- Middleware: none beyond globals.
- Authentication: No session middleware; inspect inline share/OTP credentials.
- Request sources: req.params, req.body, req.cookies?.publicAccessToken. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-f9c027be60c9: !linkId; RULE-63fd18ae8315: !firmName || !gstNo || !contactPerson1Name || !contactPerson1Number || !address || !area || !city || !pincode; RULE-3a311d659a18: !gstRegex.test(gstNo); RULE-ee88409c8ccc: err.code === 'P2002'.
- Business operation: OP-API-082; DB sites: DB-57730c9f69aa, DB-778c66ce4514, DB-d63075193f18, DB-840e88f23cb1, DB-e2ea0422c46c; event sites: EVENT-042, EVENT-043.
- Helper calls: app.post, res.status(400).json, res.status, gstRegex.test, usedShareTokens.has, res.status(404).json, jwt.verify, prisma.publicAccessToken.updateMany, res.clearCookie, prisma.user.findFirst, res.status(500).json, prisma.salesEntry.create, gstNo.toUpperCase, usedShareTokens.add, emitToAll, res.status(201).json, console.error. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Link ID is required' })
```
```ts
res.status(400).json({ error: 'Required fields missing (area is required)' })
```
```ts
res.status(400).json({ error: 'Invalid GST number format' })
```
```ts
res.status(404).json({ error: 'Share link has already been used' })
```
```ts
res.status(404).json({ error: 'Invalid sales share link' })
```
```ts
res.status(500).json({ error: 'No users found in system' })
```
```ts
res.status(201).json({ 
                success: true, 
                entry,
                message: 'Sales entry submitted successfully' 
            })
```
```ts
res.status(201).json({ 
            success: true, 
            entry,
            message: 'Sales entry submitted successfully' 
        })
```
```ts
res.status(404).json({ error: 'Share link has expired' })
```
```ts
res.status(404).json({ error: 'Invalid share link' })
```
```ts
res.status(400).json({ error: 'GST number is already present' })
```
```ts
res.status(500).json({ error: 'Failed to submit sales entry' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/share.routes.ts","controller":"src/controllers/share.controller.ts","service":"src/services/share.service.ts"}.

## API-083: GET /share-service/:linkId

- Module: share-service; handler: FN-a20956d61a71; source: [backend/src/index.ts:3383](../../backend/src/index.ts#L3383).
- Middleware: none beyond globals.
- Authentication: No session middleware; inspect inline share/OTP credentials.
- Request sources: req.params. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-f2e6580c0d2c: !linkId.
- Business operation: OP-API-083; DB sites: none direct (helper effects below); event sites: none direct.
- Helper calls: app.get, res.status(400).json, res.status, usedShareTokens.has, res.status(404).json, jwt.verify, res.json, new Date(decoded.createdAt).toISOString, new Date(decoded.exp * 1000).toISOString, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Link ID is required' })
```
```ts
res.status(404).json({ error: 'Share link has already been used' })
```
```ts
res.status(404).json({ error: 'Invalid service share link' })
```
```ts
res.json({ 
            success: true, 
            valid: true,
            createdAt: new Date(decoded.createdAt).toISOString(),
            expiresAt: new Date(decoded.exp * 1000).toISOString()
        })
```
```ts
res.status(404).json({ error: 'Share link has expired' })
```
```ts
res.status(404).json({ error: 'Invalid share link' })
```
```ts
res.status(500).json({ error: 'Failed to validate share link' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/share-service.routes.ts","controller":"src/controllers/share-service.controller.ts","service":"src/services/share-service.service.ts"}.

## API-084: POST /share/:linkId/submit

- Module: share; handler: FN-fd5b89b4c0a1; source: [backend/src/index.ts:3418](../../backend/src/index.ts#L3418).
- Middleware: none beyond globals.
- Authentication: No session middleware; inspect inline share/OTP credentials.
- Request sources: req.params, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-33391a599e4e: !linkId; RULE-ae1d32df2d09: !customerName || !phone || !address || !problem || !category.
- Business operation: OP-API-084; DB sites: none direct (helper effects below); event sites: EVENT-044.
- Helper calls: app.post, res.status(400).json, res.status, usedShareTokens.has, res.status(404).json, jwt.verify, createCallWithCustomer, usedShareTokens.add, emitToAll, res.status(201).json, console.error, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Link ID is required' })
```
```ts
res.status(400).json({ error: 'Customer name, phone, address, problem, and category are required' })
```
```ts
res.status(404).json({ error: 'Share link has already been used' })
```
```ts
res.status(404).json({ error: 'Invalid share link' })
```
```ts
res.status(201).json({ 
            success: true, 
            call,
            message: 'Call submitted successfully' 
        })
```
```ts
res.status(404).json({ error: 'Share link has expired' })
```
```ts
res.status(404).json({ error: 'Invalid share link' })
```
```ts
res.status(500).json({ error: 'Failed to submit call' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/share.routes.ts","controller":"src/controllers/share.controller.ts","service":"src/services/share.service.ts"}.

## API-085: POST /share/:linkId/submit-service

- Module: share; handler: FN-a4c02f59a82d; source: [backend/src/index.ts:3482](../../backend/src/index.ts#L3482).
- Middleware: none beyond globals.
- Authentication: No session middleware; inspect inline share/OTP credentials.
- Request sources: req.params, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-5ffdcee57e06: !linkId; RULE-a84ced04bae6: !customerName || !phone || !address || !category.
- Business operation: OP-API-085; DB sites: none direct (helper effects below); event sites: EVENT-045.
- Helper calls: app.post, res.status(400).json, res.status, usedShareTokens.has, res.status(404).json, jwt.verify, createServiceWithCustomer, usedShareTokens.add, emitToAll, res.status(201).json, console.error, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Link ID is required' })
```
```ts
res.status(400).json({ error: 'Customer name, phone, address, and category are required' })
```
```ts
res.status(404).json({ error: 'Share link has already been used' })
```
```ts
res.status(404).json({ error: 'Invalid share link' })
```
```ts
res.status(201).json({ 
            success: true, 
            service,
            message: 'Service submitted successfully' 
        })
```
```ts
res.status(404).json({ error: 'Share link has expired' })
```
```ts
res.status(404).json({ error: 'Invalid share link' })
```
```ts
res.status(500).json({ error: 'Failed to submit service' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/share.routes.ts","controller":"src/controllers/share.controller.ts","service":"src/services/share.service.ts"}.

## API-086: POST /share-service/:linkId/submit

- Module: share-service; handler: FN-858cc90f24eb; source: [backend/src/index.ts:3544](../../backend/src/index.ts#L3544).
- Middleware: none beyond globals.
- Authentication: No session middleware; inspect inline share/OTP credentials.
- Request sources: req.params, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-29de792fb64b: !linkId; RULE-405ceda8a1c2: !customerName || !phone || !address || !category.
- Business operation: OP-API-086; DB sites: none direct (helper effects below); event sites: EVENT-046.
- Helper calls: app.post, res.status(400).json, res.status, usedShareTokens.has, res.status(404).json, jwt.verify, createServiceWithCustomer, usedShareTokens.add, emitToAll, res.status(201).json, console.error, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Link ID is required' })
```
```ts
res.status(400).json({ error: 'Customer name, phone, address, and category are required' })
```
```ts
res.status(404).json({ error: 'Share link has already been used' })
```
```ts
res.status(404).json({ error: 'Invalid service share link' })
```
```ts
res.status(201).json({ 
            success: true, 
            service,
            message: 'Service submitted successfully' 
        })
```
```ts
res.status(404).json({ error: 'Share link has expired' })
```
```ts
res.status(404).json({ error: 'Invalid share link' })
```
```ts
res.status(500).json({ error: 'Failed to submit service' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/share-service.routes.ts","controller":"src/controllers/share-service.controller.ts","service":"src/services/share-service.service.ts"}.

## API-087: GET /sales-logs

- Module: sales-logs; handler: FN-56d4143791f7; source: [backend/src/index.ts:3605](../../backend/src/index.ts#L3605).
- Middleware: authMiddleware → requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-5ea7f8c91f66: requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']).
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-087; DB sites: DB-7031742d345e; event sites: none direct.
- Helper calls: app.get, requireRole, prisma.salesLog.findMany, res.json, res.status(500).json, res.status, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(logs)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (_req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/sales-logs.routes.ts","controller":"src/controllers/sales-logs.controller.ts","service":"src/services/sales-logs.service.ts"}.

## API-088: GET /sales-logs/full

- Module: sales-logs; handler: FN-fb672bbf50d9; source: [backend/src/index.ts:3623](../../backend/src/index.ts#L3623).
- Middleware: authMiddleware → requireRole(['HOST', 'SALES_ADMIN']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-b6557763ba8b: requireRole(['HOST', 'SALES_ADMIN']).
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-088; DB sites: DB-e16934745b6c; event sites: none direct.
- Helper calls: app.get, requireRole, prisma.salesLog.findMany, res.json, res.status(500).json, res.status, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(logs)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (_req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/sales-logs.routes.ts","controller":"src/controllers/sales-logs.controller.ts","service":"src/services/sales-logs.service.ts"}.

## API-089: GET /sales-entries

- Module: sales-entries; handler: FN-3480ebbffad2; source: [backend/src/index.ts:3640](../../backend/src/index.ts#L3640).
- Middleware: authMiddleware → requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.query.startDate, req.query.endDate. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-abb8e083cbc1: requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']).
- Validation: RULE-b5b6f6afac72: error instanceof InputError.
- Business operation: OP-API-089; DB sites: DB-67c8f789e52a; event sites: none direct.
- Helper calls: app.get, requireRole, parseDateRange, prisma.$queryRaw, salesEntriesQuery, res.json, res.status(400).json, res.status, console.error, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(entries)
```
```ts
res.status(400).json({ error: error.message })
```
```ts
res.status(500).json({ error: 'Failed to fetch sales entries' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
    try {
        const range = parseDateRange(req.query.startDate, req.query.endDate);
        const entries = await prisma.$queryRaw(salesEntriesQuery(range));
        res.json(entries);
    } catch (error) {
        if (error instanceof InputError) return res.status(400).json({ error: error.message });
        console.error('Sales entries fetch error:', error);
        res.status(500).json({ error: 'Failed to fetch sales entries' });
    }
}
```
- Proposed destinations: {"route":"src/routes/sales-entries.routes.ts","controller":"src/controllers/sales-entries.controller.ts","service":"src/services/sales-entries.service.ts"}.

## API-090: GET /sales-entries/search

- Module: sales-entries; handler: FN-79fc9b961211; source: [backend/src/index.ts:3652](../../backend/src/index.ts#L3652).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.query. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-09c67fbc7c34: !req.user || !allowedRoles.includes(req.user.role).
- Validation: RULE-1dcc14667fd7: !q || !q.trim().
- Business operation: OP-API-090; DB sites: DB-758dfeb42fa1; event sites: none direct.
- Helper calls: app.get, allowedRoles.includes, res.status(403).json, res.status, q.trim, res.status(400).json, prisma.salesEntry.findMany, res.json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(403).json({ error: 'Insufficient permissions' })
```
```ts
res.status(400).json({ error: 'Search query is required' })
```
```ts
res.json(entries)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/sales-entries.routes.ts","controller":"src/controllers/sales-entries.controller.ts","service":"src/services/sales-entries.service.ts"}.

## API-091: GET /sales-entries/:id

- Module: sales-entries; handler: FN-8da73a3d4631; source: [backend/src/index.ts:3694](../../backend/src/index.ts#L3694).
- Middleware: authMiddleware → requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-342f5e3746b8: requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']).
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-091; DB sites: DB-c996e540d904; event sites: none direct.
- Helper calls: app.get, requireRole, parseInt, prisma.salesEntry.findUnique, res.status(404).json, res.status, res.json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(404).json({ error: 'Entry not found' })
```
```ts
res.json(entry)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/sales-entries.routes.ts","controller":"src/controllers/sales-entries.controller.ts","service":"src/services/sales-entries.service.ts"}.

## API-092: POST /sales-entries

- Module: sales-entries; handler: FN-e4bf60989db7; source: [backend/src/index.ts:3712](../../backend/src/index.ts#L3712).
- Middleware: authMiddleware → requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-e0b2dc9611be: requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']).
- Validation: RULE-f6f53bf5dade: !firmName || !gstNo || !contactPerson1Name || !contactPerson1Number || !address || !city || !pincode; RULE-d957f4fe8ca6: !gstRegex.test(gstNo); RULE-f9703c4e5caf: err.code === 'P2002'.
- Business operation: OP-API-092; DB sites: DB-a7dca67ec1a2; event sites: EVENT-047.
- Helper calls: app.post, requireRole, res.status(400).json, res.status, gstRegex.test, prisma.salesEntry.create, gstNo.toUpperCase, capitalize, emitToAll, res.status(201).json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Required fields missing' })
```
```ts
res.status(400).json({ error: 'Invalid GST number format' })
```
```ts
res.status(201).json(entry)
```
```ts
res.status(400).json({ error: 'GST number is already present' })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/sales-entries.routes.ts","controller":"src/controllers/sales-entries.controller.ts","service":"src/services/sales-entries.service.ts"}.

## API-093: POST /sales-entries/:id/visit

- Module: sales-entries; handler: FN-1a3f875c56dd; source: [backend/src/index.ts:3756](../../backend/src/index.ts#L3756).
- Middleware: authMiddleware → requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-15bcc4e3e3b1: requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']).
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-093; DB sites: DB-cba504b8a880, DB-115b693eede7; event sites: EVENT-048.
- Helper calls: app.post, requireRole, parseInt, prisma.salesEntry.findUnique, res.status(404).json, res.status, prisma.salesLog.create, emitToAll, res.status(201).json, console.error, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(404).json({ error: 'Entry not found' })
```
```ts
res.status(201).json(log)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/sales-entries.routes.ts","controller":"src/controllers/sales-entries.controller.ts","service":"src/services/sales-entries.service.ts"}.

## API-094: POST /sales-entries/:id/call

- Module: sales-entries; handler: FN-cd02d6002f47; source: [backend/src/index.ts:3784](../../backend/src/index.ts#L3784).
- Middleware: authMiddleware → requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-19ba8b4fd812: requireRole(['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']).
- Validation: RULE-78380f928fd5: !callType || !['RECEIVED', 'OUTGOING'].includes(callType).
- Business operation: OP-API-094; DB sites: DB-73c2652b9f24, DB-8fb6a4214fb9; event sites: EVENT-049.
- Helper calls: app.post, requireRole, parseInt, ['RECEIVED', 'OUTGOING'].includes, res.status(400).json, res.status, prisma.salesEntry.findUnique, res.status(404).json, prisma.salesLog.create, emitToAll, res.status(201).json, console.error, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Valid call type required (RECEIVED or OUTGOING)' })
```
```ts
res.status(404).json({ error: 'Entry not found' })
```
```ts
res.status(201).json(log)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/sales-entries.routes.ts","controller":"src/controllers/sales-entries.controller.ts","service":"src/services/sales-entries.service.ts"}.

## API-095: PUT /sales-entries/:id

- Module: sales-entries; handler: FN-5a40ae2fbcc7; source: [backend/src/index.ts:3814](../../backend/src/index.ts#L3814).
- Middleware: authMiddleware → requireRole(['HOST', 'SALES_ADMIN']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-ce13994a5f93: requireRole(['HOST', 'SALES_ADMIN']).
- Validation: RULE-d99f492f7c35: err.code === 'P2002'.
- Business operation: OP-API-095; DB sites: DB-660ddecf9804, DB-2258d4ecd9cc; event sites: EVENT-050.
- Helper calls: app.put, requireRole, parseInt, gstNo.toUpperCase, capitalize, prisma.salesEntry.update, prisma.$queryRaw, emitToAll, res.json, res.status(400).json, res.status, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(entryWithCounts)
```
```ts
res.status(400).json({ error: 'GST number is already present' })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/sales-entries.routes.ts","controller":"src/controllers/sales-entries.controller.ts","service":"src/services/sales-entries.service.ts"}.

## API-096: GET /brands

- Module: brands; handler: FN-7f7461a3e565; source: [backend/src/index.ts:3865](../../backend/src/index.ts#L3865).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-096; DB sites: DB-313a6ae52901; event sites: none direct.
- Helper calls: app.get, prisma.brand.findMany, res.json, res.status(500).json, res.status, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(brands)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (_req: Request, res: Response) => {
    try {
        const brands = await prisma.brand.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
        res.json(brands);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
}
```
- Proposed destinations: {"route":"src/routes/brands.routes.ts","controller":"src/controllers/brands.controller.ts","service":"src/services/brands.service.ts"}.

## API-097: POST /brands

- Module: brands; handler: FN-3b06c4434a96; source: [backend/src/index.ts:3874](../../backend/src/index.ts#L3874).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-6636e6ef9116: requireRole(['HOST']).
- Validation: RULE-36e8baa6699b: !name || !name.trim(); RULE-817f13c7509d: !sp; RULE-58b4c27e7f4e: existing; RULE-dfb66c6f7ec4: existing.isActive.
- Business operation: OP-API-097; DB sites: DB-d9269a54ef1d, DB-1b46954d466e, DB-d203ffb0bf97, DB-54cc01ea006b; event sites: EVENT-051, EVENT-052.
- Helper calls: app.post, requireRole, name.trim, res.status(400).json, res.status, prisma.user.findUnique, bcrypt.compare, res.status(401).json, capitalize, prisma.brand.findFirst, prisma.brand.update, emitToAll, res.status(201).json, prisma.brand.create, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Brand name is required' })
```
```ts
res.status(400).json({ error: 'Secret password is required' })
```
```ts
res.status(401).json({ error: 'Invalid secret password' })
```
```ts
res.status(400).json({ error: 'Brand already exists' })
```
```ts
res.status(201).json(brand)
```
```ts
res.status(201).json(brand)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/brands.routes.ts","controller":"src/controllers/brands.controller.ts","service":"src/services/brands.service.ts"}.

## API-098: PUT /brands/:id

- Module: brands; handler: FN-ba7d31ba8fbb; source: [backend/src/index.ts:3899](../../backend/src/index.ts#L3899).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-7b46e4090368: requireRole(['HOST']).
- Validation: RULE-f229227b211e: !name || !name.trim(); RULE-b22d8d400391: !sp; RULE-b16514c0021c: err.code === 'P2002'.
- Business operation: OP-API-098; DB sites: DB-70799c8db9a5, DB-b578efc3a6b2; event sites: EVENT-053.
- Helper calls: app.put, requireRole, parseInt, name.trim, res.status(400).json, res.status, prisma.user.findUnique, bcrypt.compare, res.status(401).json, capitalize, prisma.brand.update, emitToAll, res.json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Brand name is required' })
```
```ts
res.status(400).json({ error: 'Secret password is required' })
```
```ts
res.status(401).json({ error: 'Invalid secret password' })
```
```ts
res.json(brand)
```
```ts
res.status(400).json({ error: 'Brand already exists' })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/brands.routes.ts","controller":"src/controllers/brands.controller.ts","service":"src/services/brands.service.ts"}.

## API-099: DELETE /brands/:id

- Module: brands; handler: FN-de9fcf262627; source: [backend/src/index.ts:3919](../../backend/src/index.ts#L3919).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-cb1545a501b2: requireRole(['HOST']); RULE-45f91865a316: socket.data.user?.brandName === brand.name.
- Validation: RULE-a62408d95bc6: !sp.
- Business operation: OP-API-099; DB sites: DB-321fb5004adb, DB-865786e1b86e, DB-c847a300a041, DB-d59f6519083d, DB-aecffbbfb242; event sites: EVENT-054.
- Helper calls: app.delete, requireRole, parseInt, res.status(400).json, res.status, prisma.user.findUnique, bcrypt.compare, res.status(401).json, prisma.brand.findUnique, res.status(404).json, prisma.user.findMany, prisma.brand.update, prisma.user.updateMany, io.sockets.sockets.values, revokeSockets, emitToAll, res.json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Secret password is required' })
```
```ts
res.status(401).json({ error: 'Invalid secret password' })
```
```ts
res.status(404).json({ error: 'Brand not found' })
```
```ts
res.json({ success: true, brand: updated })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/brands.routes.ts","controller":"src/controllers/brands.controller.ts","service":"src/services/brands.service.ts"}.

## API-100: GET /brands/:brandName/products

- Module: brands; handler: FN-1fc79bdbbea1; source: [backend/src/index.ts:3950](../../backend/src/index.ts#L3950).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: RULE-0f4f268b3abc: !brandName.
- Business operation: OP-API-100; DB sites: DB-ba8fb4cf1205; event sites: none direct.
- Helper calls: app.get, res.status(400).json, res.status, prisma.brandProduct.findMany, res.json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Brand name is required' })
```
```ts
res.json(products)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/brands.routes.ts","controller":"src/controllers/brands.controller.ts","service":"src/services/brands.service.ts"}.

## API-101: POST /brands/:brandName/products

- Module: brands; handler: FN-1af2e7b819b5; source: [backend/src/index.ts:3965](../../backend/src/index.ts#L3965).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-a67866c355f4: requireRole(['HOST']).
- Validation: RULE-02515a030ec8: !brandName || !Array.isArray(products) || !products.length || products.length > 10000 || !['replace', 'merge'].includes(mode); RULE-8020ebdbb545: !product || typeof product.code !== 'string' || !product.code.trim() || product.code.trim().length > 100 ||
            typeof product.configuration !== 'string' || !product.configuration.trim() || product.configuration.trim().length > 500; RULE-17b91cb030c5: codes.has(code).
- Business operation: OP-API-101; DB sites: DB-574e55847fe5, DB-e76138e3a64b, DB-1a8615404934; event sites: none direct.
- Helper calls: app.post, requireRole, Array.isArray, ['replace', 'merge'].includes, res.status(400).json, res.status, product.code.trim, product.configuration.trim, codes.has, codes.add, data.push, serializable, tx.brand.findFirst, tx.brandProduct.deleteMany, tx.brandProduct.createMany, res.status(404).json, res.json, console.error, res.status(500).json. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'A brand, 1-10000 products and replace or merge mode are required' })
```
```ts
res.status(400).json({ error: 'Each product needs a code (1-100 characters) and configuration (1-500 characters)' })
```
```ts
res.status(400).json({ error: `Duplicate product code: ${code}` })
```
```ts
res.status(404).json({ error: 'Brand not found' })
```
```ts
res.json({ success: true, count, skipped: data.length - count, mode })
```
```ts
res.status(500).json({ error: 'Failed to import products' })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/brands.routes.ts","controller":"src/controllers/brands.controller.ts","service":"src/services/brands.service.ts"}.

## API-102: DELETE /brands/:brandName/products

- Module: brands; handler: FN-e22721843c7a; source: [backend/src/index.ts:3999](../../backend/src/index.ts#L3999).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-41effb55522d: requireRole(['HOST']).
- Validation: RULE-6486503d50c4: !brandName.
- Business operation: OP-API-102; DB sites: DB-b99f355b0e48; event sites: none direct.
- Helper calls: app.delete, requireRole, res.status(400).json, res.status, prisma.brandProduct.deleteMany, res.json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Brand name is required' })
```
```ts
res.json({ success: true, deletedCount: result.count })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
    const { brandName } = req.params;
    if (!brandName) return res.status(400).json({ error: 'Brand name is required' });
    try {
        const result = await prisma.brandProduct.deleteMany({ where: { brandName } });
        res.json({ success: true, deletedCount: result.count });
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
}
```
- Proposed destinations: {"route":"src/routes/brands.routes.ts","controller":"src/controllers/brands.controller.ts","service":"src/services/brands.service.ts"}.

## API-103: GET /locations

- Module: locations; handler: FN-475d36195027; source: [backend/src/index.ts:4014](../../backend/src/index.ts#L4014).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: none. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: No classified inline authorization; inspect middleware and complete handler below.
- Validation: No classified 400 guard; inspect branches/helper validation.
- Business operation: OP-API-103; DB sites: DB-77d7a34c8023; event sites: none direct.
- Helper calls: app.get, prisma.location.findMany, res.json, res.status(500).json, res.status, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.json(locations)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (_req: Request, res: Response) => {
    try {
        const locations = await prisma.location.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
        res.json(locations);
    } catch (err: any) {
        res.status(500).json({ error: String(err) });
    }
}
```
- Proposed destinations: {"route":"src/routes/locations.routes.ts","controller":"src/controllers/locations.controller.ts","service":"src/services/locations.service.ts"}.

## API-104: POST /locations

- Module: locations; handler: FN-8f082b2b1ab8; source: [backend/src/index.ts:4023](../../backend/src/index.ts#L4023).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-6ddc6450e802: requireRole(['HOST']).
- Validation: RULE-f450eb89bfd6: !name || !name.trim(); RULE-1c9b810a2dc7: !sp; RULE-b4bf8963e5c3: existing; RULE-9163f520a83d: existing.isActive.
- Business operation: OP-API-104; DB sites: DB-dd796a4647d8, DB-2bf0d14cde73, DB-9a7f83fbbfbc, DB-2a56e9467498; event sites: EVENT-055, EVENT-056.
- Helper calls: app.post, requireRole, name.trim, res.status(400).json, res.status, prisma.user.findUnique, bcrypt.compare, res.status(401).json, capitalize, prisma.location.findFirst, prisma.location.update, emitToAll, res.status(201).json, prisma.location.create, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Location name is required' })
```
```ts
res.status(400).json({ error: 'Secret password is required' })
```
```ts
res.status(401).json({ error: 'Invalid secret password' })
```
```ts
res.status(400).json({ error: 'Location already exists' })
```
```ts
res.status(201).json(location)
```
```ts
res.status(201).json(location)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/locations.routes.ts","controller":"src/controllers/locations.controller.ts","service":"src/services/locations.service.ts"}.

## API-105: PUT /locations/:id

- Module: locations; handler: FN-1ca6ddf11eea; source: [backend/src/index.ts:4048](../../backend/src/index.ts#L4048).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-15afa2f49414: requireRole(['HOST']).
- Validation: RULE-9f31ce4c2615: !name || !name.trim(); RULE-dd7c8849441a: !sp; RULE-157fa530dbe3: err.code === 'P2002'.
- Business operation: OP-API-105; DB sites: DB-18793a6986f1, DB-d0c5087d5763; event sites: EVENT-057.
- Helper calls: app.put, requireRole, parseInt, name.trim, res.status(400).json, res.status, prisma.user.findUnique, bcrypt.compare, res.status(401).json, capitalize, prisma.location.update, emitToAll, res.json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Location name is required' })
```
```ts
res.status(400).json({ error: 'Secret password is required' })
```
```ts
res.status(401).json({ error: 'Invalid secret password' })
```
```ts
res.json(location)
```
```ts
res.status(400).json({ error: 'Location already exists' })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/locations.routes.ts","controller":"src/controllers/locations.controller.ts","service":"src/services/locations.service.ts"}.

## API-106: DELETE /locations/:id

- Module: locations; handler: FN-01077a8d1fb1; source: [backend/src/index.ts:4068](../../backend/src/index.ts#L4068).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-412e572e04aa: requireRole(['HOST']).
- Validation: RULE-337996c1374e: !sp.
- Business operation: OP-API-106; DB sites: DB-1f57dbcc9828, DB-ac8e6c26ed7f, DB-c9319b8abc0f, DB-f68b1ef9d39e, DB-63569191595f; event sites: EVENT-058, EVENT-059.
- Helper calls: app.delete, requireRole, parseInt, res.status(400).json, res.status, prisma.user.findUnique, bcrypt.compare, res.status(401).json, prisma.location.findUnique, res.status(404).json, prisma.location.update, prisma.order.findMany, (order.dispatchFrom || '').split(',').filter(l => l.trim() !== location.name).join, (order.dispatchFrom || '').split(',').filter, (order.dispatchFrom || '').split, l.trim, prisma.order.update, emitToAll, res.json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Secret password is required' })
```
```ts
res.status(401).json({ error: 'Invalid secret password' })
```
```ts
res.status(404).json({ error: 'Location not found' })
```
```ts
res.json({ success: true, location: updated })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/locations.routes.ts","controller":"src/controllers/locations.controller.ts","service":"src/services/locations.service.ts"}.

## API-107: GET /orders

- Module: orders; handler: FN-0c0ae7f017a1; source: [backend/src/index.ts:4114](../../backend/src/index.ts#L4114).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.query. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-e28f2091a8db: !req.user || !ORDER_PAGE_ROLES.includes(req.user.role).
- Validation: RULE-8150c807d1ed: status && status !== 'ALL'; RULE-eb87e31e1a28: !['PENDING', 'ON_HOLD', 'BILLED', 'COMPLETED', 'CANCELLED'].includes(status); RULE-db42769ae12f: err instanceof InputError.
- Business operation: OP-API-107; DB sites: DB-3a21fa7f959e; event sites: none direct.
- Helper calls: app.get, ORDER_PAGE_ROLES.includes, res.status(403).json, res.status, orderScope, parseDateRange, ['PENDING', 'ON_HOLD', 'BILLED', 'COMPLETED', 'CANCELLED'].includes, prisma.order.findMany, res.json, res.status(400).json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(403).json({ error: 'Insufficient permissions' })
```
```ts
res.json(orders)
```
```ts
res.status(400).json({ error: err.message })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/orders.routes.ts","controller":"src/controllers/orders.controller.ts","service":"src/services/orders.service.ts"}.

## API-108: POST /orders

- Module: orders; handler: FN-a09d3c4c5547; source: [backend/src/index.ts:4150](../../backend/src/index.ts#L4150).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-43a676fae30f: !req.user || !ORDER_PAGE_ROLES.includes(req.user.role) || req.user.role === 'COMPANY_BASED_ACCESS'.
- Validation: RULE-030939c12857: !salesEntryId || !orderRemark || !orderRemark.trim() || !dispatchFrom || !dispatchFrom.trim(); RULE-01f05b2436e7: !orderBrandName || !orderBrandName.trim(); RULE-d3653b991700: !brandExists.
- Business operation: OP-API-108; DB sites: DB-5e543c6d18a2, DB-44bfe33f5f99, DB-3e834bee2864; event sites: EVENT-060.
- Helper calls: app.post, ORDER_PAGE_ROLES.includes, res.status(403).json, res.status, orderRemark.trim, dispatchFrom.trim, res.status(400).json, orderBrandName.trim, prisma.brand.findFirst, prisma.salesEntry.findUnique, Number, res.status(404).json, prisma.order.create, ORDER_ACTION_ROLES.includes, orderBrandName!.trim, emitToAll, res.status(201).json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(403).json({ error: 'Insufficient permissions' })
```
```ts
res.status(400).json({ error: 'salesEntryId, orderRemark and dispatchFrom are required' })
```
```ts
res.status(400).json({ error: 'brandName is required' })
```
```ts
res.status(400).json({ error: 'Invalid or inactive brand' })
```
```ts
res.status(404).json({ error: 'Sales entry not found' })
```
```ts
res.status(201).json(order)
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/orders.routes.ts","controller":"src/controllers/orders.controller.ts","service":"src/services/orders.service.ts"}.

## API-109: PUT /orders/:id

- Module: orders; handler: FN-8ff3181318ed; source: [backend/src/index.ts:4198](../../backend/src/index.ts#L4198).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-d2283f899c8d: requireRole(['HOST']).
- Validation: RULE-39bc260a0ef9: !Number.isSafeInteger(orderId) || orderId < 1; RULE-9e09b206563b: brandName; RULE-9456b2ddbdde: !brandExists.
- Business operation: OP-API-109; DB sites: DB-a2e31d776100, DB-70d8e26912a2, DB-2065b8757cc3; event sites: EVENT-061.
- Helper calls: app.put, requireRole, Number, Number.isSafeInteger, res.status(400).json, res.status, serializable, tx.order.findUnique, tx.brand.findFirst, brandName.trim, tx.order.update, orderRemark.trim, emitToAll, res.json, res.status(err.status).json, res.status(409).json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Invalid order ID' })
```
```ts
res.json(updated)
```
```ts
res.status(err.status).json({ error: err.message })
```
```ts
res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/orders.routes.ts","controller":"src/controllers/orders.controller.ts","service":"src/services/orders.service.ts"}.

## API-110: POST /orders/:id/hold

- Module: orders; handler: FN-b5dfe69cf7fd; source: [backend/src/index.ts:4238](../../backend/src/index.ts#L4238).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-b2f5341f496c: !req.user || !ORDER_ACTION_ROLES.includes(req.user.role).
- Validation: RULE-e496a376b125: !Number.isSafeInteger(orderId) || orderId < 1; RULE-389185a024d6: !remark || !remark.trim(); RULE-3e971941b4fb: ['CANCELLED', 'COMPLETED'].includes(order.status).
- Business operation: OP-API-110; DB sites: DB-3f69870b1c6a, DB-5b3efff07ee1, DB-16882fd6954b; event sites: EVENT-062.
- Helper calls: app.post, ORDER_ACTION_ROLES.includes, res.status(403).json, res.status, Number, Number.isSafeInteger, res.status(400).json, remark.trim, serializable, tx.order.findUnique, ['CANCELLED', 'COMPLETED'].includes, order.status.toLowerCase, tx.orderHold.create, tx.order.update, emitToAll, res.json, res.status(err.status).json, res.status(409).json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(403).json({ error: 'Insufficient permissions' })
```
```ts
res.status(400).json({ error: 'Invalid order ID' })
```
```ts
res.status(400).json({ error: 'Hold remark is required' })
```
```ts
res.json(updated)
```
```ts
res.status(err.status).json({ error: err.message })
```
```ts
res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/orders.routes.ts","controller":"src/controllers/orders.controller.ts","service":"src/services/orders.service.ts"}.

## API-111: POST /orders/:id/bill

- Module: orders; handler: FN-0fb5e46c632e; source: [backend/src/index.ts:4281](../../backend/src/index.ts#L4281).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-e045887cacfe: !req.user || !ORDER_ACTION_ROLES.includes(req.user.role).
- Validation: RULE-f2181805e104: !Number.isSafeInteger(orderId) || orderId < 1; RULE-c8e738e75bc8: !billingRemark || !billingRemark.trim(); RULE-11182618cb5a: ['CANCELLED', 'COMPLETED', 'BILLED'].includes(order.status).
- Business operation: OP-API-111; DB sites: DB-35df146aa87e, DB-c3be8de7f15a; event sites: EVENT-063.
- Helper calls: app.post, ORDER_ACTION_ROLES.includes, res.status(403).json, res.status, Number, Number.isSafeInteger, res.status(400).json, billingRemark.trim, serializable, tx.order.findUnique, ['CANCELLED', 'COMPLETED', 'BILLED'].includes, order.status.toLowerCase, tx.order.update, emitToAll, res.json, res.status(err.status).json, res.status(409).json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(403).json({ error: 'Insufficient permissions' })
```
```ts
res.status(400).json({ error: 'Invalid order ID' })
```
```ts
res.status(400).json({ error: 'Billing remark is required' })
```
```ts
res.json(updated)
```
```ts
res.status(err.status).json({ error: err.message })
```
```ts
res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/orders.routes.ts","controller":"src/controllers/orders.controller.ts","service":"src/services/orders.service.ts"}.

## API-112: POST /orders/:id/complete

- Module: orders; handler: FN-8e0424d40cff; source: [backend/src/index.ts:4321](../../backend/src/index.ts#L4321).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-243c9650cbd9: !req.user || !ORDER_ACTION_ROLES.includes(req.user.role).
- Validation: RULE-2c673896a645: !Number.isSafeInteger(orderId) || orderId < 1; RULE-d8dfcdbf8c9a: !completionRemark || !completionRemark.trim(); RULE-d7ba8aa3f207: order.status !== 'BILLED'.
- Business operation: OP-API-112; DB sites: DB-6cc4449bd5e4, DB-00110fbec2f4; event sites: EVENT-064.
- Helper calls: app.post, ORDER_ACTION_ROLES.includes, res.status(403).json, res.status, Number, Number.isSafeInteger, res.status(400).json, completionRemark.trim, serializable, tx.order.findUnique, tx.order.update, emitToAll, res.json, res.status(err.status).json, res.status(409).json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(403).json({ error: 'Insufficient permissions' })
```
```ts
res.status(400).json({ error: 'Invalid order ID' })
```
```ts
res.status(400).json({ error: 'Completion remark is required' })
```
```ts
res.json(updated)
```
```ts
res.status(err.status).json({ error: err.message })
```
```ts
res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/orders.routes.ts","controller":"src/controllers/orders.controller.ts","service":"src/services/orders.service.ts"}.

## API-113: POST /orders/:id/cancel

- Module: orders; handler: FN-487fba95b94b; source: [backend/src/index.ts:4361](../../backend/src/index.ts#L4361).
- Middleware: authMiddleware.
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-3dec16f3eed6: !req.user || !ORDER_PAGE_ROLES.includes(req.user.role); RULE-de6c72acdb01: !canCancelOrder(req.user!, order).
- Validation: RULE-6caa639259b5: !Number.isSafeInteger(orderId) || orderId < 1; RULE-4141c96eb5c0: ['CANCELLED', 'COMPLETED'].includes(order.status).
- Business operation: OP-API-113; DB sites: DB-4ff69942157e, DB-079575687756; event sites: EVENT-065.
- Helper calls: app.post, ORDER_PAGE_ROLES.includes, res.status(403).json, res.status, Number, Number.isSafeInteger, res.status(400).json, serializable, tx.order.findUnique, canCancelOrder, ['CANCELLED', 'COMPLETED'].includes, order.status.toLowerCase, tx.order.update, emitToAll, res.json, res.status(err.status).json, res.status(409).json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(403).json({ error: 'Insufficient permissions' })
```
```ts
res.status(400).json({ error: 'Invalid order ID' })
```
```ts
res.json(updated)
```
```ts
res.status(err.status).json({ error: err.message })
```
```ts
res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/orders.routes.ts","controller":"src/controllers/orders.controller.ts","service":"src/services/orders.service.ts"}.

## API-114: POST /orders/:id/revert

- Module: orders; handler: FN-a56c58dd3970; source: [backend/src/index.ts:4397](../../backend/src/index.ts#L4397).
- Middleware: authMiddleware → requireRole(['HOST']).
- Authentication: Bearer JWT + live account/credential stamp.
- Request sources: req.params.id, req.body. Headers: global Origin/Content-Type; Authorization for session routes; x-device-id/user-agent/x-forwarded-for for rate-limit flows.
- Authorization: RULE-d1c7ea8cb959: requireRole(['HOST']).
- Validation: RULE-d71c21ce08f0: !Number.isSafeInteger(orderId) || orderId < 1; RULE-67db732d9e5e: !secretPassword || !targetStatus; RULE-10ffce3ce719: !['ON_HOLD', 'BILLED', 'PENDING'].includes(targetStatus); RULE-a421e1916534: order.status !== 'CANCELLED'.
- Business operation: OP-API-114; DB sites: DB-e47f9b3e754b, DB-d38c57a6e5fa, DB-6f04d8452293; event sites: EVENT-066.
- Helper calls: app.post, requireRole, Number, Number.isSafeInteger, res.status(400).json, res.status, ['ON_HOLD', 'BILLED', 'PENDING'].includes, verifyHostCredential, serializable, assertHostCredentialUnchanged, tx.order.findUnique, tx.orderHold.create, remark.trim, tx.order.update, emitToAll, res.json, res.status(err.status).json, res.status(409).json, res.status(500).json, String. Resolve helper function records and imported modules for transitive DB/auth effects.
- Responses (exact static expressions, not runtime schemas):
```ts
res.status(400).json({ error: 'Invalid order ID' })
```
```ts
res.status(400).json({ error: 'secretPassword and targetStatus are required' })
```
```ts
res.status(400).json({ error: 'targetStatus must be ON_HOLD, BILLED, or PENDING' })
```
```ts
res.json(updated)
```
```ts
res.status(err.status).json({ error: err.message })
```
```ts
res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' })
```
```ts
res.status(500).json({ error: String(err) })
```
- Complete handler implementation (preserves input destructuring, branches, errors, payload expressions and side effects):
```ts
async (req: Request, res: Response) => {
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
}
```
- Proposed destinations: {"route":"src/routes/orders.routes.ts","controller":"src/controllers/orders.controller.ts","service":"src/services/orders.service.ts"}.

<!-- artifact supplement -->
## Legacy artifact-only routes

The canonical src and npm-start dist/index.js each register 114 route pairs. A separately invocable legacy dist/src/index.js registers nine routes, including **two additional route pairs** (116 across all variants). It does not run via current npm start; deployment use is unverified. Do not merge its insecure auth/response behavior into the canonical baseline. All 239 generated function bodies and 218 generated database sites are recorded separately in baseline.json.artifactInventory to avoid duplicate source counts. Generated source-map JSON embeds historical source; maps are hashed artifacts, not independent executing implementations.

### API-LEGACY-001: GET /customers/search

- Module: customers; source: [backend/dist/src/index.js:114](../../backend/dist/src/index.js#L114); handler: inline callback.
- Middleware: JSON then CORS, then handler; authentication: None: no route-level auth; only JSON/CORS globals in legacy entry; authorization: No role/ownership restriction.
- Requests, validation, queries, business rules, responses and errors are the exact handler below. No socket/email side effects.
- GET search coerces query phone/email to strings, requires one, OR-matches exact values, includes calls ordered by createdAt desc; missing customer is HTTP 404 with null body.
- POST accepts name/phone and optional email/address; validates truthiness, upserts by phone, returns the ORM customer; catches HTTP 500 and conditionally includes error details in development. Logs customer data. No transaction spanning other writes.
- Migration operation: OP-API-LEGACY-001; destination: Pending deployment owner decision; if required, customers controller/service/repository with explicitly approved auth contract.

```js
async (req, res) => {
    try {
        const phone = String(req.query.phone || '');
        const email = String(req.query.email || '');
        if (!phone && !email) {
            return res.status(400).json({ error: 'Either phone or email is required' });
        }
        const where = {
            OR: [
                phone ? { phone } : undefined,
                email ? { email } : undefined,
            ].filter(Boolean)
        };
        const customer = await prisma.customer.findFirst({
            where,
            include: { calls: { orderBy: { createdAt: 'desc' } } }
        });
        if (!customer)
            return res.status(404).json(null);
        res.json(customer);
    }
    catch (err) {
        console.error('Error searching customer:', err);
        res.status(500).json({ error: 'Failed to search customer' });
    }
}
```

### API-LEGACY-002: POST /customers

- Module: customers; source: [backend/dist/src/index.js:140](../../backend/dist/src/index.js#L140); handler: inline callback.
- Middleware: JSON then CORS, then handler; authentication: None: no route-level auth; only JSON/CORS globals in legacy entry; authorization: No role/ownership restriction.
- Requests, validation, queries, business rules, responses and errors are the exact handler below. No socket/email side effects.
- GET search coerces query phone/email to strings, requires one, OR-matches exact values, includes calls ordered by createdAt desc; missing customer is HTTP 404 with null body.
- POST accepts name/phone and optional email/address; validates truthiness, upserts by phone, returns the ORM customer; catches HTTP 500 and conditionally includes error details in development. Logs customer data. No transaction spanning other writes.
- Migration operation: OP-API-LEGACY-002; destination: Pending deployment owner decision; if required, customers controller/service/repository with explicitly approved auth contract.

```js
async (req, res) => {
    const { name, phone, email, address } = req.body;
    if (!name || !phone) {
        return res.status(400).json({ error: 'Name and phone are required' });
    }
    try {
        console.log('Creating/updating customer with:', { name, phone, email, address });
        const updateData = { name };
        const createData = { name, phone };
        if (email !== undefined) {
            updateData.email = email;
            createData.email = email;
        }
        if (address !== undefined) {
            updateData.address = address;
            createData.address = address;
        }
        const customer = await prisma.customer.upsert({
            where: { phone },
            update: updateData,
            create: createData,
        });
        console.log('Customer processed successfully:', customer);
        res.json(customer);
    }
    catch (err) {
        console.error('Error in customer upsert:', {
            message: err.message,
            stack: err.stack,
            code: err.code,
            meta: err.meta
        });
        res.status(500).json({
            error: 'Failed to process customer',
            details: process.env.NODE_ENV === 'development' ? err.message : undefined
        });
    }
}
```

