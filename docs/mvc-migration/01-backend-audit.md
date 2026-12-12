# Backend audit and executive assessment

<!-- implementation-status -->
> This document retains the pre-migration audit snapshot. Current implementation, actual mappings and validation: [13-implementation-progress.md](13-implementation-progress.md), [after-mvc.json](after-mvc.json).

Audit date: 2026-12-12. No application code, schemas or database data were changed. No server startup, production DB inventory, seed, schema push/deploy/reset or load test was executed. All created artifacts are under docs/mvc-migration/.

The backend is a partially factored Express modular monolith: a 4,554-line src/index.ts combines bootstrap/config, 114 HTTP routes, authorization, workflow rules, Prisma persistence, SMTP templates, socket publication, timers and error handling. Three services and nine utility modules already separate selected transactions, reports, customer history, sessions and policies. Prisma defines 21 models. MVC is feasible without changing the stack, but equivalence is not yet demonstrated.

## Scope and evidence

All 79 first-party/backend artifacts and 24 directories (including root) are enumerated and hashed in baseline.json and 09. Runtime source, operational scripts and tests were parsed with TypeScript AST; exact API handler implementations, query arguments, conditions, return expressions and side-effect payloads are preserved in inventories. Generated JS/map/build metadata is inventoried separately; generated executable entry route surfaces are compared below. SQL schema, historical migrations, manual repair SQL, package scripts, compiler configs, inactive text snippet and prior readiness report were reviewed. node_modules is excluded from first-party counts; package/lock dependency declarations remain part of scope. Hidden environment files are metadata-only: no values are copied. Frontend implementation is outside this backend audit.

Counts are reproducible structural measures with explicit limits. Validation/authorization classifiers retain exact conditions but are not a semantic proof of complete policy coverage. Operation units overlap intentionally. Dynamic dispatch, deployed build selection, SMTP/provider settings, live schema and runtime request contracts remain unverified. Existing readiness/performance documents are historical context, not fresh execution evidence.

## Executive baseline

- API endpoints: **114**.
- Business operation units: **956**.
- Functions and methods: **312**.
- Runtime functions: **219**.
- Database operation sites: **234**.
- Middleware registrations: **7**.
- Custom HTTP middleware implementations: **6**.
- Validation guard sites: **177**.
- Authorization rule sites: **76**.
- All if/role rule sites: **503**.
- WebSocket event sites: **69**.
- Distinct emitted literal socket events: **41**.
- External boundary integrations: **3**.
- Background interval registrations: **5**.
- All timer registrations: **10**.
- Error catch/throw sites: **194**.
- Test cases: **22**.
- Test coverage (loaded source only): **85.71% lines**.
- Test coverage (entire backend): **Unmeasured**.
- Files / directories: **79 / 24**.
- Prisma models: **21**.
- Environment keys referenced: **18**.

Full methodology, per-method/module counts, behavior evidence and performance protocol: [07-baseline-metrics.md](07-baseline-metrics.md). The source and generated entry points are not assumed equivalent.

## Implemented capability families

- Normal login, device lockout status, secret verification, HOST recovery and environment-backed special-admin login/recovery. JWTs expire after seven days for normal signToken; current-account HMAC credential stamps invalidate changed identities/credentials. Nine persisted user roles plus SPECIAL_ADMIN are handled.
- User list/create/update/delete, role/brand requirements, credential hashing, active socket revocation and deletion-history protection.
- Calls: list/create/edit/assign/complete/visited, DC requirements/completion, duplicate lookup, atomic repeat counter and recipient notifications; eligible completed-call bulk deletion with audit and export data.
- Customers: full and phone directories, carry-in lookup, bounded dual-stream history, analytics, profile updates; interaction service links by phone and increments counters transactionally.
- Carry-in services: pending creation/edit, completion, collection/delivery, inspection, repair and warranty annotations; eligible delivered-service bulk deletion with audit/export data.
- Cities/areas/categories/service categories: active lists, legacy/protected aliases, uniqueness/reactivation and soft/hard behavior defined by each route; category deletion also checks x-requested-with.
- Public share links: call, service and sales JWT creation/validation/submission, legacy service submit aliases, process-local replay tracking, one-hour public-access cookie/token issuance and lookup lists. Sales share may choose a fallback creator when no matching creator exists.
- Sales entries: GST uniqueness/format, contacts/address/area/city, visits/calls/geolocation logs, search, date-filtered aggregated report/detail/edit.
- Brands, bulk product merge/replace/delete (10,000 input cap), dispatch locations and order hold/bill/complete/cancel/revert; personal and company brand read scopes.
- Notifications: bounded owner-scoped reads/unread count/mark/delete/bulk delete; periodic expiry. Health/liveness, sockets, SMTP and process lifecycle complete the backend surface.

