# Security concerns and technical debt

> **Update 2026-12-25:** S3, S5 (calls, customers, carry-in), S7, S9 (headers), S10, S12, S13, S14, S15 and S16 are fixed in the code. What remains is in section 10 of the cold start and performance report.

> **Superseded status (2026-12-16):** the current status of every item below is in [contracts/post-mvc-verification.md](contracts/post-mvc-verification.md) §4.
> - **Fixed in 90a0224:** S1 share JWT as auth, S2 socket auth, S4 partly (credentialStamp), S5 order cancel, the S12 login fallback, D1, D3 (in practice), D4.
> - **Fixed later:** S6 (A28) and D5 (Phase 1).
> - **Still open:** S3 partly, S5 calls/customers/carry-in, S7, S10, the S12 verify-secret fallback, S13, S14, S15, S16, D2, D6.

Findings come from reading the code on branch `newui` (2026-12-12; S12–S16 added later the same day, see [runtime-behavior.md](runtime-behavior.md)). None of them has been exploited or tested at runtime. Severity is an engineering estimate. Business owners should confirm priority. **Nothing here has been fixed.** The analysis was read-only.

## Security

| # | Severity | Finding | Where |
|---|---|---|---|
| S1 | **High** | **Share-link tokens work as login tokens.** `/share/create-*-link` signs links with the same `JWT_SECRET` as auth tokens, and `authMiddleware` does not check the token's `type`. Anyone holding a public share URL can send the link ID as `Authorization: Bearer <linkId>` for 24h and call every route guarded only by `authMiddleware`. That includes `GET /calls` (returns **all** calls, because only `ENGINEER` is filtered), `GET /customers` and `GET /customers/directory` (all customer PII). `requireRole` routes still reject it, because the token has no `role`. | `authMiddleware`, `/share/create-link` |
| S2 | **High** | **Socket.IO has no authentication.** Any client can connect and receive every `emitToAll` broadcast: full call, customer, order, sales entry and user payloads. `register` trusts a client-supplied `userId`, so a client can take over another user's slot in `userSockets` (for example to intercept or suppress `force_logout`). | `io.on('connection')` |
| S3 | High | `JWT_SECRET` falls back to the literal `'dev-secret'` when unset. The special-admin username and password also have hardcoded fallbacks in the source and are compared in plaintext. A missing env var silently leaves the system open. | top of `index.ts`, `/auth/special-admin-login` |
| S4 | Medium | JWTs embed `role` and last 7 days with no server-side revocation. Role changes or deletion rely on the `force_logout` socket message. A user who is offline keeps the old role until the token expires. | `signToken`, `authMiddleware` |
| S5 | Medium | Missing ownership and tenant checks: any `ORDER_PAGE_ROLES` user (including `COMPANY_BASED_ACCESS` and `SALES_EXECUTIVE`) can **cancel any order** by ID. `GET /calls` returns everything to every non-ENGINEER role (sales and accounts roles included). Carry-in complete and deliver have no role check. | `/orders/:id/cancel`, `/calls`, carry-in routes |
| S6 | Medium | Share links are "one-time" only through the in-memory `usedShareTokens` set, which is cleared on every restart or deploy and is not shared across instances. | `usedShareTokens` |
| S7 | Medium | Many handlers return `String(err)` or `details: err.message` to the client, which leaks Prisma and DB internals. The global handler hides details only when `NODE_ENV=production`. | throughout |
| S8 | Low | The Socket.IO CORS list has only localhost origins (not `FRONTEND_ORIGIN`). Production works only because the client tries the `websocket` transport first. The polling fallback would be blocked. | `new Server(httpServer, { cors })` |
| S9 | Low | No input validation library and no request size or body limits beyond the Express defaults. There is no helmet or other security headers. | — |
| S10 | Low | New users get the secret password `DEFAULTSECRET` (hashed) unless one is provided. The schema default is the same literal. | `POST /users`, `User.secretPassword` |
| S11 | Info | `backend/.env.example` shows a Neon connection-string shape with a real-looking user and host (values redacted). `frontend/.env.production` is committed (it contains only `VITE_API_URL`). | — |
| S12 | **High** | **Plaintext password fallback.** Login accepts `password === user.password` after bcrypt fails, and `/auth/verify-secret` accepts `secretPassword === user.secretPassword`. Any account whose stored value is plaintext logs in with it, and for hashed accounts the **bcrypt hash string itself works as the password** (relevant if a DB dump or backup leaks). Whether plaintext passwords still exist in the DB is unknown (question 20). Added 2026-12-12. | `/auth/login`, `/auth/verify-secret` |
| S13 | **High** | **Rate limiter is keyed on client-controlled input.** The key is `action:X-Device-Id`; without the header it hashes the first `X-Forwarded-For` value (or `req.ip`) + User-Agent. A client that changes the header on each request is never locked out, so password, secret and special-admin brute force are effectively unlimited. Also fails open on DB errors. Added 2026-12-12. | `progressiveLimiter.ts` `getDeviceFingerprint` |
| S14 | **High** | **OTP disclosure in the secret-password reset.** If email sending fails or takes > 20 s, `/auth/forgot-password` returns the OTP in the JSON response ("Temporary fallback"), so anyone holding a HOST's JWT can reset that HOST's secret password without the mailbox. The OTP is also written to the server log there and in `/auth/verify-otp` (which logs the stored OTP), and `/auth/verify-otp` has no attempt limit. Added 2026-12-12. | `/auth/forgot-password`, `/auth/verify-otp` |
| S15 | Medium | `/auth/special-admin-request-otp` compares `SPECIAL_ADMIN_SECRET` with **no rate limit**, which bypasses the limiter on `/auth/special-admin-verify-secret`, and its distinct error messages confirm the admin email. Added 2026-12-12. | `/auth/special-admin-request-otp` |
| S16 | Low | `POST /api/public/create-access-token` issues a valid public token to anyone without a share link, so `/api/public/cities` and `/areas` are effectively public (low-sensitivity data). Added 2026-12-12. | `/api/public/create-access-token` |

