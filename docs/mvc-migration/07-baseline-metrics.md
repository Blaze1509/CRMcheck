# Quantitative and behavioral baseline

<!-- implementation-status -->
> This document retains the pre-migration audit snapshot. Current implementation, actual mappings and validation: [13-implementation-progress.md](13-implementation-progress.md), [after-mvc.json](after-mvc.json).

Captured 2026-12-12. After-MVC fields remain Pending because implementation is not authorized. These counts describe source structure, not functional equivalence.

| Metric | Before MVC | After MVC | Difference | Status | Counting methodology |
|---|---:|---:|---:|---|---|
| API endpoints | 114 | Pending | — | Static inventory | Explicit HTTP registrations; 41 GET, 50 POST, 14 PUT, 9 DELETE |
| Business operation units | 956 | Pending | — | Static inventory | Overlapping traceability units; see operation definitions |
| Functions and methods | 312 | Pending | — | Static inventory | 219 runtime + 14 operational + 79 test; callbacks included |
| Runtime functions | 219 | Pending | — | Static inventory | src only; dist reported separately |
| Database operation sites | 234 | Pending | — | Static inventory | 199 runtime + scripts/test sites; includes connection lifecycle |
| Middleware registrations | 7 | Pending | — | Static inventory | 6 app.use + 1 io.use; not route reuse |
| Custom HTTP middleware implementations | 6 | Pending | — | Static inventory | Named/anonymous implementations; role factory excluded |
| Validation guard sites | 177 | Pending | — | Static inventory | AST proxy; exact conditions retained |
| Authorization rule sites | 76 | Pending | — | Static inventory | AST proxy; not a proven complete permission count |
| All if/role rule sites | 503 | Pending | — | Static inventory | Includes 3 test fixture if sites |
| WebSocket event sites | 69 | Pending | — | Static inventory | 69 registration/emission sites; 43 distinct literal event names |
| Distinct emitted literal socket events | 41 | Pending | — | Static inventory | Excludes connection/disconnect listeners; dynamic names documented |
| External boundary integrations | 3 | Pending | — | Static inventory | Database, SMTP, Socket.IO transport |
| Background interval registrations | 5 | Pending | — | Static inventory | Runtime setInterval sites; callbacks can be conditional |
| All timer registrations | 10 | Pending | — | Static inventory | Runtime and supporting source timers; setTimeout plus intervals |
| Error catch/throw sites | 194 | Pending | — | Static inventory | Static sites across runtime/scripts/tests; HTTP errors separately inventoried |
| Test cases | 22 | Pending | — | Executed | 21 passed; 1 opt-in database test skipped |
| Test coverage (loaded source only) | 85.71% lines | Pending | — | Measured, partial scope | 83.26% branches; 96.08% functions; index.ts absent |
| Test coverage (entire backend) | Unmeasured | Pending | — | Unmeasured | No valid full-source denominator; never report 85.71% as full coverage |
| Files / directories | 79 / 24 | Pending | — | Static inventory | Excludes dependencies; includes generated and hidden files; root directory included |
| Prisma models | 21 | Pending | — | Static inventory | Schema declarations, not live database verification |
| Environment keys referenced | 18 | Pending | — | Static inventory | Names only; includes script/test-only keys |

## Reproduction and limits

Run `node docs/mvc-migration/audit.cjs` then `node docs/mvc-migration/finish-audit.cjs`, `node docs/mvc-migration/artifact-review.cjs` and `node docs/mvc-migration/finalize.cjs`, `node docs/mvc-migration/artifact-review.cjs` and `node docs/mvc-migration/finalize.cjs`, `node docs/mvc-migration/artifact-review.cjs` and `node docs/mvc-migration/finalize.cjs` from the repository root. These documentation-only scripts use installed TypeScript and built-in Node APIs, never import the backend, and never connect to a database. File digests freeze source content; IDs containing offsets describe the BEFORE snapshot and must be carried forward, not regenerated as new IDs after moving code. `baseline.json.countingMethodology` defines classifiers precisely. Proposed destinations are planning assignments; actual destination symbols and contract tests remain pending.

