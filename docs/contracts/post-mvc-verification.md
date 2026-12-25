# Post-MVC final verification

**Date:** 2026-12-16 · **Branch:** `mvc` · **Code verified:** working tree at the local checkpoint commit that follows a29cf1e (all A01–A31 work plus the Phase 1 fixes).

**References**
- Pre-MVC: `90a0224`. Contract snapshot: [pre-mvc-contract.md](pre-mvc-contract.md) (114 routes, 38 events, 5 jobs).
- Post-MVC, before optimisation: `955c390`.

**Method**
- Automated suites on disposable loopback PostgreSQL 18.7 (`D:\Tools\pgsql`; never the application's `DATABASE_URL`).
- Six read-only audits: route/event/job equivalence, RBAC, dead code and architecture, security and data integrity, deployment, business functionality.
- Spot-checks of every High finding against the source.
- No staging or production system was touched.

## Verdict: **CONDITIONAL PASS**

| Question | Result |
|---|---|
| Is the optimised MVC backend functionally equivalent to pre-MVC, apart from reviewed changes? | **PASS**: 114/114 routes and guard chains match; 21 handler changes are all reviewed (ledger); 0 unexplained differences; events and jobs reconciled. |
| Did the MVC migration or the optimisations introduce security regressions? | **PASS**: none in code. Security code is identical to `90a0224` except for fixes (A28 share links, Phase 1 customer race). One repository-integrity regression (migrations missing from git) is fixed by this checkpoint. |
| Ready for a staging deploy? | **Yes**, after the deployment prerequisites C1–C3 below. |
| Ready for production release? | **Not yet.** Blocked by conditions C1–C8. Items C4–C8 are **pre-existing** vulnerabilities that production already has today; this build is not worse, but commercial release should not proceed with them. |

**Release conditions**

| # | Condition | Type |
|---|---|---|
| C1 | Render builds before starting (`npm run build`). Tracked `backend/dist` is incomplete (no `server.js`). | Deploy (owner console) |
| C2 | `NODE_ENV=production`, a `JWT_SECRET` of at least 32 characters, exact `FRONTEND_ORIGIN`, Node 22 on Render | Deploy (owner console) |
| C3 | Staging DB: `prisma migrate resolve --applied 20261213000000_baseline`, then `npm run db:deploy`, in a quiet window (A18 `CREATE INDEX` locks writes briefly) | Shared-DB migration (approval) |
| C4 | SEC-01 OTP leak / no OTP attempt limit / `Math.random` OTP | Security fix (approval) |
| C5 | SEC-02 client-controlled rate-limit key + `trust proxy` + fail-open | Security fix (approval) |
| C6 | SEC-03 raw-secret fallback on `/auth/verify-secret`; SEC-05 special-admin `'REMOVED'` fallback | Security fix (approval) |
| C7 | SEC-04 role/scope gaps on calls/customers/carry-in (needs the owner's role-duty decisions) | Business decision + fix |
| C8 | Staging validation: `/staging-check smoke` + `perf`, 9-role journeys (P0.5), A17 header check | Approval (deploy) |

## 1. API equivalence matrix

| Item | Pre-MVC 90a0224 | Post-MVC 955c390 | Current | Notes |
|---|---|---|---|---|
| Routes (method + path) | 114 | 114 | 114 | 0 missing, 0 new, 0 duplicate; registration order identical (`routes/index.ts:23`) |
| Guard chains (`authMiddleware`, `requireRole` lists, public access) | baseline | identical | identical 114/114 | RBAC audit also compared every inline role list |
| Handler bodies identical | — | 114 | 93 | Fingerprint test `tests/mvcMigration.test.ts` 4/4 |
| Reviewed handler changes | — | — | 21 routes (+2 workflow entries) | `backend/tests/approved-handler-changes.json` |
| Socket.IO events emitted | 41 names (38 in contract) | same | same; identical emit sites | 6 city/area events have no listener; `user_deleted` listener never emitted (both unchanged since pre-MVC) |
| Scheduled jobs | 5 | 5 | 5 + A12 outbox worker (flag-gated) | A28 changes token cleanup (consumed `share:` rows live to expiry) |

**Reviewed changes (all opt-in or error-path only; default responses unchanged)**

| Rec. | Routes | Behaviour change |
|---|---|---|
| A01/A04 | API-019, 025, 034, 065, 089, 107 | `limit` query switches to a bounded page with server counters and select-all ids; without `limit`, the legacy array is unchanged. Invalid paging input returns 400. |
| A09 | API-091 | `logLimit` returns paged logs |
| A31 | API-099, 108 | Unused lookup removed; independent queries overlapped (precedence kept) |
| A28 | API-080 to 086 | Share-link consumption is durable and unique, in the same transaction as the business record |
| A12 | API-039, 073 + 2 workflows | With `EMAIL_OUTBOX=1`, the bulk-delete email goes into the transactional outbox (default off) |
| Phase 1 | API-020, 066 | Customer write transaction: Read Committed atomic upsert, bounded retries; 503 + `Retry-After` when retries are exhausted |
| Phase 1 | API-106 | Location deactivation is atomic; events go out after commit; 409 on a serialization conflict |

**Infrastructure changes outside the handler ledger (recorded in the tracker)**
- **A16:** `withRetry` now retries only P1001/P1002/P1017, with 250/500 ms waits, instead of message-matched 2 s/4 s waits; pool exhaustion fails fast.
- **A14:** startup maintenance runs after `listen`.

## 2. Business functionality matrix

| Module | Operations | Status | Evidence |
|---|---|---|---|
| Calls | create, list/filter/sort/page, counters, select-all, bulk delete (secret, COMPLETED + DC rule) | Verified by test | `callList.database.test.ts` (46 oracles), `customerConcurrency.database.test.ts`, `workflows.test.ts` |
| Calls | assign, visit (remark), complete, DC flow | Code review + fingerprints | `mvcMigration.test.ts`; **no behavioural transition test** (QA-01) |
| Carry-in | create, list/page, counters, delivered ids, bulk delete | Verified by test | `serviceList.database.test.ts` (12), `workflows.test.ts` |
| Carry-in | check / warranty / repairing / complete / deliver | Code review + fingerprints | no transition test (QA-01) |
| Customers | directory (page), history, counters, phone upsert | Verified by test | `customerList.database.test.ts` (27), `customerConcurrency` (8), query plans |
| Analytics / reports | engineer analytics, deletion history, report SQL | Verified by test | `reports.database.test.ts` |
| Sales entries & logs | list/page/stats, VISIT/CALL logs, import (shared location lookup, ≤4 in flight) | Verified by test | `salesList.database.test.ts` (16), `frontend/tests/locationResolver.test.js`, `salesActivity.test.js` |
| Orders | create, hold, bill, complete, cancel, revert, filters, page, creators | Verified by test | `orderList.test.ts`, `orderList.database.test.ts` (39), `workflows.test.ts` |
| Brands / products | CRUD, import replace/merge | Verified by test | `workflows.test.ts` |
| Locations | CRUD, atomic deactivation | Verified by test | `locationDeactivation.database.test.ts` (4) |
| Users | CRUD, delete rules, sessions | Partly verified by test | `workflows.test.ts`, `security.test.ts`; rename does not cascade (DI-02) |
| Notifications | create on assignment, 24 h cleanup | Code review | no dedicated test |
| Share links / public forms | create, single use, durable consumption | Verified by test | `shareConsumption.database.test.ts` (7) |
| Exports | calls, orders, sales Excel | Profiled (A11), unpaged legacy endpoints = full data | `frontend/tests/spreadsheet-profile.mjs`; no content test |
| Real-time | socket auth, per-user filtering, coalesced refresh | Verified by test | `socketLifecycle.test.js`, `callUpdates.test.js`, `security.test.ts` |
| Email outbox | lease, retry, Message-ID, flag off | Verified by test | `emailOutbox.database.test.ts` (8) |
| 9 roles | route guards = pre-MVC; data scope on paged aggregates | Code audit | RBAC audit; **live role journeys pending** (P0.5: staging accounts) |

## 3. Dead code and dangling references (candidates only; nothing deleted)

| ID | Sev | Finding | Location | Action (approval) |
|---|---|---|---|---|
| DC-01 | High | Tracked `backend/dist` is broken or stale: `dist/index.js` imports a missing `server.js`; `dist/src/index.js` is the pre-MVC monolith; `dist/prisma/seed.js` has no source | `backend/dist/*` (7 tracked files) | Untrack `dist` (`git rm --cached`), rely on the build. Acceptance: a fresh clone runs `npm run build && npm start`. |
| DC-02 | High → resolved | Tracked files imported untracked new files (`locations.service.ts`, `locationResolver.js`, `benchmarkLoad.mjs`) | — | Included in the checkpoint commit |
| DC-03 | Low | `usedShareTokens` set is injected and cleared but never read since A28 | `app.ts:31`, `types/dependencies.ts:15`, `jobs/index.ts:52` | Remove |
| DC-04 | Low | `npm run seed` → missing `scripts/seed.js`; `ts-node@^1.7.1` never used; `@types/*` and `typescript` in `dependencies` | `backend/package.json` | Fix or remove the script; dependency tidy-up |
| DC-05 | Low | Pre-MVC leftovers tracked: `backend/migration.sql`, `src/index.ts.snippet.txt` (uses `$queryRawUnsafe`), one-off city scripts | backend | Archive or untrack |
| DC-06 | Info | `src/utils/*` compatibility shims are used only by tests | `src/utils/{transaction,authorization,…}.ts` | Point tests at the real modules, then retire |
| DC-07 | Low | Frontend `utils/cities.js` unused; unused `catch` variables (lint) | `frontend/src/utils/cities.js` | Remove |
| DC-08 | Info | Unused local `entry` | `controllers/sales.controller.ts:261` | Drop the binding |
| DC-09 | Low | Frontend cycle `authStore` ↔ `apiClient` (lazy, works) | `store/authStore.js:6`, `api/apiClient.js:3` | Inject logout |

- **Clean:** no backend import cycles, no broken imports, no undeclared dependencies.
- **Reachability:** all 115 controller handlers are mounted.
- **Socket listeners:** every frontend listener has a store handler.

## 4. Security and data-integrity findings

> **Update 2026-12-25:** SEC-01 to SEC-08 are fixed (tests: `backend/tests/hardening.test.ts`, `auditFixes.test.ts`). SEC-09 to SEC-12 remain in part.

**Pre-existing (present in 90a0224; not regressions)**

| ID | Sev | Finding | Source | Business impact | Fix | Acceptance |
|---|---|---|---|---|---|---|
| SEC-01 | High | OTP returned in the response and logged when email fails; no attempt limit on `/auth/verify-otp`; `Math.random` OTP; in-memory OTP store | `controllers/auth.controller.ts:483,502-508,517-579`; `services/auth/tokens.ts:5` | A secret or password reset without mailbox access | Never return or log the OTP; `crypto.randomInt`; limiter on verify; durable OTP (A28 design) | The OTP never appears in a response or log; the 6th wrong OTP is locked out |
| SEC-02 | High | Rate-limit key trusts `X-Device-Id`/`X-Forwarded-For`; no `trust proxy`; fails open; secret checks on bulk delete/brand delete unlimited | `services/auth/rateLimit.ts:52-72,159-164,252-258`; `calls.controller.ts:482`, `carryIn.controller.ts:310`, `brands.controller.ts:77` | Unlimited password/secret guessing | Key on account + server-derived IP (`app.set('trust proxy', n)`), fail closed, limiter on secret checks | Rotating headers still locks out; a forged XFF does not change the key |
| SEC-03 | High | `/auth/verify-secret` still accepts the raw stored value (`!==` fallback) | `controllers/auth.controller.ts:153` | A leaked hash works as the secret | Remove the fallback | A hash string is rejected (401) |
| SEC-04 | High | Calls readable by all non-ENGINEER roles; `check-duplicate` and `PUT /calls/:id/increment` open; customers and carry-in mutations open to every role | `calls.controller.ts:18-39`, `routes/calls.routes.ts`, `routes/customers.routes.ts:9-13`, `routes/carryIn.routes.ts:11-12` | Customer PII visible to sales/accounts roles | Role and scope rules (**owner decides role duties**, open-questions) | 9-role matrix test: ACCOUNTANT gets 403 on `GET /calls` (if so decided) |
| SEC-05 | Medium | `SPECIAL_ADMIN_*` fall back to the literal `'REMOVED'`; `===` comparison | `auth.controller.ts:199,250,276-277` | Gate open if env is unset | Refuse when unset; `timingSafeEqual` | Unset env → 503 |
| SEC-06 | Medium | `JWT_SECRET` falls back to `dev-secret` unless `NODE_ENV=production` | `config/environment.ts:9-12` | Forged tokens if NODE_ENV is wrong | Fail without a secret in every environment | Boot fails without `JWT_SECRET` |
| SEC-07 | Medium | 67 `String(err)` responses; stack traces outside production | e.g. `calls.controller.ts:41`, `health.controller.ts:31`, `middleware/http.ts:66` | Schema/Prisma details exposed | Generic 500 + server log with a correlation id | No body contains "Prisma" |
| SEC-08 | Medium | Promotion to HOST defaults the secret to `DEFAULTSECRET` | `users.controller.ts:116-118` | Predictable destructive-action secret | Require a secret on promotion | Promotion without a secret → 400 |
| SEC-09 | Medium | `calls_bulk_deleted` sends all deleted ids to engineers; `service_*` events go to every engineer | `sockets/publisher.ts:9-12`, `policies/authorization.ts:29,34` | Minor metadata exposure | Per-recipient filtering, or a bare refresh signal | An engineer socket receives no out-of-scope ids |
| SEC-10 | Low | 7-day JWT without server-side logout; secret reset does not revoke sessions; sockets re-checked only on revoke | `services/auth/tokens.ts:8`, `auth.controller.ts:643`, `sockets/index.ts:11-31` | Stolen-token window | Token version or shorter TTL | Logout invalidates the token |
| SEC-11 | Low | Share-link JWT verify without algorithm pinning; same secret as sessions | `share.controller.ts:116…547` | Defence in depth | `algorithms:['HS256']`, separate key | — |
| SEC-12 | Low | Socket CORS lists localhost only (polling fallback fails in production); no helmet or body limit | `config/cors.ts:64-101`, `middleware/http.ts:52` | Fallback transport fails | Add `FRONTEND_ORIGIN`; helmet | Polling-only client connects |
| DI-01 | Medium | Call/service update + `notification.createMany` not in one transaction | `calls.controller.ts:386,440,523`; `carryIn.controller.ts:347` | Update without its notification on failure | Wrap in a transaction | Injected failure leaves neither |
| DI-02 | Medium | Username rename does not cascade to string references | `users.controller.ts:95-97` | Orphaned assignments/notifications | Block renames or cascade in one transaction (owner) | Renamed user keeps their calls |
| DI-03 | Low | Brand delete is two writes without a transaction; bulk-delete eligibility read outside the transaction | `brands.controller.ts:82-88`; `calls.controller.ts:487-509` | Small races | `serializable`; re-filter in `deleteMany` | — |

**Fixed and verified**
- **Already fixed in 90a0224:**
  - Share-link JWTs no longer authenticate (`sessions.ts:66-84`).
  - Socket handshake authentication and per-user event filtering (`sockets/index.ts`, `policies/authorization.ts`).
  - Session invalidation via `credentialStamp`.
  - Order cancel ownership.
  - Login plaintext fallback removed.
  - User-delete rules.
- **Fixed after 955c390:**
  - A28: durable single-use share links.
  - Phase 1: customer race and exact counters; atomic location deactivation.

**New regressions found:** none in code. One repository regression: R1, migrations untracked while the committed schema had `EmailOutbox`. **Resolved** by the `backend/.gitignore` anchor fix and this checkpoint commit.

**Integrity checks verified by test**
- Transaction atomicity: orders, share consumption, bulk deletes with outbox, customer writes, location deactivation.
- Counters: exact under 16-way concurrency.
- Duplicate prevention: one customer per phone; unique `gstNo`; one consumption per share link.
- Email outbox: compare-and-set lease, 5 attempts then FAILED, stable Message-ID, **at-least-once (not exactly-once)**, off by default.
- Migrations: baseline + outbox + A18 replay on an empty and an existing DB (S0–S3, see section 6).

## 5. Architecture assessment (6.5/10)

**Strengths**
- Side-effect-free composition root (`createApplication`).
- Declarative routes carrying API ids.
- No import cycles; dependency direction routes → controllers → services/repositories.
- A single PrismaClient, disconnected on shutdown.
- Explicit transaction helpers (`serializable`, `customerWriteTransaction`).
- Per-user socket authorisation.
- Dependency injection makes the code testable (25 backend test files, oracle tests on real PostgreSQL).

**Weaknesses (recommended order)**
1. 67 `String(err)` responses and no central error mapping (SEC-07).
2. Fat controllers: ~218 direct `prisma` references and ~55 writes, notably in `reference`, `calls` and `carryIn`. Thin services exist for only some domains.
3. Multi-write handlers without transactions (DI-01).
4. Controllers import repositories directly (`analytics`, `sales`, `share`).
5. Express `Request` in `services/auth/rateLimit.ts`; `HttpError` thrown from 4 services.
6. `brands.controller.ts:90` loops over sockets instead of using the publisher.
7. Shutdown does not close `httpServer`/`io` before `$disconnect` (`server.ts:29-45`).
8. One OTP email timer is never cleared (`auth.controller.ts:490`).

## 6. Test and performance results

**Automated verification (2026-12-16, after Phase 1)**

| Check | Result |
|---|---|
| Backend typecheck (src + tests) | pass |
| Backend unit (`npm test`) | 45 pass, 0 fail, **2 skipped** (DB-only tests outside the harness) |
| MVC fingerprint/contract (`mvcMigration.test.ts`) | 4/4 |
| Disposable-DB suites | isolated 10/10, reports 1/1, calls 46/46, carry-in 12/12, orders 39/39, sales 16/16, customers 27/27, share 7/7, outbox 8/8, A13 1/1, customer concurrency 8/8, location 4/4; **query-plan and index-write-cost suites skipped** (opt-in `QUERY_PLAN_ROWS`; their results from earlier today are recorded in the tracker) |
| Migration path (`verifyMigrationBaseline.mjs`) | 20/20 (S0 empty DB, S1–S3 existing DB: baseline resolved, outbox + A18 applied, data preserved) · `migration-baseline-2026-12-16T13-51-26-071Z.txt` |
| Migration history (`checkMigrationHistory.mjs`) | pass |
| Frontend unit (`npm test`) | 44/44 |
| Frontend lint (full) | 62 problems (51 errors, 11 warnings), all pre-existing; baseline was 80; changed files add none |
| Frontend build | pass; entry 158.6 KB gzip; ExcelJS/xlsx lazy chunks (expected >500 KB warning) |
| Browser lab (`perf-lab.mjs`, mocked API, Chrome) | 0 page errors, 0 external requests (n=2): login 176 ms; dashboard 100/1,000/5,000 calls 1.02/1.04/1.07 s with 15 KB API body; directory 567 ms, 0 refetches after cancel · `lab-final-audit-2026-12-16T13-52-36-409Z.json` |
| **Not run / unverified** | Python browser suites (`*.browser.py`, need a running stack and Python Playwright); staging smoke/perf; real devices; 9-role live journeys; production metrics |

**Performance across the three references (local, comparable conditions only)**

| Comparison | Evidence | Result |
|---|---|---|
| 90a0224 → 955c390 | `docs/mvc-migration/14-local-performance-comparison.md` (11,520 requests, 8 endpoints, both run orders) | Query counts identical in 48/48 batches; latency within run-order noise (CPU −19% to +37% depending on order). No regression established, no improvement claimed. |
| 955c390 → current, server (5,000 rows, loopback) | tracker A01 | `/orders` 4.08 MB p50 354 ms → 41 KB 13.6 ms; `/calls` 2.89 MB 187 ms → 35 KB 24 ms; carry-in 2.75 MB 146 ms → 36 KB 13.5 ms |
| 955c390 → current, browser (mocked lab) | tracker A01/A02 | 5,000 rows ready time: orders 14.5 s → 0.87 s, dashboard 12.0 s → 1.3 s, sales 6.3 s → 0.7 s, directory 3.2 s → 0.6 s; longest task ≤ 120 ms; login transfer −77% |
| Indexes (A18, 50k rows) | query plans | customer history 5.4 → 0.12 ms; directory page 7.5 → 0.10 ms; write cost unchanged |
| Load / pool (A29) | `load-*.json` | default pool p95 340 ms at 32 clients, no errors; `connection_limit=5` p95 532 ms; same-phone creation 80/80 after Phase 1 (was 30/80) |

**Remaining performance risks**
- Paged requests use 8–15 statements, so a small Neon pool queues at ≥ 16 concurrent clients.
- Render free-tier cold start 17–24 s (A27, owner).
- Deployed latency is **unmeasured** for this build: local numbers are not deployed claims.

## 7. Deployment compatibility

| Area | Finding | Sev |
|---|---|---|
| Render | No `render.yaml`/Dockerfile; build/start live in the dashboard. Must run `npm ci && npm run build`, start `npm start`, health `/live` (C1) | High (stale dist) |
| Node | Netlify Node 22 (`netlify.toml:6`) satisfies Vite 7; Render version unpinned and no `engines` field | Medium |
| Environment | Fail-fast on `DATABASE_URL`; production requires `JWT_SECRET` ≥ 32 characters. `.env.example` lacks `KEEP_ALIVE_INTERVAL`, `OUTBOX_INTERVAL_MS`, `EMAIL_OUTBOX`, `NODE_ENV` | Low |
| Migrations | Existing DBs need `migrate resolve --applied 20261213000000_baseline` once, then `db:deploy`. A18 uses plain `CREATE INDEX` | Medium |
| Health | `/live` (no DB) and `/health` (`SELECT 1`) | OK |
| Shutdown | SIGTERM stops jobs and disconnects Prisma but does not drain `httpServer`/`io` | Medium |
| Proxy | No `trust proxy` behind Cloudflare/Render (see SEC-02) | High |
| Frontend headers | `_headers` generated at build (A17); verify on staging | Low |
| Docker/AWS | Stateless except in-memory `otpCache`, `userSockets`, Socket.IO without adapter and per-instance jobs; single instance required until those move to the DB/Redis. Logs to stdout, binds `PORT`, no file writes | Medium (scale-out only) |

## 8. Prioritised remaining issues (implementation requires approval)

| Priority | IDs | Summary |
|---|---|---|
| P0, before production | C1–C3, SEC-01, SEC-02, SEC-03, SEC-05, SEC-06, DC-01 | Deploy prerequisites, OTP/limiter/secret fixes, untrack stale dist |
| P0, owner decision | SEC-04, DI-02 | Role duties for calls/customers/carry-in; rename policy |
| P1 | SEC-07, SEC-08, SEC-09, DI-01, graceful shutdown, QA-01 (transition tests for calls/DC/carry-in), FE-01 (realtime refresh caps at 100 rows, so a list scrolled further shrinks) | Error hygiene, integrity, tests |
| P2 | DI-03, SEC-10–12, DC-03–09, architecture items 2–6, `.env.example` | Hardening and clean-up |
| Deferred | A19, A21, A25, A26, A27, A30 | Revisit triggers in the tracker |