## Data-integrity risks

- **D1.** Deleting a user resets *all* their assigned calls, including COMPLETED ones, to `PENDING`, and erases the completion attribution.
- **D2.** Renaming a user does not update the username-string references on calls, services or notifications (see [data-model.md](data-model.md)).
- **D3.** `DeletionHistory` and `ServiceDeletionHistory` cascade-delete with their `User`, so the audit trail disappears with the user. Only the newest 30 history rows are kept anyway.
- **D4.** `SalesLog.loggedById` uses `onDelete: NoAction`, so deleting a user who has sales logs should fail with an FK error. This was not tested.
- **D5.** Customer upsert is check-then-create, not atomic, so two concurrent calls with a new phone number can race on the unique `phone`.
- **D6.** Notifications are hard-deleted after 24h, read or unread.

## Technical debt

- `backend/src/index.ts` is a single ~4,800-line file with no routers, services or validation layer. Role lists are copy-pasted string arrays.
- There are **no automated tests** (backend or frontend) and no CI. Netlify builds the frontend only. How the backend is deployed is not in the repo.
- Frontend `npm run lint` currently reports 80 problems (65 errors), so lint cannot be used as a gate yet. Backend `tsc --noEmit` passes.
- Some pages bypass `apiClient` and call `fetch` directly (the `verify-secret` calls in Dashboard, CarryInService and OrdersPage, and all public form pages). Those calls skip the device-ID header and the 401 handling.
- Migration history is inconsistent: hand-named folders, a loose `add_whatsapp_number.sql`, and `backend/migration.sql`. The `db:push --accept-data-loss` script suggests the schema is applied with push, not migrations.
- Dead or unused code: the `OtpToken` model; `SalesEntry.delayCount/delayedBy/reminderDate` (backend); the `special-admin-update-credentials` stub; `npm run seed` (its script is missing); leftover `*.snippet.txt` and `*.bak` files; a committed `backend/dist/` and `tsconfig.tsbuildinfo`.
- Large components (`CarryInService.jsx` ~1.6k lines, `UserManagement.jsx` ~1.2k lines, `CallTable.jsx` ~1k lines).
- The whole client list for every entity is loaded on each page view, with no pagination (`findMany` without `take` on calls, customers and sales entries).
- `detail fullexplain.txt` is partly stale: it predates orders, brands, locations and the rate limiter.