- **files**: Recursive backend excluding node_modules; include hidden metadata, SQL, text references, dist and maps. No frontend files. Directories include backend root.
- **functions**: AST concrete FunctionLike nodes with body in src, scripts, tests; includes callbacks, methods/constructors, excludes declarations and dist duplicates; runtime and artifact counts separate.
- **apis**: Explicit app HTTP registrations in src/index.ts; GET implicit HEAD and middleware/CORS/wildcard fallbacks separate; compare invocable dist artifacts separately.
- **businessOperations**: Overlapping traceability units: API use cases + non-test named supporting operations + non-test if/requireRole sites + non-test DB sites + realtime registration/emission sites. This does not claim a disjoint semantic capability count.
- **database**: Prisma/tx call or tagged-template sites; upsert, raw, transaction, connection each separate; no runtime query-count inference or count inflation for included relations.
- **validation**: if-site whose then body includes HTTP 400, HttpError(400) or InputError, unless authorization classifier matches first. Syntactic proxy, not semantic completeness.
- **authorization**: requireRole registration or if condition mentioning role, orderScope, canCancelOrder, assignedTo, createdBy, or user-brand boundaries. Some data-related role conditions are false positives; aliases such as canComplete may be missed; exact rules and full code retained.
- **errors**: AST catch clauses and throw statements. Error HTTP responses preserved separately in API records. Not a count of all runtime failure combinations.
- **middleware**: app.use/io.use registrations counted once each; separately six custom HTTP implementations: cache-control, auth, role closure, public access, error, 404; requireRole is a factory. Route reuse does not create new definitions.
- **events**: Socket/IO on/emit and emitToAll call sites; both lifecycle events and emitted domain events; distinct literal names separately; dynamic event delivery not guessed.
- **jobs**: Runtime setInterval registrations (5), with timers/retries/session expiration separately as setTimeout sites. Function-local keep-alive conditional, not always enabled.
- **integrations**: Three boundary adapters: PostgreSQL, SMTP, Socket.IO; no claim of three external SaaS vendors.
- **tests**: Top-level node:test test() declarations, 22; 21 execute and one database test skips. No per-assertion inflation.
- **coverage**: Node V8 experimental test coverage with src/**/*.ts inclusion; only loaded modules appear. Do not treat loaded-source coverage as full backend coverage.

## Executed checks

- `npm.cmd run typecheck`: passed (both runtime and test TypeScript configurations, no emit/incremental writes). PowerShell blocked npm.ps1; using npm.cmd succeeded.
- `RUN_READ_ONLY_DB_TESTS=0`, Node v22.23.1: 21 tests passed, 0 failed, 1 skipped. See [test-results.txt](test-results.txt). Initial sandbox attempt failed in tsx user-profile lookup before assertions; an approved retry succeeded. Empty coverage from the failed run is invalid and discarded.
- Source-only V8 coverage: 85.71% lines, 83.26% branches, 96.08% functions over 12 loaded source files. `src/index.ts` is not imported and its routes are untested. The earlier all-loaded-file report also included test files and must not be used as application coverage. Full backend coverage remains null.
- `node scripts/checkMigrationHistory.mjs`: failed on existing ordering, missing table creation and an out-of-directory SQL file; see [migration-history-results.txt](migration-history-results.txt). This check is read-only on repository SQL.

Reproduce tests from backend in PowerShell:

```powershell
$env:RUN_READ_ONLY_DB_TESTS = "0"
node --experimental-test-coverage --test-coverage-include="src/**/*.ts" --import tsx --test tests/security.test.ts tests/queries.test.ts tests/transactions.test.ts tests/reports.database.test.ts tests/backendPerformance.test.ts
npm.cmd run typecheck
node scripts/checkMigrationHistory.mjs
```

## Behavioral evidence