## Authentication, permissions and validation

Global HTTP middleware order and per-route role arrays appear in 02. authMiddleware uses Bearer tokens and queries current accounts on each authenticated request (profile reused by /auth/me). SPECIAL_ADMIN uses id -1 and configured environment credentials instead of a User row. Roles observed: HOST, ADMIN, ENGINEER, SALES_EXECUTIVE, ACCOUNTANT, COMPANY_PAYROLL, TALLY_CALLER, SALES_ADMIN, COMPANY_BASED_ACCESS, SPECIAL_ADMIN. Policies differ across HTTP and socket delivery: engineers see created/assigned calls; personal order users see owned orders, companies see matching brands and cannot cancel. Pure helper tests cover selected boundaries, not every endpoint.

Validation is inline, inconsistent and based on truthiness, Number/parseInt/isNaN, safe integer checks, trim/length/array bounds, enum checks, GST regex, YYYY-MM-DD parsing and state guards. TypeScript casts on req.body/query do not validate runtime shape. Sanitization includes string trims/capitalization, date parsing and parameterized SQL; no centralized schema validator or comprehensive HTML escaping was found. Avoid adding new validation silently during extraction.

## Database relationships and consistency

05 includes every model field/default/constraint/index/relation and each Prisma call expression. User relates to audit histories, sales entries/logs/orders/holds; Customer relates to calls/services; City→Area cascades, SalesEntry→SalesLog cascades and links to Orders; Order→OrderHold cascades. Numerous ownership/assignment/location/brand relationships use strings instead of FKs (Call assignedTo/createdBy, Notification userId, BrandProduct brandName, Order brandName/dispatchFrom). Cascade rules in schema and name-based historical attribution must survive the migration. Stored role/status strings are not Prisma enums. Live database drift is unverified this phase.

## Existing defects and architectural risks (separate from migration)

