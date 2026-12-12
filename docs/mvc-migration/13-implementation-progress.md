# MVC migration implementation

Completed 2026-12-13 (Asia/Calcutta). User authorization: “start now make sure to do correctly.” The source restructuring is implemented locally. Production deployment and full acceptance are pending; no production database was used or modified. The existing Prisma schema and dependency lockfile are byte-for-byte unchanged.

## What changed

- The 4,554-line executable entry became a six-line bootstrap. [app.ts](../../backend/src/app.ts) constructs the application; [server.ts](../../backend/src/server.ts) owns environment loading, client initialization, startup, jobs and process signals. Importing either module does not start the backend.
- All **114 canonical routes** are defined in 15 route modules and controller factories. [routes/index.ts](../../backend/src/routes/index.ts) registers them in the original global order, including legacy aliases and original middleware arrays. No URL/method or policy was intentionally changed.
- Ten transaction-owning use cases moved to five services: six order edits/transitions/reversion, protected user deletion, product replacement/merge, call bulk deletion and service bulk deletion. Controllers keep HTTP validation/response mapping and the existing preflight/post-commit order. Existing customer interaction/history services remain.
- Sessions, credential checks, lockout and token helpers live in services/auth; pure role/ownership/event decisions in policies; shared order roles in constants; query/date validation in validators; errors in errors; parameterized report queries and transaction helper in repositories. Prisma schema remains the persistence model; no duplicate ORM model layer was added.
- CORS/database/environment configuration, HTTP middleware, SMTP integration, sockets and explicit background-job lifecycle have dedicated modules. Existing helper import paths remain available as compatibility re-exports. No new dependency was installed.
- Remaining inline controller orchestration and validations were deliberately preserved. This is a functional MVC separation with targeted services, not a claim that every controller is maximally thin or every validation has already been extracted. Further extraction can use the frozen characterizations.

## Actual module route counts

| Module | Routes |
|---|---:|
| health | 2 |
| auth | 12 |
| users | 4 |
| calls | 11 |
| customers | 7 |
| analytics | 3 |
| notifications | 5 |
| reference | 20 |
| carryIn | 9 |
| publicAccess | 3 |
| share | 10 |
| sales | 9 |
| brands | 7 |
| locations | 4 |
| orders | 8 |

## Traceability and structural comparison

| Measure | Before | After / evidence |
|---|---:|---|
| Canonical routes | 114 | 114; original order, exact middleware arrays, handler AST/argument checks |
| Runtime functions/callbacks | 219 | 287; factories/wrappers and lifecycle split explain change |
| All source/script/test functions | 312 | 576; test and isolated benchmark harnesses included |
| Original function IDs | 312 | 306 body matches, 6 reviewed bootstrap rewrites, 0 unresolved |
| Original operation units | 956 | 956 mapped; overlapping tracking units, not disjoint domain capability counts |
| Runtime DB call sites | 199 | 199; two signal-specific disconnect sites merged (-1), plus explicit failed-startup disconnect (+1) |
| Runtime if/role sites | 486 | 486; equality alone is not proof; exact rules retained by body/route checks |
| Runtime socket sites | 69 | 69; event policy and live transport tests added |
| Interval registrations | 5 | 5; start explicitly, dispose all handles on shutdown |
| Prisma models | 21 | 21; schema hash unchanged |
| Files / directories | 79 / 24 | 278 / 52; includes locally regenerated JS/maps and harnesses |
| Dependency lockfile | Original | Hash unchanged |

[after-mvc.json](after-mvc.json) contains every original file/function/operation mapping with actual source locations. [implementation-mapping.json](implementation-mapping.json) and [workflow-extractions.json](workflow-extractions.json) record extraction lineage. The original arrays/counts in baseline.json remain the BEFORE snapshot; its migration field points to current results. Re-run `node docs/mvc-migration/migration-report.cjs` then `node docs/mvc-migration/update-progress.cjs` after verification. Pre-migration audit generators are guarded against overwriting the baseline now. One-time extraction scripts must not be rerun.

## Validation executed