| Behavior | Current evidence | Remaining characterization |
|---|---|---|
| Status/body/header contracts | All 114 handler snapshots and response expressions in 02; static only | Execute HTTP matrix and persist schemas/snapshots |
| JWT validation | Unit tests: expiry, wrong key, missing expiry, deleted account, changed stamps/roles/brands, transient retry | Every route, header parsing, special admin, actual 401/403/503 wire responses |
| RBAC and scoped records | Pure-function tests for calls/notifications/order events and cancellation/scope | Full role × endpoint × record matrix |
| Validation | Date/query/history units verified; route guards retained | Arrays/objects/nulls, empty/oversized body, invalid IDs and enum transitions for every API |
| DB mutations/rollback | Mock tests verify shared tx client and bounded P2034 retries | Real rollback, uniqueness races, deadlocks and post-commit side effects in isolated DB |
| Reports | Parameterized builders unit-tested; opt-in DB test skipped | Exact values and query counts with seeded snapshot |
| Sockets | Event-policy unit tests; exact payload expressions retained | Real connections, reconnect, revocation, expiry and payload schemas |
| Email and background work | Static sender/timer definitions | SMTP sink, fake-clock expiry, failures, shutdown and replica behavior |

## Performance comparison protocol (not executed)

No P50/P95/P99, SQL-per-request, memory or CPU baseline was measured. Do not interpret test duration as API latency. Before migration, provision an isolated PostgreSQL snapshot with deterministic synthetic users for all ten session roles, active/inactive reference records, linked/unlinked customers, each call/service/order status, duplicate phones/GST cases, bounded history and products at 1/100/10,000. Record fixture hash, schema hash, source commit, package-lock hash, installed Node/PostgreSQL versions, CPU/RAM/OS, timezone Asia/Kolkata, TLS/network region, connection pool/timeout settings and enabled timers. Use an SMTP sink and loopback Socket.IO clients.

Restore the same snapshot before each mutation workload; use fixed seed, clock, account IDs and request trace. Warm for 60s, then record 3 × 300s runs at fixed concurrency 1, 10 and 50 for each module, plus an agreed mixed traffic trace. Compare cold runs separately. Collect per-request status/error/schema, DB query events with request correlation, duration histograms, process RSS/heap, process.cpuUsage deltas and database resource limits. Report sample counts, error rates, P50/P95/P99 and variance; exclude startup only by declared policy. Synthetic traces must cover reads, successful writes, rejected writes, public share, reports and live events. No run is authorized against production.

Acceptance: same status/contract and DB deltas for each fixture; no unapproved behavioral difference. Performance budgets must be agreed from measured before-run variability before migration (not invented now); investigate every unexplained latency, query-count, memory/CPU or error-rate change. Store raw measurements, manifests and command lines alongside future results.

<!-- artifact supplement -->
## Generated variant counts

The canonical src and npm-start dist/index.js each register 114 route pairs. A separately invocable legacy dist/src/index.js registers nine routes, including **two additional route pairs** (116 across all variants). It does not run via current npm start; deployment use is unverified. Do not merge its insecure auth/response behavior into the canonical baseline. All 239 generated function bodies and 218 generated database sites are recorded separately in baseline.json.artifactInventory to avoid duplicate source counts. Generated source-map JSON embeds historical source; maps are hashed artifacts, not independent executing implementations.

| Additional metric | Before MVC | After MVC | Difference | Status |
|---|---:|---:|---:|---|
| Generated function bodies (separate from 312 source/script/test) | 239 | Pending | — | Static |
| Generated Prisma/tx call sites (separate) | 218 | Pending | — | Static |
| Legacy-only route pairs | 2 | Pending | — | Deployment use unverified |
| Unique route pairs across source and artifacts | 116 | Pending | — | Static union; not one server surface |

<!-- metric breakdowns -->
## Count breakdowns


### API by method

| Category | Before MVC |
|---|---:|
| GET | 41 |
| POST | 50 |
| PUT | 14 |
| DELETE | 9 |

### API by first route segment

| Category | Before MVC |
|---|---:|
| live | 1 |
| health | 1 |
| auth | 12 |
| users | 4 |
| calls | 11 |
| customers | 6 |
| carry-in-customers | 1 |
| analytics | 3 |
| notifications | 5 |
| cities | 5 |
| areas | 5 |
| categories | 5 |
| service-categories | 5 |
| carry-in-services | 9 |
| api | 3 |
| share | 8 |
| share-service | 2 |
| sales-logs | 2 |
| sales-entries | 7 |
| brands | 7 |
| locations | 4 |
| orders | 8 |

### Functions by responsibility