| ID | Priority | Finding | Source | Source evidence / current limitation |
|---|---|---|---|---|
| BUG-001 | High | Migration history cannot build an empty database | [backend/scripts/checkMigrationHistory.mjs:1](../../backend/scripts/checkMigrationHistory.mjs#L1) | Executed check failed: early ALTER/REFERENCES, 15 missing model table creations, loose SQL file; isolated integration fixture setup blocked. |
| BUG-002 | High | Special-admin credential recovery is a success-reporting no-op | [backend/src/index.ts:873](../../backend/src/index.ts#L873) | Handler validates cached OTP then deletes it and reports success; no environment/database credential update. |
| BUG-003 | High | One-use share consumption is process-local and non-atomic | [backend/src/index.ts:247](../../backend/src/index.ts#L247) | Set clears at >1000 entries; restart/multiple replicas lose consumed state. Parallel submissions can check before either consumes; reproduce with isolated tests. |
| BUG-004 | High | Device-only limiter bypass and fail-open behavior | [backend/src/utils/progressiveLimiter.ts:52](../../backend/src/utils/progressiveLimiter.ts#L52) | Client controls x-device-id and forwarded-for fallback; DB errors in checks/failed-attempt writes return unlocked defaults. Exploitability/runtime infra not tested. |
| BUG-005 | High | Express 4 async error escape paths | [backend/src/index.ts:4150](../../backend/src/index.ts#L4150) | Brand lookup in POST /orders awaits before route try/catch; rejected promises are not forwarded automatically by Express 4. unhandledRejection exits the process. Isolated failure injection pending. |
| BUG-006 | Medium | Error responses can expose implementation details | [backend/src/index.ts:489](../../backend/src/index.ts#L489) | Health returns err.message; many route catches serialize String(err), bypassing production global error redaction. Exact sensitivity depends on thrown errors. |
| BUG-007 | Medium | Secret verification accepts raw equality fallback | [backend/src/index.ts:614](../../backend/src/index.ts#L614) | bcrypt result is combined with dbUser.secretPassword !== secretPassword. Legacy plaintext path and compare-to-stored-hash behavior require characterization. |
| BUG-008 | Medium | Weak randomness and permissive recovery defaults | [backend/src/index.ts:274](../../backend/src/index.ts#L274) | OTP uses Math.random; special-admin recovery secret/email fallbacks lack equivalent login missing-config guard. No secret/default values reproduced here. |
| BUG-009 | High | Broad session-only routes and inconsistent record authorization | [backend/src/index.ts:1673](../../backend/src/index.ts#L1673) | Increment accepts any authenticated user without owner/role check; many list/service/customer/share routes rely on session only. Intended policy unknown; preserve and flag before any policy change. |
| BUG-010 | Medium | DB commit and side effects are separate | [backend/src/index.ts:1929](../../backend/src/index.ts#L1929) | Bulk delete reads eligibility before transaction, commits then writes notifications/mail. Later failure may report 500 after successful deletion. Broadcast conditional on other HOST users; counters not decremented in these handlers. |
| BUG-011 | Medium | Operational script and generated artifact drift | [backend/package.json:1](../../backend/package.json#L1) | seed script points to absent scripts/seed.js. dist contains additional legacy entry and seed artifacts; source route equivalence does not prove artifact behavior. |
| BUG-012 | Medium | Lifecycle and replica coupling | [backend/src/index.ts:4513](../../backend/src/index.ts#L4513) | Shutdown exits after Prisma disconnect without HTTP/socket draining; several intervals not individually disposed. Cleanup and OTP/share caches run per process. |

These are current behaviors/source risks, not newly introduced regressions. Runtime exploitability and intended business policy are not established by static evidence. Keep a separate defect track and require explicit intentional-difference approval for fixes during migration.

## Environment and configuration dependencies

| Variable name | Source sites | Requirement / behavior |
|---|---|---|
| DATABASE_URL | [backend/src/index.ts:55](../../backend/src/index.ts#L55), [backend/src/index.ts:64](../../backend/src/index.ts#L64) | Required at startup; PostgreSQL URL; Neon connect_timeout default 20s |
| EMAIL_PASS | [backend/src/index.ts:266](../../backend/src/index.ts#L266) | SMTP transport auth; values withheld |
| EMAIL_USER | [backend/src/index.ts:265](../../backend/src/index.ts#L265), [backend/src/index.ts:282](../../backend/src/index.ts#L282), [backend/src/index.ts:317](../../backend/src/index.ts#L317), [backend/src/index.ts:354](../../backend/src/index.ts#L354), [backend/src/index.ts:794](../../backend/src/index.ts#L794) | SMTP transport auth; values withheld |
| FRONTEND_ORIGIN | [backend/src/index.ts:119](../../backend/src/index.ts#L119), [backend/src/index.ts:3085](../../backend/src/index.ts#L3085), [backend/src/index.ts:3112](../../backend/src/index.ts#L3112), [backend/src/index.ts:3140](../../backend/src/index.ts#L3140) | HTTP CORS allowlist and generated share URLs; loopback fallback |
| JWT_SECRET | [backend/src/index.ts:225](../../backend/src/index.ts#L225), [backend/src/index.ts:225](../../backend/src/index.ts#L225), [backend/src/index.ts:228](../../backend/src/index.ts#L228) | Required >=32 chars in production; development fallback exists (value withheld) |
| KEEP_ALIVE_INTERVAL | [backend/src/index.ts:95](../../backend/src/index.ts#L95) | 0 disables; otherwise safe integer >=60000; default 240000 ms |
| NODE_ENV | [backend/src/index.ts:209](../../backend/src/index.ts#L209), [backend/src/index.ts:225](../../backend/src/index.ts#L225), [backend/src/index.ts:3042](../../backend/src/index.ts#L3042), [backend/src/index.ts:3226](../../backend/src/index.ts#L3226), [backend/src/index.ts:4483](../../backend/src/index.ts#L4483), [backend/src/index.ts:4502](../../backend/src/index.ts#L4502) | Production secret/CORS/cookie/error mode |
| PORT | [backend/src/index.ts:463](../../backend/src/index.ts#L463), [backend/src/index.ts:463](../../backend/src/index.ts#L463) | Number conversion; default 4000 |
| RUN_READ_ONLY_DB_TESTS | [backend/tests/reports.database.test.ts:7](../../backend/tests/reports.database.test.ts#L7) | Test-only opt-in; forced 0 during this audit |
| SEED_HOST_EMAIL | [backend/scripts/seedHost.js:8](../../backend/scripts/seedHost.js#L8) | Operational seed-only; defaults exist and are withheld |
| SEED_HOST_PASSWORD | [backend/scripts/seedHost.js:7](../../backend/scripts/seedHost.js#L7) | Operational seed-only; defaults exist and are withheld |
| SEED_HOST_PHONE | [backend/scripts/seedHost.js:9](../../backend/scripts/seedHost.js#L9) | Operational seed-only; defaults exist and are withheld |
| SEED_HOST_SECRET | [backend/scripts/seedHost.js:10](../../backend/scripts/seedHost.js#L10) | Operational seed-only; defaults exist and are withheld |
| SEED_HOST_USERNAME | [backend/scripts/seedHost.js:6](../../backend/scripts/seedHost.js#L6) | Operational seed-only; defaults exist and are withheld |
| SPECIAL_ADMIN_EMAIL | [backend/src/index.ts:770](../../backend/src/index.ts#L770) | Environment-backed special-admin login/recovery; optional/missing behavior differs by handler |
| SPECIAL_ADMIN_PASSWORD | [backend/src/index.ts:689](../../backend/src/index.ts#L689), [backend/src/utils/sessionAuth.ts:35](../../backend/src/utils/sessionAuth.ts#L35) | Environment-backed special-admin login/recovery; optional/missing behavior differs by handler |
| SPECIAL_ADMIN_SECRET | [backend/src/index.ts:744](../../backend/src/index.ts#L744), [backend/src/index.ts:769](../../backend/src/index.ts#L769) | Environment-backed special-admin login/recovery; optional/missing behavior differs by handler |
| SPECIAL_ADMIN_USERNAME | [backend/src/index.ts:688](../../backend/src/index.ts#L688), [backend/src/index.ts:920](../../backend/src/index.ts#L920), [backend/src/utils/sessionAuth.ts:36](../../backend/src/utils/sessionAuth.ts#L36) | Environment-backed special-admin login/recovery; optional/missing behavior differs by handler |

Compiler/package: ESM and .js import paths, TypeScript build to dist, test config extends runtime config with rootDir '.' and noEmit. npm start executes dist/index.js, dev executes src/index.ts, build runs tsc. Prisma generate is postinstall. db:deploy guards migration history; db:push remains a mutating command and was not run. seed-host creates a HOST and logs sensitive credentials; defaults/values are omitted here. checkMigrationHistory only reads SQL, auditDatabase opens a read-only transaction but was not executed. The Gujarat and city/area scripts mutate reference data and were not run.

## External boundaries, files and background tasks

Integrations: PostgreSQL/Prisma (Neon-specific connection defaults), Gmail SMTP/Nodemailer, Socket.IO/Engine.IO clients. FRONTEND_ORIGIN is a URL/CORS configuration dependency, not an additional remote API client. No other outbound HTTP/SMS/payment/cloud-storage adapter was found in runtime source. No multipart middleware, file storage, file upload/download streaming or static-file HTTP mount was found. Bulk delete returns callsData/servicesData JSON for client-side export; share links refer to public forms, not stored files. Operational SQL/migration files are never HTTP file upload endpoints.

Five runtime intervals and retry/session-expiry timers are fully listed in 06. In-memory OTP/share state and local socket iteration prevent safe horizontal equivalence without further design, but durable storage/queues are outside a pure MVC extraction.

## Generated artifacts and runtime uncertainty

- backend/dist/index.js: 182 concrete functions, 114 explicit routes; 0 artifact-only routes, 0 source routes absent from this artifact. This is the npm start target.
- backend/dist/prisma/seed.js: 3 concrete functions, 0 explicit routes; 0 artifact-only routes, 114 source routes absent from this artifact. Other executable/generated artifact; not the npm start target.
- backend/dist/services/customerHistory.js: 3 concrete functions, 0 explicit routes; 0 artifact-only routes, 114 source routes absent from this artifact. Other executable/generated artifact; not the npm start target.
- backend/dist/services/interactions.js: 4 concrete functions, 0 explicit routes; 0 artifact-only routes, 114 source routes absent from this artifact. Other executable/generated artifact; not the npm start target.
- backend/dist/services/reportQueries.js: 2 concrete functions, 0 explicit routes; 0 artifact-only routes, 114 source routes absent from this artifact. Other executable/generated artifact; not the npm start target.
- backend/dist/src/index.js: 17 concrete functions, 9 explicit routes; 2 artifact-only routes, 107 source routes absent from this artifact. Other executable/generated artifact; not the npm start target.
- backend/dist/utils/accountVerification.js: 2 concrete functions, 0 explicit routes; 0 artifact-only routes, 114 source routes absent from this artifact. Other executable/generated artifact; not the npm start target.
- backend/dist/utils/authorization.js: 3 concrete functions, 0 explicit routes; 0 artifact-only routes, 114 source routes absent from this artifact. Other executable/generated artifact; not the npm start target.
- backend/dist/utils/databaseConnection.js: 5 concrete functions, 0 explicit routes; 0 artifact-only routes, 114 source routes absent from this artifact. Other executable/generated artifact; not the npm start target.
- backend/dist/utils/httpError.js: 1 concrete functions, 0 explicit routes; 0 artifact-only routes, 114 source routes absent from this artifact. Other executable/generated artifact; not the npm start target.
- backend/dist/utils/keepAlive.js: 1 concrete functions, 0 explicit routes; 0 artifact-only routes, 114 source routes absent from this artifact. Other executable/generated artifact; not the npm start target.
- backend/dist/utils/progressiveLimiter.js: 8 concrete functions, 0 explicit routes; 0 artifact-only routes, 114 source routes absent from this artifact. Other executable/generated artifact; not the npm start target.
- backend/dist/utils/queryFilters.js: 2 concrete functions, 0 explicit routes; 0 artifact-only routes, 114 source routes absent from this artifact. Other executable/generated artifact; not the npm start target.
- backend/dist/utils/sessionAuth.js: 4 concrete functions, 0 explicit routes; 0 artifact-only routes, 114 source routes absent from this artifact. Other executable/generated artifact; not the npm start target.
- backend/dist/utils/transaction.js: 2 concrete functions, 0 explicit routes; 0 artifact-only routes, 114 source routes absent from this artifact. Other executable/generated artifact; not the npm start target.

Equal route sets do not establish handler equivalence. Existing dist/src/index.js and dist/prisma/seed.js have no corresponding active source build target evident from current src layout; do not assume they are deployed or safe to invoke. No generated artifact was executed or rebuilt in this audit. Deployment entry point/content must be reconciled before claiming a production baseline.

## Test gaps, migration sequence and readiness

21 executed unit/mock tests pass; one DB report test skips. There are no executing HTTP contract, full RBAC, real mutation rollback/concurrency, live socket transport, OTP/SMTP/share replay, job lifecycle or load baselines. Main server remains unmeasured by test coverage. Prior reports do not substitute for these checks.

Recommended sequence: (1) freeze IDs/hashes and review findings/uncertainties; (2) reconcile isolated database setup and deployed artifact selection; (3) establish the HTTP/role/DB/socket characterization matrix and repeatable performance manifest; (4) after explicit approval, separate side-effect-free app construction/bootstrap/config; (5) extract auth/policies/middleware preserving order; (6) migrate reference/read routes, then customers/calls/services, sales/share, and orders/bulk deletion with transaction owners intact; (7) extract mail/sockets/jobs, or earlier where needed to inject deterministic test adapters; (8) reconcile every original ID, rerun all contracts and compare measurements; (9) review intentional differences and release/rollback plan.

Readiness: **planning inventory available; implementation approval and migration acceptance remain blocked by characterization/integration/performance gaps and broken fresh-database migration history.** No guarantee of functional equivalence is possible yet. The source snapshot has complete file/route/function extraction within the stated scope; semantic rule classification, runtime reachability and deployment state need the documented verification. Stop here until explicit implementation approval.

<!-- artifact supplement -->
## Artifact supplement

The canonical src and npm-start dist/index.js each register 114 route pairs. A separately invocable legacy dist/src/index.js registers nine routes, including **two additional route pairs** (116 across all variants). It does not run via current npm start; deployment use is unverified. Do not merge its insecure auth/response behavior into the canonical baseline. All 239 generated function bodies and 218 generated database sites are recorded separately in baseline.json.artifactInventory to avoid duplicate source counts. Generated source-map JSON embeds historical source; maps are hashed artifacts, not independent executing implementations.

Legacy entry permits unauthenticated POST /users and customer/call lists/writes; login includes plaintext/legacy hash fallback and emits unstamped JWTs. These are source-confirmed properties of the old artifact, not evidence of current production exposure. The generated seed artifact is never invoked by current package seed script. A deployment owner must explicitly disposition these artifacts.
