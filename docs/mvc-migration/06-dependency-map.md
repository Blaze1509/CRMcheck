# Dependencies and execution flows

```mermaid
flowchart TD
  Startup[server bootstrap] --> DB[Prisma PostgreSQL]
  Startup --> Jobs[cleanup and keep alive timers]
  HTTP[HTTP request] --> JSON[JSON parser]
  JSON --> Cookie[cookie parser]
  Cookie --> Cache[private no-store]
  Cache --> CORS[CORS origin policy]
  CORS --> Route[ordered route registration]
  Route --> Auth[session or public token middleware]
  Auth --> RBAC[role and record rules]
  RBAC --> Handler[inline route handler]
  Handler --> Services[interactions history reports]
  Handler --> DB
  Services --> DB
  Handler --> Mail[SMTP]
  Handler --> Publish[scoped Socket.IO publication]
  Handler --> Response[HTTP response]
  Socket[Socket.IO handshake] --> Session[live account and credential stamp]
  Session --> Room[server chosen user room]
  Room --> Publish
```

Bootstrap: [backend/src/index.ts:4496](../../backend/src/index.ts#L4496) calls initializeDatabase → withRetry($connect) → user count → deletes notifications older than 24h → conditional keep alive → listen. Additional interval registrations occur at module evaluation, before listen. Importing index.ts has operational side effects.

Session: [backend/src/utils/sessionAuth.ts:26](../../backend/src/utils/sessionAuth.ts#L26) verifies HS256 JWT, integer id and exp; -1 selects env-backed SPECIAL_ADMIN, positive IDs query current user with at most 2 transient read attempts. credentialStamp and timingSafeEqual bind password hash, current username/role/brand. authMiddleware sets request-local public profile, returns 401 for bad tokens and 503 with Retry-After for unavailable auth. No cross-request account cache. requireRole applies after authentication; record scope remains endpoint-specific.

Transactions: [backend/src/utils/transaction.ts:2](../../backend/src/utils/transaction.ts#L2) owns Serializable, maxWait 5s/timeout 10s, retries P2034 at most twice after the first attempt (25ms/50ms). Interactions upsert customer → insert call/service → increment counters within one client. User deletion, brand product replacement, location deletion and order changes use serializable callbacks. Bulk call/service deletion use Prisma array transactions after eligibility reads outside the transaction; side effects follow commit and are not atomic with it. Host credential verification separates CPU hashing from the write transaction and rechecks exact credentials for protected operations that call the helper. Preserve each current boundary; do not wrap all flows in a new transaction silently.

Realtime: [backend/src/index.ts:4457](../../backend/src/index.ts#L4457) authenticates handshake.auth.token, stores server-derived identity/expiry, joins user:id room, schedules expiry force_logout and disconnect; disconnect clears timer. emitToAll applies canReceiveEvent per record/role and sends call_removed/order_removed when records leave an engineer/personal/company view. User/brand changes can revoke sockets. The payload expressions and all event sites below are canonical static evidence; no live socket test was executed.

Shared state: otpCache Map, usedShareTokens Set, timer handles and singleton Prisma/Socket.IO/SMTP clients are captured by closures. State is process-local. WebSocket and mail side effects have no durable outbox. Runtime retryDatabaseRead is read-only by contract; legacy withRetry should remain constrained to observed read/connect use sites.

## Local import graph

- backend/src/index.ts:1 → backend/src/utils/databaseConnection.ts
- backend/src/index.ts:14 → backend/src/utils/progressiveLimiter.ts
- backend/src/index.ts:16 → backend/src/utils/sessionAuth.ts
- backend/src/index.ts:17 → backend/src/utils/accountVerification.ts
- backend/src/index.ts:18 → backend/src/utils/keepAlive.ts
- backend/src/index.ts:19 → backend/src/utils/authorization.ts
- backend/src/index.ts:20 → backend/src/utils/transaction.ts
- backend/src/index.ts:21 → backend/src/utils/httpError.ts
- backend/src/index.ts:22 → backend/src/services/interactions.ts
- backend/src/index.ts:23 → backend/src/utils/queryFilters.ts
- backend/src/index.ts:24 → backend/src/services/reportQueries.ts
- backend/src/index.ts:25 → backend/src/services/customerHistory.ts
- backend/src/services/customerHistory.ts:2 → backend/src/utils/authorization.ts (type-only)
- backend/src/services/customerHistory.ts:3 → backend/src/utils/httpError.ts
- backend/src/services/interactions.ts:2 → backend/src/utils/transaction.ts
- backend/src/utils/accountVerification.ts:3 → backend/src/utils/httpError.ts
- backend/src/utils/progressiveLimiter.ts:4 → backend/src/utils/transaction.ts
- backend/src/utils/sessionAuth.ts:1 → backend/src/utils/databaseConnection.ts
- backend/src/utils/sessionAuth.ts:5 → backend/src/utils/authorization.ts (type-only)
- backend/tests/backendPerformance.test.ts:1 → backend/src/services/customerHistory.ts
- backend/tests/backendPerformance.test.ts:5 → backend/src/utils/accountVerification.ts
- backend/tests/backendPerformance.test.ts:6 → backend/src/utils/keepAlive.ts
- backend/tests/queries.test.ts:3 → backend/src/utils/queryFilters.ts
- backend/tests/queries.test.ts:4 → backend/src/services/reportQueries.ts
- backend/tests/reports.database.test.ts:5 → backend/src/services/reportQueries.ts
- backend/tests/reports.database.test.ts:6 → backend/src/utils/queryFilters.ts
- backend/tests/security.test.ts:1 → backend/src/utils/databaseConnection.ts
- backend/tests/security.test.ts:5 → backend/src/utils/sessionAuth.ts
- backend/tests/security.test.ts:6 → backend/src/utils/authorization.ts
- backend/tests/transactions.test.ts:3 → backend/src/utils/transaction.ts
- backend/tests/transactions.test.ts:4 → backend/src/services/interactions.ts
- backend/tests/transactions.test.ts:5 → backend/src/utils/progressiveLimiter.ts

Static local import cycles found: 0. This does not establish absence of cycles inside third-party packages or dynamic runtime coupling. Function call sites, lexical callers, imported bindings and callback parents are in baseline.json. A caller using an alias, injected callback or object method may not resolve to one target; do not treat unreferenced functions as proven dead code.

## Repeated logic and coupling

- City/category/brand/location create paths repeat lookup/reactivation/uniqueness/emit patterns, with differing policies; service-category behavior differs.
- Three service share-submit variants and call submission repeat token validation, input checks, customer creation and one-use consumption. Keep aliases and subtle type/expiry/error differences.
- Completion/repair/warranty/check/delivery and order transitions repeat state reads/guards/mutations/events, with inconsistent transaction coverage.
- Bulk deletion duplicates eligibility, secret check, history, notifications, mail, result export; absence of other HOST accounts suppresses its broadcast path.
- Login/secret/OTP flows repeat lockout responses. Duplicated ORDER_PAGE/ACTION constants coexist with utility ORDER_READ/WRITE constants.
- HTTP details, ORM types, process.env, mail HTML and socket policies share one module; layer extraction changes closure dependencies and side-effect ordering unless made explicit.

## Middleware registrations

- MW-001: [backend/src/index.ts:192](../../backend/src/index.ts#L192) → app.use(express.json())
- MW-002: [backend/src/index.ts:193](../../backend/src/index.ts#L193) → app.use(cookieParser())
- MW-003: [backend/src/index.ts:195](../../backend/src/index.ts#L195) → app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'private, no-store');
    next();
})
- MW-004: [backend/src/index.ts:200](../../backend/src/index.ts#L200) → app.use(cors({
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
}))
- MW-005: [backend/src/index.ts:4457](../../backend/src/index.ts#L4457) → io.use(async (socket, next) => {
    try {
        const token = socket.handshake.auth?.token;
        if (typeof token !== 'string') return next(new Error('Authentication required'));
        const user = await authenticateSession(prisma, token, JWT_SECRET);
        if (!user) return next(new Error('Invalid token'));
        socket.data.user = user;
        socket.data.expiresAt = (jwt.decode(token) as jwt.JwtPayload).exp! * 1000;
        next();
    } catch { next(new Error('Authentication is temporarily unavailable')); }
})
- MW-006: [backend/src/index.ts:4479](../../backend/src/index.ts#L4479) → app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
    console.error('Unhandled error:', err);
    
    // Don't leak error details in production
    if (process.env.NODE_ENV === 'production') {
        res.status(500).json({ error: 'Internal server error' });
    } else {
        res.status(500).json({ error: err.message, stack: err.stack });
    }
})
- MW-007: [backend/src/index.ts:4491](../../backend/src/index.ts#L4491) → app.use('*', (req: Request, res: Response) => {
    res.status(404).json({ error: 'Route not found' });
})

