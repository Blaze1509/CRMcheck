# Runtime behaviour: startup, background jobs, authentication and rate limiting

Verified by reading the code on branch `newui` (2026-12-12). Nothing here was run against a database. All backend code is in `backend/src/index.ts` (grep the names given; line numbers drift) except the rate limiter, which is in `backend/src/utils/progressiveLimiter.ts`. Security problems found while writing this page are listed in [security-and-tech-debt.md](security-and-tech-debt.md) (S12–S16); questions are in [open-questions.md](open-questions.md).

## Startup and shutdown

1. Module load: throws if `DATABASE_URL` is unset. `JWT_SECRET` falls back to `'dev-secret'` (S3). Creates the Prisma client, the Express app, Socket.IO, CORS, the mailer and the in-memory caches, and **starts the module-level timers below immediately**, before the database is checked.
2. `startServer()` → `initializeDatabase()`: `prisma.$connect()` and `prisma.user.count()` (both through `withRetry`), then **one immediate run of `cleanupOldNotifications()`**, then `startKeepAlive()`. Only then does `httpServer.listen(PORT)` run (default 4000). A failed DB init exits the process with code 1.
3. `withRetry(op, 3)`: retries only connection-type errors (`P1001`, `P1017`, `P1002`, or messages containing timeout/connection/closed), waiting 2 s then 4 s. Other errors are rethrown at once.
4. Shutdown: `SIGINT`/`SIGTERM` clear the keep-alive timer, disconnect Prisma and exit 0 (other timers die with the process). Any `uncaughtException` **or `unhandledRejection`** logs and exits 1, so the backend relies on an external process manager to restart it (how it is hosted is open question 16).

Consequence for local development: starting the backend against a database means the deletions in the next table run against that database, and the pings keep a Neon compute awake. Only point a local backend at a dev database (see [dev-database-plan.md](dev-database-plan.md)).

## Background jobs

| Job | Interval | What it does | Data effect |
|---|---|---|---|
| Keep-alive (`startKeepAlive`) | `KEEP_ALIVE_INTERVAL` ms, default 240000 (4 min); starts after DB init | `SELECT 1` through `withRetry` | none (keeps the DB connection/compute warm) |
| DB health check | 5 min | `SELECT 1`; warns if latency > 5 s | none |
| Hourly cleanup | 1 h (+ once at startup for notifications) | `cleanupOldNotifications()`, `cleanExpiredOTPs()`, `cleanExpiredUsedTokens()` | **hard-deletes every `Notification` older than 24 h, read or unread** (D6, question 12) |
| OTP cache sweep | 1 min | `cleanExpiredOTPs()` removes expired entries from the in-memory `otpCache` | memory only |
| Used share-token sweep | 1 h (also inside the hourly cleanup) | `cleanExpiredUsedTokens()` **clears the whole `usedShareTokens` set, but only when it holds more than 1000 entries** | memory only; after a clear, links that were already used and are still within their 24 h become usable again (related to S6) |
| Public access token cleanup | 10 min | `publicAccessToken.deleteMany` where expired or `used` | deletes `PublicAccessToken` rows |

Not cleaned up by any job: `AuthAttempt` rows (removed only on a successful login for that key, or when the key is checked after its 1-hour window), `DeletionHistory`/`ServiceDeletionHistory` (trimmed to the newest 30 by the bulk-delete handlers, not by a timer).

## Credentials and tokens