- `npm.cmd run typecheck`: passed for runtime and tests.
- `npm.cmd run build`: passed. Compiled ESM app construction smoke: 114 routes, no DB access/listen side effects. npm start still targets dist/index.js; dev still targets src/index.ts. Build the backend before running a fresh checkout; generated dependent modules are ignored build outputs.
- Default regression/coverage run: **37 passed, 0 failed, 2 opt-in database tests skipped**. [after-test-results.txt](after-test-results.txt). Tests compare all 114 handler results/query arguments/effects against the frozen original on empty-store/error fixtures, exact middleware/route order and extracted transaction bodies/arguments. Wire tests exercise every session-protected route's missing-auth rejection, every explicit role middleware's engineer denial, login/profile/stale accounts/503, health/HEAD/preflight/public tokens/parser/404, positive order flow, real Socket.IO auth/scoped events/removal/revocation. These fixtures are not every valid/invalid/role combination for every endpoint.
- Dedicated disposable PostgreSQL run: **9 behavior scenarios plus the existing read-only report integration passed** (Node reports 11 passing entries including the parent). Covers real rollback, concurrent customer upserts/counters, racing order transitions, protected reversion, product rollback/merge, rollback of user unassignment after audit denial and eligible bulk deletion with preserved counters, and the actual compiled entry starting against the owned database, serving live/health probes and exiting through its registered shutdown hook; a failed compiled startup also releases its own hooks, timers, socket server and database client. Non-empty report fixtures exercised grouped/raw SQL. [isolated-db-results.txt](isolated-db-results.txt).
- The cluster binds loopback, has a unique server setting checked before test writes, and receives an explicit constructed URL. It was stopped and its generated directory removed. Application .env database values were never used as a test destination. Fresh test schema creation used db push on that owned cluster only; no migration-history repair or deployment to an existing database occurred. Early Windows sandbox/process-pipe failures were harness failures, corrected before these verified runs; their stopped temporary clusters were also removed.
- Loaded-source V8 coverage: **78.21% lines / 56.13% branches / 91.42% functions**. The executable entry is excluded; isolated DB results are separate and not merged. Before's 85.71% covered 12 helper modules only, so the percentages are not comparable evidence of regression.
- Supplemental noUnusedLocals inspection found inherited unused query-result bindings (assignedUsers, entry). Their queries/mutations were preserved; this optional flag is not enabled by the existing compiler configuration. New unused injected io bindings were removed.
- Exploratory performance: two opposite-order runs, each with 2,880 measured reads per variant across eight endpoints/concurrency 1 and 8; query counts and fixture hashes matched throughout. [14-local-performance-comparison.md](14-local-performance-comparison.md) explains tail-latency/CPU order sensitivity. Performance acceptance is **open**, not passed.

## Intentional infrastructure differences

- **MVC-DIFF-001**: Importing/constructing app is inert for DB/timers/listening/process hooks; explicit server bootstrap starts existing operational effects. Evidence: Application-construction test, no-emit typechecks and production build.
- **MVC-DIFF-002**: Shared shutdown stops all registered application intervals, not only keep-alive. Both existing process signals retain Prisma disconnect and exit behavior. Evidence: Fake-timer lifecycle plus compiled normal-start/shutdown and failed-start cleanup tests; external OS signal delivery/draining remain unverified.
- **MVC-DIFF-003**: Signal callbacks share one disconnect site (-1), while explicit failed-startup cleanup adds a disconnect site (+1). Equal final counts do not prove equivalence; lifecycle actions have separate tests. Evidence: Reviewed bootstrap flow; no count-equality claim.
- **MVC-DIFF-004**: Development stack traces and Prisma diagnostic file/line/function frames reflect relocated implementations; explicit error branches, codes and response fields retained. Evidence: Source relocation is inherent to MVC extraction; diagnostic path/frame differences require normalization in future wire snapshots, not blanket error-message normalization.
- **MVC-DIFF-005**: Failed bootstrap now stops intervals, removes only its own process handlers, disconnects Prisma and closes Socket.IO before rethrowing the original error. CLI failure still exits nonzero. Evidence: Compiled-process failure test uses invalid keep-alive configuration after connecting to the owned fixture; verifies rejection, restored listener counts and natural process exit without forced termination.

## Existing defects remain separate

BUG-001–012 in the audit remain tracked, including broken migration history, special-admin recovery no-op, device-only/fail-open limiting, process-local token replay state, route-specific authorization gaps and post-commit side-effect failures. Also record **BUG-013**: the pre-existing HOST forgot-secret flow logs OTPs and returns an OTP fallback if email fails. That unsafe legacy behavior was not silently changed by this architectural migration. It needs a separately reviewed security fix.

Five historical dist artifacts remain, including dist/src/index.js with two additional customer routes and weaker authentication, and dist/prisma/seed.js. They are not selected by npm start and were not activated or deleted. Their explicit deployment-owner disposition remains open. Fresh builds from current src use the canonical 114-route server.

## Remaining acceptance and rollout work

1. Review actual mappings and intentional differences; expand characterization to the remaining happy/invalid/role/state/event/email combinations and end-to-end workflows.
2. Reconcile historical migration SQL against an isolated backup and prove a fresh deploy/restore. Do not reset production or infer deploy safety from disposable db push success.
3. Resolve the performance warning with agreed budgets, representative cardinalities and a less order-sensitive workload/environment; notification and other tail-latency differences must not be hidden by unchanged query counts.
4. Review the existing security findings, SMTP failure paths, socket expiry/reconnect/replica behavior and shutdown draining. No full vulnerability/advisory scan was executed; unchanged dependencies do not establish complete security acceptance.
5. Build and run the approved tests before release; review deployment command/artifact selection and rollback. No external deployment was performed.

Local commands:

```powershell
Set-Location backend
$env:RUN_READ_ONLY_DB_TESTS = "0"
$env:RUN_MVC_DB_TESTS = "0"
npm.cmd run typecheck
npm.cmd run build
npm.cmd test
npm.cmd run test:isolated-db
npm.cmd run test:isolated-db -- --benchmark --reverse
```

The isolated runner requires installed PostgreSQL tools on PATH, or MVC_PG_BIN pointing to their directory, and permission to start a local child server. On Unix, run as a user permitted by initdb (not root). It is never a production database test switch.

Rollback of source architecture does not require a data rollback: restore the pre-migration source entry/helpers from the original revision and rebuild; the original source hash is retained in baseline.json. Keep new files until rollback verification completes; do not delete audit evidence or reset a database.