## Events and exact payload expressions

- EVENT-001: [backend/src/index.ts:418](../../backend/src/index.ts#L418) socket.emit, event `event`, payload/callback:

```ts
data
```

- EVENT-002: [backend/src/index.ts:420](../../backend/src/index.ts#L420) socket.emit, event `'call_removed'`, payload/callback:

```ts
{ id: data.id }
```

- EVENT-003: [backend/src/index.ts:422](../../backend/src/index.ts#L422) socket.emit, event `'order_removed'`, payload/callback:

```ts
{ id: data.id }
```

- EVENT-004: [backend/src/index.ts:427](../../backend/src/index.ts#L427) io.to(`user:${userId}`).emit, event `'force_logout'`, payload/callback:

```ts
{ message: 'Your account has changed. Please log in again.' }
```

- EVENT-005: [backend/src/index.ts:1197](../../backend/src/index.ts#L1197) emitToAll, event `'user_created'`, payload/callback:

```ts
userResponse
```

- EVENT-006: [backend/src/index.ts:1278](../../backend/src/index.ts#L1278) emitToAll, event `'user_updated'`, payload/callback:

```ts
user
```

- EVENT-007: [backend/src/index.ts:1308](../../backend/src/index.ts#L1308) emitToAll, event `'call_updated'`, payload/callback:

```ts
{
            ...call, assignedTo: null, status: 'PENDING', assignedAt: null, assignedBy: null, engineerRemark: null
        }
```

- EVENT-008: [backend/src/index.ts:1311](../../backend/src/index.ts#L1311) emitToAll, event `'user_deleted_broadcast'`, payload/callback:

```ts
{ id: userId, username: currentUser.username }
```

- EVENT-009: [backend/src/index.ts:1380](../../backend/src/index.ts#L1380) emitToAll, event `'call_created'`, payload/callback:

```ts
call
```

- EVENT-010: [backend/src/index.ts:1433](../../backend/src/index.ts#L1433) emitToAll, event `'call_updated'`, payload/callback:

```ts
call
```

- EVENT-011: [backend/src/index.ts:1473](../../backend/src/index.ts#L1473) emitToAll, event `'call_assigned'`, payload/callback:

```ts
call
```

- EVENT-012: [backend/src/index.ts:1518](../../backend/src/index.ts#L1518) emitToAll, event `'call_completed'`, payload/callback:

```ts
updatedCall
```

- EVENT-013: [backend/src/index.ts:1572](../../backend/src/index.ts#L1572) emitToAll, event `'call_visited'`, payload/callback:

```ts
updatedCall
```

- EVENT-014: [backend/src/index.ts:1630](../../backend/src/index.ts#L1630) emitToAll, event `'dc_completed'`, payload/callback:

```ts
updatedCall
```

- EVENT-015: [backend/src/index.ts:1688](../../backend/src/index.ts#L1688) emitToAll, event `'call_updated'`, payload/callback:

```ts
updatedCall
```

- EVENT-016: [backend/src/index.ts:1737](../../backend/src/index.ts#L1737) emitToAll, event `'notification_created'`, payload/callback:

```ts
notification
```

- EVENT-017: [backend/src/index.ts:1868](../../backend/src/index.ts#L1868) emitToAll, event `'customer_updated'`, payload/callback:

```ts
customer
```

- EVENT-018: [backend/src/index.ts:2008](../../backend/src/index.ts#L2008) emitToAll, event `'calls_bulk_deleted'`, payload/callback:

```ts
{
                deletedBy: user!.username,
                deletedAt: new Date(),
                count: callsToDelete.length,
                deletedIds: callsToDelete.map(c => c.id)
            }
```

- EVENT-019: [backend/src/index.ts:2202](../../backend/src/index.ts#L2202) emitToAll, event `'city_created'`, payload/callback:

```ts
city
```

- EVENT-020: [backend/src/index.ts:2212](../../backend/src/index.ts#L2212) emitToAll, event `'city_created'`, payload/callback:

```ts
city
```

- EVENT-021: [backend/src/index.ts:2233](../../backend/src/index.ts#L2233) emitToAll, event `'city_updated'`, payload/callback:

```ts
city
```

- EVENT-022: [backend/src/index.ts:2258](../../backend/src/index.ts#L2258) emitToAll, event `'city_deleted'`, payload/callback:

```ts
{ id: cityId }
```

- EVENT-023: [backend/src/index.ts:2340](../../backend/src/index.ts#L2340) emitToAll, event `'area_created'`, payload/callback:

```ts
area
```

- EVENT-024: [backend/src/index.ts:2354](../../backend/src/index.ts#L2354) emitToAll, event `'area_created'`, payload/callback:

```ts
area
```

- EVENT-025: [backend/src/index.ts:2379](../../backend/src/index.ts#L2379) emitToAll, event `'area_updated'`, payload/callback:

```ts
area
```

- EVENT-026: [backend/src/index.ts:2398](../../backend/src/index.ts#L2398) emitToAll, event `'area_deleted'`, payload/callback:

```ts
{ id: areaId }
```

- EVENT-027: [backend/src/index.ts:2452](../../backend/src/index.ts#L2452) emitToAll, event `'category_created'`, payload/callback:

```ts
category
```

- EVENT-028: [backend/src/index.ts:2462](../../backend/src/index.ts#L2462) emitToAll, event `'category_created'`, payload/callback:

```ts
category
```

- EVENT-029: [backend/src/index.ts:2483](../../backend/src/index.ts#L2483) emitToAll, event `'category_updated'`, payload/callback:

```ts
category
```

- EVENT-030: [backend/src/index.ts:2507](../../backend/src/index.ts#L2507) emitToAll, event `'category_deleted'`, payload/callback:

```ts
{ id: categoryId }
```

- EVENT-031: [backend/src/index.ts:2551](../../backend/src/index.ts#L2551) emitToAll, event `'service_category_created'`, payload/callback:

```ts
category
```

- EVENT-032: [backend/src/index.ts:2575](../../backend/src/index.ts#L2575) emitToAll, event `'service_category_updated'`, payload/callback:

```ts
category
```

- EVENT-033: [backend/src/index.ts:2594](../../backend/src/index.ts#L2594) emitToAll, event `'service_category_deleted'`, payload/callback:

```ts
{ id: categoryId }
```

- EVENT-034: [backend/src/index.ts:2638](../../backend/src/index.ts#L2638) emitToAll, event `'service_created'`, payload/callback:

```ts
service
```

- EVENT-035: [backend/src/index.ts:2685](../../backend/src/index.ts#L2685) emitToAll, event `'service_updated'`, payload/callback:

```ts
service
```

- EVENT-036: [backend/src/index.ts:2721](../../backend/src/index.ts#L2721) emitToAll, event `'service_updated'`, payload/callback:

```ts
service
```

- EVENT-037: [backend/src/index.ts:2757](../../backend/src/index.ts#L2757) emitToAll, event `'service_updated'`, payload/callback:

```ts
service
```

- EVENT-038: [backend/src/index.ts:2811](../../backend/src/index.ts#L2811) emitToAll, event `'service_updated'`, payload/callback:

```ts
service
```

- EVENT-039: [backend/src/index.ts:2831](../../backend/src/index.ts#L2831) emitToAll, event `'service_updated'`, payload/callback:

```ts
service
```

- EVENT-040: [backend/src/index.ts:2849](../../backend/src/index.ts#L2849) emitToAll, event `'service_updated'`, payload/callback:

```ts
service
```

- EVENT-041: [backend/src/index.ts:2935](../../backend/src/index.ts#L2935) emitToAll, event `'services_bulk_deleted'`, payload/callback:

```ts
{
                deletedBy: user!.username,
                deletedAt: new Date(),
                count: servicesToDelete.length,
                serviceIds: servicesToDelete.map(s => s.id)
            }
```

- EVENT-042: [backend/src/index.ts:3329](../../backend/src/index.ts#L3329) emitToAll, event `'sales_entry_created'`, payload/callback:

```ts
entry
```

- EVENT-043: [backend/src/index.ts:3361](../../backend/src/index.ts#L3361) emitToAll, event `'sales_entry_created'`, payload/callback:

```ts
entry
```

- EVENT-044: [backend/src/index.ts:3463](../../backend/src/index.ts#L3463) emitToAll, event `'call_created'`, payload/callback:

```ts
call
```

- EVENT-045: [backend/src/index.ts:3526](../../backend/src/index.ts#L3526) emitToAll, event `'service_created'`, payload/callback:

```ts
service
```

- EVENT-046: [backend/src/index.ts:3585](../../backend/src/index.ts#L3585) emitToAll, event `'service_created'`, payload/callback:

```ts
service
```

- EVENT-047: [backend/src/index.ts:3746](../../backend/src/index.ts#L3746) emitToAll, event `'sales_entry_created'`, payload/callback:

```ts
entry
```

- EVENT-048: [backend/src/index.ts:3776](../../backend/src/index.ts#L3776) emitToAll, event `'sales_log_created'`, payload/callback:

```ts
{ salesEntryId: entryId, log }
```

- EVENT-049: [backend/src/index.ts:3806](../../backend/src/index.ts#L3806) emitToAll, event `'sales_log_created'`, payload/callback:

```ts
{ salesEntryId: entryId, log }
```

- EVENT-050: [backend/src/index.ts:3853](../../backend/src/index.ts#L3853) emitToAll, event `'sales_entry_updated'`, payload/callback:

```ts
entryWithCounts
```

- EVENT-051: [backend/src/index.ts:3888](../../backend/src/index.ts#L3888) emitToAll, event `'brand_created'`, payload/callback:

```ts
brand
```

- EVENT-052: [backend/src/index.ts:3892](../../backend/src/index.ts#L3892) emitToAll, event `'brand_created'`, payload/callback:

```ts
brand
```

- EVENT-053: [backend/src/index.ts:3911](../../backend/src/index.ts#L3911) emitToAll, event `'brand_updated'`, payload/callback:

```ts
brand
```

- EVENT-054: [backend/src/index.ts:3943](../../backend/src/index.ts#L3943) emitToAll, event `'brand_deleted'`, payload/callback:

```ts
{ id: brandId }
```

- EVENT-055: [backend/src/index.ts:4037](../../backend/src/index.ts#L4037) emitToAll, event `'location_created'`, payload/callback:

```ts
location
```

- EVENT-056: [backend/src/index.ts:4041](../../backend/src/index.ts#L4041) emitToAll, event `'location_created'`, payload/callback:

```ts
location
```

- EVENT-057: [backend/src/index.ts:4060](../../backend/src/index.ts#L4060) emitToAll, event `'location_updated'`, payload/callback:

```ts
location
```

- EVENT-058: [backend/src/index.ts:4099](../../backend/src/index.ts#L4099) emitToAll, event `'order_updated'`, payload/callback:

```ts
updatedOrder
```

- EVENT-059: [backend/src/index.ts:4102](../../backend/src/index.ts#L4102) emitToAll, event `'location_deleted'`, payload/callback:

```ts
{ id: locationId }
```

- EVENT-060: [backend/src/index.ts:4191](../../backend/src/index.ts#L4191) emitToAll, event `'order_created'`, payload/callback:

```ts
order
```

- EVENT-061: [backend/src/index.ts:4229](../../backend/src/index.ts#L4229) emitToAll, event `'order_updated'`, payload/callback:

```ts
updated
```

- EVENT-062: [backend/src/index.ts:4272](../../backend/src/index.ts#L4272) emitToAll, event `'order_updated'`, payload/callback:

```ts
updated
```

- EVENT-063: [backend/src/index.ts:4312](../../backend/src/index.ts#L4312) emitToAll, event `'order_updated'`, payload/callback:

```ts
updated
```

- EVENT-064: [backend/src/index.ts:4352](../../backend/src/index.ts#L4352) emitToAll, event `'order_updated'`, payload/callback:

```ts
updated
```

- EVENT-065: [backend/src/index.ts:4388](../../backend/src/index.ts#L4388) emitToAll, event `'order_updated'`, payload/callback:

```ts
updated
```

- EVENT-066: [backend/src/index.ts:4447](../../backend/src/index.ts#L4447) emitToAll, event `'order_updated'`, payload/callback:

```ts
updated
```

- EVENT-067: [backend/src/index.ts:4468](../../backend/src/index.ts#L4468) io.on, event `'connection'`, payload/callback:

```ts
(socket) => {
    socket.join(`user:${socket.data.user.id}`);
    const timer = setTimeout(() => {
        socket.emit('force_logout', { message: 'Your session has expired. Please log in again.' });
        socket.disconnect(true);
    }, Math.max(0, socket.data.expiresAt - Date.now()));
    timer.unref();
    socket.on('disconnect', () => clearTimeout(timer));
}
```

- EVENT-068: [backend/src/index.ts:4471](../../backend/src/index.ts#L4471) socket.emit, event `'force_logout'`, payload/callback:

```ts
{ message: 'Your session has expired. Please log in again.' }
```

- EVENT-069: [backend/src/index.ts:4475](../../backend/src/index.ts#L4475) socket.on, event `'disconnect'`, payload/callback:

```ts
() => clearTimeout(timer)
```

## Timers and background work

- TASK-001: [backend/src/index.ts:82](../../backend/src/index.ts#L82) setTimeout; delay `2000 * (i + 1)`; runtime; owner FN-bc137fd19e0b.
- TASK-002: [backend/src/index.ts:101](../../backend/src/index.ts#L101) setInterval; delay `interval`; runtime; owner FN-7c10d3234255.
- TASK-003: [backend/src/index.ts:256](../../backend/src/index.ts#L256) setInterval; delay `60 * 1000`; runtime; owner module.
- TASK-004: [backend/src/index.ts:259](../../backend/src/index.ts#L259) setInterval; delay `60 * 60 * 1000`; runtime; owner module.
- TASK-005: [backend/src/index.ts:406](../../backend/src/index.ts#L406) setInterval; delay `60 * 60 * 1000`; runtime; owner module.
- TASK-006: [backend/src/index.ts:981](../../backend/src/index.ts#L981) setTimeout; delay `20000`; runtime; owner FN-ebae7b1ce6a8.
- TASK-007: [backend/src/index.ts:3054](../../backend/src/index.ts#L3054) setInterval; delay `10 * 60 * 1000`; runtime; owner module.
- TASK-008: [backend/src/index.ts:4470](../../backend/src/index.ts#L4470) setTimeout; delay `Math.max(0, socket.data.expiresAt - Date.now())`; runtime; owner FN-1efabdf7671d.
- TASK-009: [backend/src/utils/databaseConnection.ts:25](../../backend/src/utils/databaseConnection.ts#L25) setTimeout; delay `ms`; runtime; owner FN-76a47d7cefbe.
- TASK-010: [backend/src/utils/transaction.ts:12](../../backend/src/utils/transaction.ts#L12) setTimeout; delay `25 * (attempt + 1)`; runtime; owner FN-4eb2859f9799.

Five intervals: conditional DB keep alive (default 240s, 0 disables), OTP cleanup every minute, used-share-set cleanup hourly, combined notification/OTP/share cleanup hourly, expired public token cleanup every ten minutes. Retries and per-socket expiry are timers rather than independent scheduled jobs. All run per process; no distributed scheduler/queue. Signal callbacks disconnect Prisma and exit; complete HTTP/socket draining and interval disposal are not implemented.