| Category | Before MVC |
|---|---:|
| operational script | 14 |
| runtime support/middleware | 40 |
| runtime callback | 58 |
| HTTP handler | 114 |
| domain/report service | 7 |
| test/fixture | 79 |

### Database call sites by category

| Category | Before MVC |
|---|---:|
| Upsert (Create or Update) | 6 |
| Read | 115 |
| Connection | 8 |
| Transaction | 5 |
| Raw query | 16 |
| Create | 27 |
| Delete | 10 |
| Update | 47 |
| Aggregation | 0 |

### Operation units by kind

| Category | Before MVC |
|---|---:|
| API use case | 114 |
| Named supporting operation | 50 |
| Conditional rule | 500 |
| Database effect | 223 |
| Realtime effect | 69 |

The module `api` above is the three public-access token/city/area routes. Aggregation is zero ORM aggregate/groupBy sites; raw SELECT aggregates are already included in Raw query. All breakdowns inherit the scopes and proxy limits defined above. After-MVC values remain Pending.

<!-- current-comparison -->
## Current comparison

Completed 2026-12-13 (Asia/Calcutta). Counts describe the implemented structure; production acceptance remains pending. BEFORE cells above remain the original audit snapshot.

| Metric | Before MVC | Current MVC | Difference | Status / explanation |
|---|---:|---:|---:|---|
| API endpoints | 114 | 114 | 0 | 114/114 canonical routes and original registration order checked |
| Original operation tracking units | 956 | 956 | 0 | Zero unmapped original units; overlapping tracking units, not a disjoint semantic count |
| Functions/methods across runtime, scripts and tests | 312 | 576 | 264 | Layer factories and new test/benchmark harnesses explain growth |
| Runtime functions/callbacks | 219 | 287 | 68 | 306/312 original bodies preserved overall; six lifecycle rewrites mapped |
| Database call sites, all source scopes | 234 | 271 | 37 | New synthetic test/harness calls included |
| Runtime database call sites | 199 | 199 | 0 | Two signal-specific disconnect sites merged (-1), plus explicit failed-startup disconnect (+1) |
| Middleware registrations | 7 | 7 | 0 | Same app.use/io.use registration counting |
| Custom HTTP middleware definitions | 6 | 6 | 0 | Same six implementations; factory wrappers excluded |
| Validation guard proxy sites | 177 | 177 | 0 | Same syntactic classifier; not semantic validation completeness |
| Authorization rule proxy sites | 76 | 76 | 0 | Same syntactic classifier; exact role arrays and handler conditions retained |
| Socket event/registration sites | 69 | 69 | 0 | Runtime transport/policy checks plus original body mappings |
| External boundary adapters | 3 | 3 | 0 | PostgreSQL, SMTP and Socket.IO transport; no new adapter |
| Runtime interval registrations | 5 | 5 | 0 | Timers start explicitly; all handles now stopped on shutdown |
| All timer sites | 10 | 13 | 3 | Additional timers belong to test/benchmark harnesses |
| Catch/throw sites, all source scopes | 194 | 211 | 17 | Includes new fixture guards and test failure handling; not runtime failure combinations |
| Top-level node:test declarations | 22 | 39 | 17 | 37 pass and two opt-ins skip in default run; nine nested database cases execute separately |
| Files | 79 | 278 | 199 | Includes generated JS/maps; dependencies excluded |
| Directories including backend root | 24 | 52 | 28 | Same first-party recursive scope |
| Prisma models | 21 | 21 | 0 | Schema source hash unchanged |
| Referenced environment keys | 18 | 22 | 4 | Four new isolated-test-only keys; values omitted |

Loaded-source coverage: 85.71% before (12 helper files only), 78.21% current (controllers/routes/app/server/helpers loaded, executable entry excluded). These scopes differ, so no coverage delta is asserted. Whole-backend all-files coverage remains unmeasured; isolated DB coverage was not merged.

Behavioral evidence: 37 default tests pass; nine disposable PostgreSQL scenarios plus the read-only report test pass separately. Both opt-in parents skip safely by default. Performance: measured P50/P95/P99, SQL counts and Node CPU/RSS are in 14; query counts match but timing acceptance is open. No missing original function/operation mappings, schema change or dependency lock change was found.