| Credential | Issued by | Lifetime | Stored | Checked by |
|---|---|---|---|---|
| Auth JWT `{id, username, role, brandName?}` (`brandName` only for `COMPANY_BASED_ACCESS`) | `POST /auth/login` → `signToken` | 7 days | client: persisted Zustand store `auth-storage` in `localStorage` | `authMiddleware` (signature + expiry only) then `requireRole` |
| Special-admin JWT `{id: -1, username, role: 'SPECIAL_ADMIN'}` | `POST /auth/special-admin-login` | 7 days | client: `localStorage.adminToken` | same middleware |
| Share-link JWT `{type, id, createdBy, createdAt, exp}`; `type` is `share-link`, `service-share-link` or `sales-share-link` | `POST /share/create-*link` (any authenticated user) | 24 h | in the URL | share routes check `type`; one-time use via in-memory `usedShareTokens`. **Signed with `JWT_SECRET`, so `authMiddleware` also accepts it (S1)** |
| Public access token (random 32-byte hex) | `POST /api/public/create-access-token` (no auth, S16) | 1 h | DB `PublicAccessToken` + httpOnly cookie `publicAccessToken` (`secure` only when `NODE_ENV=production`, `sameSite=lax`) | `validatePublicAccess` (cookie or `?token=`), marked `used` after a sales share-form submit |
| OTP (6 digits) + OTP token (random 32-byte hex) | `/auth/forgot-password`, `/auth/special-admin-request-otp` | 2 min | in-memory `otpCache` (lost on restart; not shared between instances) | `/auth/verify-otp` / `/auth/special-admin-verify-otp`, then reset/update |
| Secret password (second bcrypt hash on `User`) | `POST/PUT /users`, `/auth/reset-password` | — | DB | `POST /auth/verify-secret`; bulk-delete and order-revert handlers re-check it |

### Flows

- **Login** (`POST /auth/login`): rate-limit check → find user by username → `bcrypt.compare`, **then a plaintext fallback `user.password === password`** (S12) → reset the limiter → sign the JWT. Unknown user and wrong password return the same message and both count as failures.
- **Session on the client**: `apiClient` adds `Authorization: Bearer` and `X-Device-Id` (a random id kept in `localStorage.cf_device_id`) to every request, and logs the user out when a response is `401 {error: 'Invalid token'}`. The token of a deleted or demoted user keeps working until it expires; role and account changes rely on the `force_logout` socket event (S4).
- **Secret password check** (`POST /auth/verify-secret`, any authenticated user): rate-limited; bcrypt compare **with the same plaintext fallback** (S12); returns `{success, hasAccess: role === 'HOST'}`.
- **Secret password reset** (HOST only, logged in): `forgot-password` (email must equal the account email) → OTP emailed (20 s timeout) → `verify-otp` → `reset-password` (new secret ≥ 6 chars, bcrypt). If email delivery fails, **the OTP is returned in the response** (S14). This is not a recovery flow for a forgotten login password; none exists in the code.
- **Special admin**: `special-admin-login` compares env credentials in plaintext (hardcoded fallbacks, S3). `special-admin-verify-secret` checks `SPECIAL_ADMIN_SECRET`. `special-admin-request-otp` → `special-admin-verify-otp` → `special-admin-update-credentials`, which is a stub that changes nothing.

## Rate limiting (progressive lockout)

| Property | Behaviour |
|---|---|
| Limited actions | `login`, `verify-secret`, `special-admin-login`, `special-admin-secret`, `special-admin-otp` |
| Not limited | `forgot-password`, `verify-otp`, `reset-password`, `special-admin-request-otp` (which also checks the admin secret, S15), share-link submits, public token creation, every other API route |
| Key | `<action>:<device>`; the username/email argument is **ignored** ("strictly device-wise"). Device = the `X-Device-Id` header if present, else `sha256(first X-Forwarded-For or req.ip + User-Agent)`. All three inputs are client-controlled (S13); Express `trust proxy` is not set. |
| Free attempts | 4 failures; the 5th failure locks |
| Lockout ladder | 5th failure → 1 min, 6th → 2 min, 7th → 5 min, 8th → 10 min, 9th → 15 min, 10th → 30 min, 11th → 1 h, 12th → 1.5 h, 13th → 2 h, then +1 h per further failure |
| Reset | A success deletes the key. Otherwise the counter resets when 1 h has passed since the first failure (no lockout yet) or since the lockout ended. |
| Failure mode | Fails **open**: if the `AuthAttempt` read or write throws, the request is treated as not locked. |
| Status endpoint | `GET /auth/rate-limit-status?action=&identifier=` is public and reports the lock state of the caller's own device key for any action. The login page and User Management call it to show lockouts. |
| Storage | `AuthAttempt` table (`key` unique, `failedAttempts`, `firstFailedAt`, `lastFailedAt`, `lockedUntil`). |

Side effect of device-wise keys: several users sharing one browser or one office IP (without `X-Device-Id`) share one counter, so one person's failures can lock the others out. Whether that is intended is open question 21.
