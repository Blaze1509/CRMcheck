# Performance implementation tracker (A01–A31)

Source of recommendations and contracts: [PERFORMANCE_OPTIMIZATION_HANDOFF.md](PERFORMANCE_OPTIMIZATION_HANDOFF.md) (13 Dec 2026, prepared on a different workspace `E:/CRM-DEEP/CallFlow`; every finding below was revalidated against this repository). Roadmap: [roadmap.md](roadmap.md).

Statuses: Not started · Already implemented · In progress · Implemented, awaiting validation · Verified · Blocked · Deferred · Not applicable · Reverted. "Verified" requires functional checks **and** a comparable measurement, not just merged code.

## Approval ledger

| Field | Value |
|---|---|
| Approved IDs | **A01–A31**, within the handoff's implementation contracts |
| Instruction / date | Owner instruction in Claude Code, 2026-12-13 ("I approve implementation of recommendations A01–A31 within their documented implementation contracts and the authorization boundaries below") |
| Approved | Application source changes, regression tests, local measurement scripts, local synthetic fixtures, bounded benchmarks in verified isolated/disposable environments, repository migration preparation and disposable migration testing, documentation |
| Not approved | Production changes or production writes; shared-database migrations; destructive DB operations; rewriting applied migration history; paid services; cloud/hosting changes; new dependencies or tools; Redis/workers/microservices; `.claude/settings.local.json`/security controls; destructive git; dropping stashes; commit/merge/push/deploy |
| Additional UI/UX approved | Only what A08 itself describes (refreshing/error indicators); no redesign |
| Schema changes | Preparation and disposable testing only; applying to any shared DB needs separate approval |

## Repository state at start (2026-12-13)

- Branch `mvc`, HEAD `955c390` (“mvc + testing files (cc)”), working tree clean. Stashes `stash@{0}` (newui frontend work, identical to the committed files) and `stash@{1}` (old lockfile flag) preserved.
- MVC architecture present (`backend/src/{routes,controllers,services,repositories,middleware,policies,sockets,jobs,…}`; 114 routes per `docs/mvc-migration/13-implementation-progress.md`).
- Earlier frontend optimizations (P1-FE in roadmap: immutable hashed-asset headers, session-scoped `/users` cache, carry-in duplicate fetch, login status checks) are committed in `955c390` and byte-identical to `stash@{0}`.
- No `AGENTS.md` in the repository.
- Baseline checks: backend typecheck passes; backend tests 37 pass / 0 fail / 2 skipped (opt-in DB suites); frontend tests 27/27; `checkMigrationHistory.mjs` fails (A20).
- **Disposable PostgreSQL (approved 2026-12-13, Option 1):** official EDB zip `postgresql-18.7-4-windows-x64-binaries.zip`, SHA-256 `c9bf7cec5fc3943bd89a3212db22d23394b1b14fa021432395bd1cbd05e77347` verified against the published `.sha256`; extracted to `D:\Tools\pgsql` (190 MB, pgAdmin/StackBuilder excluded); no Windows service, PATH unchanged; used via `MVC_PG_BIN=D:\Tools\pgsql\bin`. Major version 18 matches the earlier harness runs (18.3). Neon's major version is not recorded anywhere readable here (owner: Neon console → project settings); the schema uses no version-specific features. Python Playwright not installed; Node `playwright-core` used from `%APPDATA%/npm/node_modules/@playwright/cli`.

## Summary

| ID | Pri | Status | Depends on | Notes |
|---|---|---|---|---|
| A01 | P1 | Implemented, awaiting validation (locally verified: 5 oracles, measured) | — | Orders, carry-in, calls, DC, sales, customers paged; legacy responses unchanged without `limit`; staging validation pending deploy |
| A02 | P1 | Implemented, awaiting validation | — | Logo 643,585 → 13,913 B; sales icons 175 KB → 13 KB; lab: login −77%, dashboard −75%, sales page 398 → 236 KB |
| A03 | P1 | Verified (via A01) — no further change | A01 | Typing with 150 rows loaded: 0 long tasks, max event 56–64 ms (old build: 12–19 long tasks, 3.6 s blocked, max event 608–736 ms); no remaining hot path to memoize |
| A04 | P1 | Implemented, awaiting validation (locally verified) | — | Sales page no longer downloads all logs; activity filters/counts server-side, oracle-tested against the frontend activity index |
| A05 | P2 | Implemented, awaiting validation | A01 | No duplicate concurrent reads found (1 request per endpoint per load); live-event refreshes gated to mounted pages |
| A06 | P1 | Implemented, awaiting validation | — | Directory cancel 1 → 0 refetches (lab, n=3); repeat-call fixed 500 ms wait + full reload removed (unit-tested ordering) |
| A07 | P1 | Implemented, awaiting validation | — | Phone (calls, carry-in), city/area, public areas, order filters; reversed-order tests |
| A08 | P2 | Implemented, awaiting validation (lab-verified) | A07 | Rows kept during refresh with 'Updating results…'; failure banner + Retry; first-load spinners only |
| A09 | P2 | Implemented, awaiting validation (locally verified) | — | Order holds bounded to the loaded page; sales-entry log history cursor-paged (`logLimit`/`logCursor`) |
| A10 | P2 | Implemented, awaiting validation | — | Sales import: shared city/area resolution (100 rows/3 cities: ~200 location GETs → 4) + ≤4 rows in flight, same-GST rows in file order |
| A11 | P2 | Measured — no change needed | — | 5,000-row exports: longest block 10–39 ms (ExcelJS writes asynchronously); 5,000-row import parse 126 ms; first-use library compile already lazy |
| A12 | P2 | Implemented, awaiting validation (flag off by default; schema migration prepared, NOT applied to shared DBs) | A20 | Transactional EmailOutbox + leased worker, bounded retries, at-least-once; 8/8 + migration path 20/20 on disposable PG |
| A13 | P2 | Measured — not implemented | — | 6 → 5 statements possible, but no robustness gain under contention (18/40 vs 15/40 succeed at 8-way same-phone); counters exact in both |
| A14 | P2 | Implemented, awaiting validation | — | User count + notification retention moved after listen; startup timing needs disposable PG |
| A15 | P1 | Investigation complete (staging); production facts need owner consoles | — | Staging backend→DB 2–3 ms (co-located); cold wake 17.6 s; pool queuing measured locally (A29); no change justified by evidence |
| A16 | P2 | Implemented, awaiting validation | — | `withRetry` → typed bounded read retry (no message matching, 250/500 ms) |
| A17 | P1 | Complete locally; staging header check pending deploy | — | Edge Brotli already effective (no middleware); exact-path immutable headers built; verify with curl after the next staging deploy |
| A18 | P2 | Implemented, awaiting validation (migration prepared, not applied to shared DBs) | A20 | 3 indexes: customer history 5.36/4.11 → 0.12/0.10 ms, directory page 7.53 → 0.10 ms at 50k rows; write cost unmeasurable (p50 2.86 vs 2.87 ms) |
| A19 | P3 | Reviewed 2026-12-16 — not necessary under current architecture | A20 | 5 unique+plain duplicates on low-write tables; no write-cost evidence; see deferral review |
| A20 | P1 | Verified (disposable) — live application awaits owner | — | Baseline migration + archived history; 18/18 disposable checks (empty deploy, db-push upgrade, old-history upgrade, data preserved) |
| A21 | P2 | Reviewed 2026-12-16 — remain deferred | — | Rare HOST-only action; no volume evidence; see deferral review |
| A22 | P2 | Implemented, awaiting validation | — | Unread-count bursts → 1 request + 1 trailing refresh (unit-tested) |
| A23 | P2 | Measured — no change needed | — | Fan-out 2.6 µs/event at 50 sockets, 12.7 µs at 500, 62 µs at 2,000 |
| A24 | P2 | Already implemented | — | P1-FE (commit `955c390`) |
| A25 | P3 | Reviewed 2026-12-16 — remain deferred | — | display=swap + preconnect already; needs real-device measurement; see deferral review |
| A26 | P3 | Reviewed 2026-12-16 — not necessary under current architecture | — | Largest route chunk 21 KB gzip; heavy libraries already lazy and not preloaded; see deferral review |
| A27 | P2 | Reviewed 2026-12-16 — remain deferred (configuration decision, no code change) | — | KEEP_ALIVE_INTERVAL already configurable; awaits hosting plan; see deferral review |
| A28 | P1 | Implemented, awaiting validation (share links verified on disposable PG; OTP durability designed, deferred until replicas) | — | Atomic durable single-use share links inside the business transaction; 7/7 race/restart/rollback/expiry/cleanup tests |
| A29 | P1 | Local measurement complete; staging/production measurement pending deploy | — | Browser lab, DB scale (100–50k), query plans, load (1–32 clients × 2 pool sizes), contention; artifacts in docs/performance-audit/ |
| A30 | P3 | Reviewed 2026-12-16 — remain deferred | — | No telemetry showing repeated reference reads; see deferral review |
| A31 | P3 | Implemented, awaiting validation | — | Unused brand-deletion lookup removed; order validation reads overlapped (precedence tests) |

Details per recommendation follow; each section is updated when work happens.

## Details

### A02 — Login and visible image assets (P1)
- **Evidence (revalidated):** `frontend/public/deep.png` 643,585 bytes, 11,459×4,741 px RGBA, sRGB profile; rendered at `h-10` (40 CSS px) on Login and `h-8 sm:h-9` (32–36 px) in the Navbar on **every authenticated page** (the handoff only mentioned Login).
- **Implementation:** new `frontend/public/deep-logo.png`, 290×120 px (3× the largest 40 px display height), Lanczos resample with Pillow (already installed), alpha kept, no crop (opaque area already spans the canvas), PNG optimize. `Login.jsx` and `Navbar.jsx` point to it and carry `width={290} height={120}` so the aspect ratio is reserved before load (CSS classes still set the displayed size). Original `deep.png` kept in the repository (not referenced by code any more; retained in case it is used outside the app). WebP lossless would be 7,688 bytes but needs `<picture>` fallback markup; not worth the extra markup for ~6 KB.
- **Other images:** `whatsapp.png` 76 KB and `call.png` 66 KB are rendered at 14–20 px in sales lists. Candidates for the same treatment (see A02 follow-up below).
- **Functional checks:** Chromium render at DPR 1/2/3, 40 px and 32 px heights: identical layout boxes (96.68 vs 96.66 px wide); visual comparison shows the same logo, colours and transparency; 7.6–9.3% of pixels differ by >32/255, all anti-aliased edges (browser downscale of an 11k-px source vs pre-scaled image); new image is slightly crisper.
- **Measured:** file 643,585 → 13,913 bytes (−97.8%) on every first load of Login and of any authenticated page (Netlify serves public files with revalidation, so repeat visits already got 304s).
- **Rollback:** point the two `src` attributes back to `/deep.png`; delete `deep-logo.png`.

### A24 — Login status requests (P2)
- **Status:** Already implemented by P1-FE (commit `955c390`): `Login.jsx` calls `/auth/rate-limit-status` on mount and when a lockout countdown ends; the per-keystroke debounce and its timer were removed. Server-side progressive limiting in `POST /auth/login` is unchanged; bcrypt cost unchanged.
- **Prior measurement (mocked browser, 2026-12-12):** 1 status request on page load, 1 after four typing pauses (before: one extra per pause). Unmount: no pending timer exists any more (the remaining interval is cleared in its effect cleanup).

### A06 — Targeted post-action updates (P1)
- **Evidence (revalidated):**
  - `CustomerDirectory.jsx` refetched `/customers/directory` every time the edit modal closed, including on cancel.
  - After a repeat call, `AddCallForm.jsx` waited 500 ms and then reloaded every call.
- **Implementation:**
  - *Directory:* `EditCustomerModal` gains an optional `onSaved(updated)` callback. The directory patches only the edited row from the authoritative `PUT /customers/:id` response; `utils/customerDirectory.js` keeps the directory's response shape. Cancelling requests nothing.
  - *Repeat call:* the `PUT /calls/:id/increment` response is applied with `utils/callUpdates.js#applyCallIncrement`, under three rules:
    - Only `callCount` and `lastCalledAt` change, so a newer status change delivered by socket is not undone.
    - Only a call already in the user's list is updated; nothing is inserted, so engineers never see calls outside their scope.
    - The update applies only if its `callCount` is not older (the count only grows), so the duplicate `call_updated` event is a no-op.
  - Other users' views still update through the existing socket event.
- **Tests:** 6 unit tests (response shape, counters, reversed order, duplicate event, no insertion).
- **Measured (lab, n=3):** directory refetches after an edit cancel went from 1,1,1 to 0,0,0.
- **Rollback:** revert `EditCustomerModal.jsx`, `CustomerDirectory.jsx` and `AddCallForm.jsx`; delete the two utils.

### A07 — Latest-request-wins (P1)
- **Evidence (revalidated):** none of these had cancellation: the `AddCallForm` phone lookup, `useCitiesAndAreas`, `PublicSalesForm` area loading and `orderStore.fetchOrders`. The `CarryInService` phone lookup had the same race; the handoff didn't list it.
- **Implementation:** a new helper, `utils/latestRequest.js`: `begin()` aborts the previous request, `isLatest()` checks the result is still wanted, `cancel()` drops any pending result, and `isAbortError` identifies aborted requests. Applied to:
  - *Call and carry-in phone lookups:* the abort signal is passed through the store methods. A pending lookup is cancelled when the input drops below 10 digits and on unmount.
  - *City/area hook:* cleaned up on unmount. Only the latest request clears the loading flag.
  - *Public-form areas:* cancelled wherever the area list is cleared.
  - *`fetchOrders`:* cancelled on session reset. Aborted requests no longer show an error toast.
  
  apiClient's existing session-epoch check still rejects responses from a previous account. The existing firm/product cancellation is untouched.
- **Tests:** 5 unit tests, including responses resolved in reverse order.
- **Rollback:** revert the 7 files; delete the helper.

### A14 — Startup critical path (P2)
- **Evidence:** `server.ts` awaited `$connect`, `user.count` and notification deletion before `listen`.
- **Implementation:**
  - `$connect` (the readiness check) and keep-alive setup still run before `listen`.
  - The user count and notification retention now run after it, in the exported `runStartupMaintenance`. Each step is wrapped in try/catch and logged, so neither can become an unhandled rejection, which would exit the process.
  - The hourly retention job is unchanged, and no jobs are duplicated.
- **Tests:** maintenance never rejects and always runs both steps. The existing compiled-startup failure test is unchanged.
- **Not yet measured:** startup time needs the disposable PostgreSQL harness.
- **Rollback:** revert `server.ts`.

### A15 — Deployment investigation (P1, in progress)
- **Staging (verified 2026-12-13, read-only):**
  - Frontend `crmcheck.netlify.app`: Netlify, Brotli-compressed.
  - Backend `crmback-8jrt.onrender.com`: Render, behind Cloudflare.
  - Server-side `SELECT 1` takes 2–3 ms over 5 warm probes, so backend and database are co-located.
  - Workstation-to-backend round trip: 0.19–0.60 s.
  - First probe after idle: 17.6 s (Render free-tier wake-up).
- **Not verified:** production backend and database regions and plans, pooled versus direct `DATABASE_URL`, and `connection_limit` and pool waits. These need the owner's Render and Neon consoles; the URL was never read.
- The handoff's 296 ms was workstation-to-database time, not deployed latency.

### A16 — Predictable read failure recovery (P2)
- **Implementation:** `config/database.ts#withRetry` now delegates to the typed `retryDatabaseRead`: only P1001/P1002/P1017 retry, at most 3 attempts, pausing 250 ms and then 500 ms.
  - All five callers are reads or connection setup: login lookup, health, keep-alive, and startup connect and count.
  - Before, matching "timeout" or "connection" in the message also retried pool exhaustion (P2024), after sleeps of 2 s and 4 s.
  - Neon's `connect_timeout=20` still covers wake-up within a single attempt.
- **Tests:** transient errors retry within the bound. P2024, message-only matches, P2002 and 42P01 fail immediately.
- **Rollback:** revert `config/database.ts`.

### A17 — Compression and caching (P1, in progress)
- **Measured (staging, read-only):**
  - HTML and JS: `Content-Encoding: br` with `Vary: Accept-Encoding`.
  - API `/health`: `Content-Encoding: br` via Cloudflare, with `Cache-Control: private, no-store` kept.
- **Decision:** application compression middleware isn't needed, so it is not implemented.
- **Caching:** hashed assets on staging are still `max-age=0`, and a missing asset returns `index.html` with HTTP 200. That confirms the exact-path `_headers` generator (P1-FE) is the right design.
- **Validation after the next staging deploy:** `curl -I` on a hashed asset (expect immutable), and on `/` and `/assets/missing.js` (expect revalidate).

### A22 — Notification count coalescing (P2)
- **Implementation:** a new helper, `createCoalescedTask` in `utils/sharedRequests.js`. Each burst of triggers (events, focus, visibility changes, reconnect, the 5-minute fallback) runs one unread-count request plus at most one trailing refresh.
  - It is cancelled on unmount and on account change.
  - The existing request-ID guard still rejects responses for a previous account.
  - List updates are unchanged.
- **Tests:** a burst of 20 triggers makes 2 requests and shows the final server value. Cancelling drops the trailing run. A failure doesn't block later triggers.
- **Rollback:** revert `NotificationBell.jsx`; the helper is additive.

### A29 — Measurements (P1, in progress)
- **Done:** a browser lab, `frontend/tests/perf-lab.mjs`:
  - It builds its own bundle with `VITE_API_URL=http://api.fixture.invalid` and refuses to run if the bundle targets anything else.
  - All API calls are mocked. Any other external request is aborted and counted, and a non-zero count fails the run.
  - It records ready time, LCP, CLS, DOM size, heap, long tasks, resource bytes, API request counts and mocked payload bytes.
  - It never overwrites earlier result files.
  - It uses the installed Chrome through the global `playwright-core`, so nothing is installed.
  - The baseline was built from `955c390` in a temporary worktree, since removed.
- **Python harness:** the targeting bug in `performance.browser.py` is confirmed: it recognises only `:4000` and the old Render host. It can't reach production, because unknown hosts are aborted, but its dashboard scenario times out. The Node lab supersedes it, since Python Playwright is not installed.
- **Artifacts:** `docs/performance-audit/lab-before-955c390-2026-12-12T20-26-28-778Z.json`, `lab-after-stage1-2026-12-12T20-28-24-529Z.json`.
- **Pending (needs disposable PostgreSQL):** a backend scale benchmark at 100, 1,000, 5,000 and 50,000 rows recording query counts, payloads and p50–p99, built by extending `scripts/benchmarkMvc.mjs`. Opt-in runtime instrumentation (sampled route timings and query counts) waits until that benchmark shows what is worth sampling.

### A31 — Small backend query cleanup (P3)
- **Implementation:** `DELETE /brands/:id` no longer runs the unused `assignedUsers` read. In `POST /orders`, the brand and entry reads now overlap, with unchanged error precedence.
- **Characterization guard:** `tests/mvcMigration.test.ts` now accepts a handler that differs from the frozen original only if `backend/tests/approved-handler-changes.json` lists it with its exact fingerprint and a reason.
  - Unreviewed changes still fail, as do handlers changed again after review and stale entries.
  - Current entries: API-099 and API-108. The snapshot files are unchanged.
- **Tests:** an invalid brand beats a missing or failing entry, with no unhandled rejection. A valid brand with a missing entry gives 404, and a failing entry gives 500. A brand failure propagates. Both reads start together.
- **Rollback:** revert both controllers and remove their ledger entries.

## Lab measurements (local mocked browser, Chrome, desktop 1365×900, n=3 per scenario, medians)

| Scenario | Before (`955c390`) | After (stage 1) | Change |
|---|---|---|---|
| Login transfer (normal) | 818,019 B | 188,572 B | −77% |
| Login LCP (normal) | 456 ms (1,080/456/364) | 348 ms (556/328/348) | noisy; first run cold in both |
| Login ready (slow: 1.6 Mbps, 150 ms, 4× CPU) | 2,785 ms | 2,795 ms | unchanged (it measures the button, not the logo); the logo now finishes loading within the window |
| Dashboard transfer (100 calls) | 843,302 B | 214,000 B | −75% |
| Dashboard LCP (100 calls) | 1,404 ms | 768 ms | −45% |
| Dashboard CLS | 0.0017 | 0 | from the width/height attributes |
| Directory refetches after edit cancel | 1 | 0 | −100% |
| Dashboard DOM at 1,000 / 5,000 calls | 35,188 / 175,188 | same | A01/A03 not started |

## Checks (2026-12-13, after stage 1 and A14/A16/A22/A31)
- Frontend tests: 40/40 (27 at start).
- Backend: typecheck passes; tests 41 pass, 0 fail, 2 skipped (37 at start).
- Frontend lint: every changed file has the same number of problems as at HEAD or fewer, and the full lint total is 67 (68 at start). An earlier comparison using `-f unix` failed silently because that formatter was removed from ESLint; all counts here were redone with `-f json`.
- Frontend production build: passes.

## Harness changes (2026-12-13)
- `backend/scripts/runIsolatedMvcTests.mjs`: per-run SCRAM password (random, redacted from evidence) instead of `trust`; optional `MVC_PG_AUTH=trust` (diagnostic) and `MVC_PG_PORT`; compiles into ignored `backend/build/isolated-<run>` (tracked `backend/dist` never rewritten) and removes it; evidence written to a new `docs/performance-audit/isolated-db-results-<ts>.txt` unless `--update-mvc-evidence`; `--scale <sizes>` runs `benchmarkScale.mjs`; `MVC_EXTRA_DB_TESTS` runs extra DB suites on the same cluster. Loopback-only bind and owned-directory deletion unchanged.
- `backend/tests/isolatedDatabase.test.ts`: **root cause of 8 failures on this machine:** on Node 24.2 `t.test()` returns `undefined` (the runner awaits subtests), so `await t.test()` did not wait and the `finally { prisma.$disconnect() }` disconnected while subtests ran ("Response from the Engine was empty" / "Engine is not yet connected"). Fixed with `t.after(() => prisma.$disconnect())` (works on Node 22 and 24). Compiled-entry paths now honour `MVC_DIST_DIR`. Result: **10/10 + report SQL 1/1** (`docs/performance-audit/isolated-db-results-*.txt`).
- `backend/scripts/benchmarkMvc.mjs`: accepts `distDirectory` (default unchanged).
- Guard note: the callflow guard blocks shell commands mentioning the `psql` client; verification scripts therefore run SQL through Prisma on the disposable URL only.

### A20 — Safe migration baseline (P1) — verified on disposable databases
- **Evidence (revalidated):** `checkMigrationHistory.mjs` failed (references before creates, loose `add_whatsapp_number.sql`, most models never created). Disposable S0 confirms `migrate deploy` of the old history fails on an empty DB with P3018. **Correction to the handoff:** `OtpToken` is a Prisma model in this repository (not catalog-only).
- **Implementation:** the 10 pre-baseline migration folders and `add_whatsapp_number.sql` moved **unchanged** to `backend/prisma/migrations-archive/pre-baseline/`; new `backend/prisma/migrations/20261213000000_baseline/migration.sql` generated with `prisma migrate diff --from-empty --to-schema-datamodel` (Prisma 6.19.3, no database access). `migration_lock.toml` unchanged. `checkMigrationHistory.mjs` now passes. Verification script: `backend/scripts/verifyMigrationBaseline.mjs` (owned loopback cluster, SCRAM, removed afterwards).
- **Disposable results (18/18, `docs/performance-audit/migration-baseline-2026-12-12T21-23-43-803Z.txt`):** S0 old history fails (P3018); S1 empty DB: deploy succeeds, `migrate diff --exit-code` 0 vs schema.prisma, status up to date, 21 tables / 37 unique indexes / 12 FKs, uniqueness enforced; S2 `db push` DB without history and S3 DB with the 10 old migrations recorded: read-only drift gate shows only the extra non-Prisma table, `migrate resolve --applied 20261213000000_baseline` succeeds, `migrate deploy` applies nothing, status "up to date", business data hash unchanged, OtpToken row and non-Prisma table preserved, history preserved (1 resp. 11 rows).
- **Rollout runbook (shared databases — owner-run, separately approved):**
  1. Back up / Neon branch first.
  2. Read-only gate: `npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma` → must show no changes to Prisma models (extra non-Prisma tables appear as "Removed tables" and must be reviewed, never applied).
  3. `npx prisma migrate resolve --applied 20261213000000_baseline` (inserts one `_prisma_migrations` row; runs no DDL).
  4. `npx prisma migrate status` → up to date. From then on use `migrate deploy` for schema changes, never `db push --accept-data-loss` (it would drop non-Prisma tables).
- **Rollback:** repository — move the archived folders back into `prisma/migrations/` and delete the baseline folder; database — delete the single `_prisma_migrations` row named `20261213000000_baseline` (no DDL was run).
- **Git:** `.gitignore` ignores `*.sql`; the baseline and archived migrations are untracked until force-added (`git add -f`). Git currently shows the old paths as deleted.

### A29 — database-side scale baseline (before A01)
- `backend/scripts/benchmarkScale.mjs` (via `runIsolatedMvcTests.mjs --scale 100,1000,5000`): synthetic data per business table (calls, carry-in, customers, sales entries, 3× logs, orders, 2× holds), real compiled app in a child process with a query-counting Prisma client, per-run random JWT secret; 20 samples + 3 warm-ups per endpoint and role, loopback HTTP. Artifact: `docs/performance-audit/scale-before-a01-2026-12-12T21-04-31-710Z.json`.

| Endpoint (role) | 100 rows | 1,000 rows | 5,000 rows | SQL/request |
|---|---|---|---|---|
| `/calls` (HOST) | 57 KB · p50 11.8 ms | 574 KB · 61.9 ms | 2.89 MB · 280 ms (p95 350) | 2 |
| `/calls` (ENGINEER) | 14 KB · 6.6 ms | 144 KB · 18.6 ms | 724 KB · 70 ms | 2 |
| `/carry-in-services` | 54 KB · 9.4 ms | 546 KB · 52.5 ms | 2.75 MB · 235 ms | 2 |
| `/sales-entries` | 70 KB · 9.2 ms | 707 KB · 47.6 ms | 3.54 MB · 225 ms | 2 |
| `/sales-logs` (3× rows) | 33 KB · 8.8 ms | 333 KB · 46.1 ms | 1.69 MB · 207 ms | 2 |
| `/orders` (HOST, 2 holds/order) | 80 KB · 17.7 ms | 809 KB · 108 ms | **4.08 MB · 529 ms** (p95 575) | 4 |
| `/orders` (SALES_EXECUTIVE) | 40 KB · 11.2 ms | 405 KB · 54.1 ms | 2.04 MB · 274 ms | 4 |
| `/customers/directory` (n/2 customers) | 11 KB · 6.6 ms | 113 KB · 15.5 ms | 568 KB · 61.6 ms | 2 |
| `/notifications` (capped 50) | 7 KB · 5.6 ms | 7 KB · 5.6 ms | 7 KB · 6.1 ms | 2 |

  Loopback only (no network, no TLS, no cold start); latency and bytes grow linearly with rows; SQL count is constant (no N+1), so the growth cost is rows serialized/transferred and rendered.

### A01 + A09 — Orders module (done 2026-12-13)
- **Files:** `backend/src/services/orderList.ts` (new), `backend/src/controllers/orders.controller.ts` (opt-in `limit` branch, ledger API-107), `backend/tests/orderList.test.ts`, `backend/tests/orderList.database.test.ts`, `frontend/src/store/orderStore.js`, `frontend/src/pages/OrdersPage.jsx`, `frontend/src/utils/orderFilters.js` (page filter moved verbatim, used for export), `frontend/src/hooks/useSocket.js` (`handleOrderRemoved`), `frontend/tests/perf-lab.mjs` (orders scenario).
- **API (additive):** `GET /orders?limit=1..100&offset&status&createdBy&q&sort=date|firm|remark|calledBy|status|createdBy&dir&startDate&endDate` → `{items,total,scopeTotal,offset,limit,stats,creators}`. Without `limit` the response is unchanged. Scope = `orderScope` + personal-role creator rule; search = exact page rule (DB superset prefilter + `orderMatchesSearch`); stats over the filtered set (as the page did); creators over scope+date; `scopeTotal` = export-all count; sort with id tiebreak.
- **Frontend:** 50-row pages + "Load more" (`Showing X of Y`); search debounced 300 ms; stats/creators from the server; refresh keeps rows visible (spinner only when empty); live events patch rows and refresh the loaded window once per burst; Excel export fetches the full legacy list for the date range and applies the unchanged page filter.
- **A09 (orders):** holds are returned only for orders on the loaded page (bounded by page size). An on-demand hold endpoint was not added (would change the pinned 114-route contract; not needed while holds stay small) — revisit if hold counts grow.
- **Tests:** oracle `orderList.database.test.ts` 39/39 on disposable PG (4 roles × 9 filter sets: identical rows/order, no gaps/duplicates, stats, creators, scopeTotal; 6 sort keys × 2 directions; 403/400). Unit 3/3. Browser: "Load more" → 2 requests, 100 distinct rows. Lint: OrdersPage 4→3, orderStore 3→1 problems; build passes.
- **Measured — server (loopback, disposable PG, 20 samples):** 5,000 orders, HOST: legacy `/orders` 4,084,696 B p50 354 ms → `?limit=50` 41,126 B p50 13.6 ms (p95 26.5); search `q` p50 ~35 ms; SQL/request 4 → 8 (count, groupBy, creators, scopeTotal). Artifact `scale-after-a01-orders-2026-12-13T06-08-45-692Z.json`.
- **Measured — browser (local mocked lab, Chrome desktop, n=3, medians):** 5,000 orders: ready 14,547 → 867 ms; DOM 109,156 → 1,249; longest task 6,428 → 120 ms; API body 3.02 MB → 30 KB. 1,000 orders: ready 2,516 → 884 ms. Artifacts `lab-orders-before-*.json`, `lab-orders-after-a01-*.json`.
- **Risks:** DB collation can order letter case differently from `localeCompare` for text sorts (tests use lowercase); refresh after a live event reloads at most 100 rows (rows loaded beyond 100 are dropped until "Load more").
- **Rollback:** frontend — revert `OrdersPage.jsx`, `orderStore.js`, `useSocket.js` (legacy API still served); backend — remove the `limit` branch and its ledger entry.

### A01 — Carry-in module (done 2026-12-13)
- **Files:** `backend/src/services/serviceList.ts` (new), `backend/src/controllers/carryIn.controller.ts` (opt-in `limit` branch + 400 on invalid input; ledger API-065), `backend/tests/serviceList.database.test.ts`, `frontend/src/store/carryInServiceStore.js`, `frontend/src/pages/CarryInService.jsx`, `frontend/src/utils/serviceFilters.js` (page rule verbatim + date-range instants), `frontend/tests/perf-lab.mjs` (carryin scenario).
- **API (additive):** `GET /carry-in-services?limit=1..100&offset&q&status&category&userType=CREATED_BY|COMPLETED_BY|DELIVERED_BY&user&dateField=createdAt|completedAt|deliveredAt&from&to&sort=customer|phone|category|description|status|users&dir` → `{items,total,offset,limit,counts,users,deliveredIds}`. Counters cover all services (as before); `users` excludes "Share Link"; `deliveredIds` = every COMPLETED_AND_COLLECTED id in the filtered set → "Select all" meaning and the bulk-delete request are unchanged. Date instants are computed by the browser exactly as before (`from` = start as parsed, `to` = end 23:59:59.999 local). Without `limit` the response is unchanged (exports).
- **Frontend:** 50-row pages + "Load more"; search debounced; refresh keeps rows; live events patch and refresh once per burst; export fetches the full list and applies the unchanged page rule. The per-visit fetch (P1-FE `loaded` flag) is replaced by fetching page 1 on each visit/filter change.
- **Tests:** oracle 12/12 (9 filter sets incl. search/status/category/user/date: identical rows, no gaps/duplicates, counters, users, select-all ids; default order = legacy; 6 sort keys × 2 dirs; invalid input). The oracle caught a real defect (invalid `not: null` on required `createdBy`), fixed before frontend work. Browser: "Select All Delivered (1666)" at 5,000 — identical to the old build. Lint: page 2→2, store 3→2 problems.
- **Measured — server (5,000 rows, HOST):** legacy 2,746,678 B p50 146 ms → `?limit=50` 35,642 B p50 13.5 ms; search p50 14.9 ms; SQL/request 2 → 8. Artifact `scale-after-a01-carryin-2026-12-13T06-20-44-903Z.json`.
- **Measured — browser (mocked lab, n=3):** 5,000: ready 4,329 → 1,035 ms; DOM 150,191 → 1,694; longest task 2,042 → 62 ms; API body 1.79 MB → 26 KB. 1,000: ready 1,284 → 1,019 ms.
- **Rollback:** revert the page/store (legacy API still served); backend: remove the `limit` branch and ledger entry API-065.

### A01 — Calls + DC modules (done 2026-12-13)
- **Files:** `backend/src/services/callList.ts` (new: `listCalls`, `listDcCalls`), `backend/src/controllers/calls.controller.ts` (opt-in `limit` branches + 400; ledger API-019, API-025), `backend/tests/callList.database.test.ts`; `frontend/src/utils/callFilters.js` (Dashboard rule verbatim + `todayInstants`), `frontend/src/store/callStore.js`, `frontend/src/pages/Dashboard.jsx`, `frontend/src/components/CallTable.jsx` (optional controlled sort), `frontend/src/pages/Profile.jsx`, `frontend/src/pages/UserManagement.jsx`, `frontend/src/store/dcStore.js`, `frontend/src/pages/DCPage.jsx`, `frontend/src/hooks/useSocket.js`, `frontend/tests/perf-lab.mjs`.
- **API (additive):** `GET /calls?limit&offset&tab&q&status&category&userType&user&dateField&from&to&sort&dir&todayFrom&todayTo` → `{items,total,scopeTotal,counters{total,today,pending,completed},users,completedIds,mine}`; `GET /calls/dc?limit&offset&tab&q` → `{items,total,counts}`. Without `limit` both legacy responses are unchanged (incl. `/calls/dc?status=`).
- **Semantics kept:** engineer scope (created or assigned); tab rules incl. engineer-specific PENDING/COMPLETED and "assigned = non-empty assignee"; counter cards (engineers: only calls assigned to them; "today" = browser-local day sent as instants); user dropdown excludes "Share Link"; select-all = every COMPLETED call in the filtered set (`completedIds`; bulk-delete request unchanged); default order `id` ascending (legacy had no ORDER BY; storage order follows insertion); DC order completedAt desc nulls first + id. **Cross-module:** Profile counters now come from the server (`mine`) instead of whatever list Dashboard had loaded (fixes a latent bug when Profile is opened first); UserManagement user export fetches the complete call list at export time; sockets never insert rows locally (server decides tab/filter/page) and refresh once per burst; `applyCallIncrement` still patches loaded rows.
- **Tests:** oracle 46/46 (HOST/ADMIN/ENGINEER × 14 tab/filter sets: identical rows in id order, totals, counters, users, completedIds, scopeTotal, Profile counts; 9 sort keys × 2 dirs; DC: 5 filter sets, counters, legacy order; invalid input → 400). Lint: Dashboard 2→2, callStore 1→1, CallTable 5→5, DCPage 1→1, dcStore 1→0. Frontend tests 40/40, build OK.
- **Measured — browser (mocked lab, n=3):** Dashboard 5,000 calls: ready 12,046 → 1,316 ms; DOM 175,188 → 1,941; longest task 7,256 → 115 ms; API body 1.47 MB → 15 KB. 1,000: 2,843 → 1,354 ms.
- **Measured — server (5,000 rows, disposable PG, 20 samples):** HOST `/calls` 2,886,683 B p50 187 ms → `?limit=50` 34,701 B p50 24.2 ms; ENGINEER 723,922 B 94 ms → 28,951 B 14.6 ms; tab+search 22.9 ms; `/calls/dc` 289,418 B 43.8 ms → 29,104 B 10.1 ms. Artifact `scale-after-a01-calls-2026-12-13T06-43-39-522Z.json`.
- **Risk:** a paged `/calls` request runs 15 small statements in parallel (page, total, completedIds, 4 cards, 3 user lists, 4 profile counts, scopeTotal). Fast on loopback; on Neon each holds a pool connection briefly. Watch pool waits (A15/A29); if needed, fold the counters into one `groupBy`/conditional-count query.
- **Rollback:** revert the frontend files (legacy APIs still served); backend: remove the two `limit` branches and ledger entries API-019/API-025.

### A01 + A04 + A09 — Sales module (done 2026-12-13)
- **Files:** `backend/src/services/salesList.ts` (new: `listSalesEntries`, `entryWithLogPage`), `backend/src/controllers/sales.controller.ts` (opt-in branches; ledger API-089, API-091), `backend/tests/salesList.database.test.ts`; `frontend/src/utils/salesFilters.js` (page rule verbatim, uses `buildSalesActivityIndex`), `frontend/src/store/salesStore.js`, `frontend/src/pages/SalesDashboard.jsx`, `frontend/src/components/SalesEntryDetailsModal.jsx`.
- **API (additive):**
  - `GET /sales-entries?limit&offset&field&q&city&area&entryFilter&exec&from&to&withOptions=1` returns `{items (legacy row shape + activity{visitCount,callCount}),total,scopeTotal,stats,cities,areas,creators,options?}`.
  - `GET /sales-entries/:id?logLimit&logCursor` returns the entry with a log page and `nextLogCursor`.

  Without these parameters, both legacy responses are unchanged.
- **Semantics kept:**
  - Field search modes: contains for name fields, starts-with otherwise; `anyName`/`anyNumber`.
  - Browser-local day bounds, sent as instants.
  - `CREATED_BY`/`ALL` filter the entry by creator and created date.
  - `VISITED_BY`/`CALLED_BY` use the logs' date and salesperson, exactly as `buildSalesActivityIndex`. Counts ignore the salesperson for `CREATED_BY`.
  - Stat cards: totals come from all-time entry counts; the filtered figures from the activity counts.
  - Lists: autocomplete over all entries (requested only when the search field changes); cities (including empty), areas per city, creators.
  - Export fetches the complete entries and logs (without touching the loaded page) and applies the unchanged rule.
  - Live events refresh the loaded window once per burst.
- **A02 follow-up:** `whatsapp.png` 76,147 → 3,004 B, `call.png` 66,287 → 5,331, `log-visit.png` 11,941 → 2,170, `call-log.png` 21,109 → 2,648. Resized to 64 px (3× the 14–20 px displays), alpha kept, same filenames. Rollback: `git checkout -- frontend/public/{whatsapp,call,log-visit,call-log}.png`.
- **Tests:** oracle 16/16.
  - 13 filter sets compared with the frontend's real `buildSalesActivityIndex`: identical rows/order, stat cards, per-row totals, dates and filtered activity, cities, areas, creators, options (only when requested), scopeTotal.
  - Log history: cursor pages cover the full history, newest first, with no duplicates; 404; invalid input.
  - The oracle caught a `not: null` on required columns, fixed before frontend work.
  - Lint: SalesDashboard 0 → 0, salesStore 2 → 1, modal 1 → 1.
- **Measured, server (5,000 entries, 15,000 logs, loopback):** the page used to need `/sales-entries` (3,541,950 B, p50 140 ms) plus `/sales-logs` (1,688,074 B, 133 ms). Now one request: 96,909 B / 43.5 ms with options, 38,007 B / 30.5 ms without; the salesperson-filtered view takes 41.9 ms; 13–14 statements per request. Log history: per-entry history in the fixture is small (3 logs), so the bound is verified but its benefit is not yet measured.
- **Measured, browser (mocked lab, n=3):** 5,000 entries: ready 6,308 → 1,083 ms (697 ms after the options change); DOM 140,175 → 1,578; longest task 1,927 → <50 ms; API body 4.05 MB → 133 KB on first load. Page transfer 398 → 236 KB after the icons.
- **Rollback:** revert the frontend files; backend: remove the two opt-in branches and ledger entries API-089 and API-091.

### A01 — Customer directory (done 2026-12-13)
- **Files:** `backend/src/services/customerList.ts` (new), `backend/src/controllers/customers.controller.ts` (opt-in branch + 400; ledger API-034), `backend/tests/customerList.database.test.ts`, `frontend/src/pages/CustomerDirectory.jsx`, `frontend/src/utils/customerDirectory.js` (adds `directoryStatus`, `customerMatchesPage`).
- **API (additive):** `GET /customers/directory?limit&offset&activeSince&q&status&dateField&from&to&sort&dir` returns `{items,total,summary}`.
  - `activeSince` = browser "now" minus the activity window.
  - The status sort is reproduced as two segments in the legacy order (`lastActivityDate` desc, nulls first), matching the browser's stable sort.
  - The cards sum over all customers, as before.
  - Export: "filtered" fetches the full legacy directory and applies the unchanged rule; "all" still uses `GET /customers`.
- **Tests:** oracle 27/27 (search, status, date ranges, all 8 sort keys × 2 directions, the status sort with search, cards, invalid input). Lint 1 → 1.
- **Measured:**
  - Server, 2,500 customers: 567,784 B at 40 ms → 11,516 B at 7.1 ms (status sort 8.6 ms).
  - Browser lab, 5,000 customers: ready 3,232 → 599 ms; DOM 145,177 → 1,631; longest task 1,445 → 61 ms; API body 2.3 MB → 12 KB.
- **Rollback:** revert the page and util; backend: remove the branch and ledger entry API-034.

### Batch 1 acceptance (2026-12-13)
- **Oracles on disposable PostgreSQL:** orders 39/39, carry-in 12/12, calls+DC 46/46, sales 16/16, customers 27/27.
- **Other checks:** existing DB suites 10/10 + 1/1; backend typecheck (runtime + tests) clean; unit 44 pass / 2 skipped; frontend 40/40; build OK.
- **Lint:** no changed file has more problems than at HEAD.
- **Artifacts:** `docs/performance-audit/scale-after-batch1-2026-12-13T10-13-41-345Z.json` and the `lab-*-before|after-*` files.
- **Not yet done:** staging validation (needs an approved deploy) and real-device checks.
- **Open A29 item:** concurrent-load verification of the paged endpoints. Calls run 15 statements per request and sales 13–14; check pool waits on Neon.

### Batch 2 — A03, A05, A08 (done 2026-12-13)
- **A03 (profiled, conditional → no code change):**
  - Lab scenario `dashboard --interact`: load 150 rows, then type 7 characters into the search box. Event Timing and long tasks are recorded; this approximates input responsiveness, not real-device INP.
  - After: 0 long tasks, max event 56/64/64 ms. Old build (all 5,000 rows rendered): 12–19 long tasks (3.56–3.74 s total), max event 608–736 ms.
  - Page loads after A01: longest task ≤ 120 ms on every list page.
  - Conclusion: the measured redraw problem was the unbounded list. Narrowing subscriptions or memoizing now would be blanket memoization without evidence, so it was not done. Re-profile if pages grow (e.g. many "Load more" clicks) or real-device INP is poor.
  - Artifacts: `lab-a03-profile-*.json`, `lab-a03-profile-before-*.json`.
- **A05:**
  - Measured: every list page load makes exactly one request per endpoint; route revisits refetch page 1 by design (fresh data; latest-request guards abort superseded reads).
  - Gap found: the Batch 1 live-event refresh also ran for lists not on screen (e.g. order events while on the Dashboard).
  - Fix: `createViewerGate` in `utils/sharedRequests.js`. Each paged store (orders, carry-in, calls, DC, sales) refreshes on live events only while its page is mounted (`attachView()` in each page). Unmounted lists simply load fresh data on the next mount.
  - Session isolation is unchanged: stores reset on session change and apiClient rejects old-epoch responses. Unit test added (41/41).
- **A08:** new `components/ListRefreshStatus.jsx`. Stores expose `failed`, set only on a non-abort failure of the latest request and cleared on success.
  - Orders, carry-in, Dashboard (calls), DC, sales and the customer directory keep their rows during a refresh and show "Updating results…".
  - A failure shows "Couldn't update the list. The rows below are from the previous request." with Retry.
  - Full-list spinners remain only for the first load. The sales page no longer replaces the list on each filter change, and the Dashboard shows "Loading calls..." instead of "No Calls Found" while the first page loads.
  - Lab check (`orders --refresh-check`): slow refresh → banner shown with the 50 previous rows, then cleared; failure → failure banner with rows kept; Retry → cleared; no page errors.
- **Checks:** frontend tests 41/41; no changed file has more lint problems than HEAD; build OK. Backend untouched in Batch 2, so Batch 1 oracles remain valid.
- **Rollback:**
  - A05: remove the `attachView` effects and the gate (refreshes then run for unmounted lists again).
  - A08: remove `ListRefreshStatus` usages and the `failed` fields.

### A28 — Atomic share consumption (done 2026-12-13) and OTP review
- **Evidence (revalidated):** every share submit checked a per-process `usedShareTokens` Set, created the record, then added the link. Concurrent submissions all passed the check, and a restart forgot every used link (replayable until the 24 h JWT expiry).
- **Implementation (no schema change):**
  - New `backend/src/services/shareConsumption.ts`. A consumed link is a `PublicAccessToken` row with token `share:` + SHA-256(link) and `used = true`, inserted inside the same Serializable transaction as the business record.
  - The unique token lets exactly one submission win. A rollback (e.g. duplicate GST) leaves the link unused. Consumption is durable across restarts and processes.
  - `services/interactions.ts` gains `createCallInTransaction` and `createServiceInTransaction`; the existing functions delegate to them unchanged.
  - `share.controller.ts`: 7 checks now read the durable record (same position, same response), and 5 creation paths consume inside the transaction. A conflict gives the existing 404 "Share link has already been used". The Set is no longer used by share routes.
  - `jobs/index.ts`: the hourly cleanup (`removablePublicAccessTokens`, now exported) keeps consumed share links until expiry and still removes used access cookies.
  - The public-access middleware accepts only `used = false` rows, so a consumption row can never grant access.
- **Ledger:** API-080–API-086 with `addedQueries: [publicAccessToken.count]`. `mvcMigration.test.ts` now lets a reviewed entry declare the exact database calls it adds; responses, events, mail and every other call must still match the frozen original.
- **Tests (`tests/shareConsumption.database.test.ts`, disposable PG): 7/7.**
  - 10 simultaneous call submissions → exactly 1 call, counter +1, 1 event.
  - Fresh controller (restart) and GET form both report the link as used.
  - Both service routes race to exactly 1 service.
  - Duplicate GST → 400 and the link is not consumed; then 2 racing valid submissions → 1 × 201 + 1 × 404.
  - Expired, invalid and wrong-type links are rejected and consume nothing.
  - Cleanup keeps the consumption row and removes used cookies; the middleware rejects a consumption key.
- **OTP review:**
  - `otpCache` is per process. OTPs are single-use (deleted), expire after 2 min, and failed attempts are rate-limited in the DB, so a single instance is correct. A restart loses pending OTPs (fail-safe: the user requests again).
  - Gaps: (1) it cannot work with more than one instance; (2) two simultaneous reset requests can both pass checks before deletion (same user and OTP; low impact).
  - Design ready (no new service): use the existing `OtpToken` model, store a hash of the OTP, and consume atomically with `updateMany({ where: { token, used: false, expiresAt > now } })` → `count === 1`.
  - Deferred: six security-sensitive auth handlers; implement with the P0.4 OTP-leak fix or before any replica.
- **Rollback:** revert `share.controller.ts`, `interactions.ts`, `jobs/index.ts` and the new service; remove the ledger entries for API-080–086. Consumption rows are harmless; they expire with their links.

### A13 — Customer counter consolidation (measured; not implemented)
- **Measured (`tests/a13Measurement.database.test.ts`, disposable PG, query events):**
  - Current `upsert → call create → counter update` = 6 statements (BEGIN, SET ISOLATION, INSERT…ON CONFLICT, INSERT Call, UPDATE Customer, COMMIT).
  - Consolidated (counters inside the upsert) = 5. Same results for new and existing customers.
- **Contention (8 simultaneous first calls for one new phone × 5 rounds):** current 18/40 succeeded, consolidated 15/40. Counters equal committed calls in every round for both.
- **Decision:** one saved round trip (a few ms in-region) does not justify changing a counter-integrity path that is not more robust. Not implemented. The measurement test stays as evidence (run via `MVC_EXTRA_DB_TESTS`).
- **Risk recorded (pre-existing):** simultaneous creations for the same new phone can exhaust the 3 Serializable retries and return 500. Revisit only if real traffic shows P2034 failures (A29 load test).

### A12 — Durable deletion emails (done 2026-12-13; flag off by default)
- **Evidence:** `POST /calls/bulk-delete` (API-039) and `POST /carry-in-services/bulk-delete` (API-073) awaited SMTP after the deletion commit. The send helpers swallowed failures (logged only), so a lost email was silent and the response always said success.
- **Schema (prepared, not applied to any shared DB):** new model `EmailOutbox` (kind, payload JSON, status PENDING/SENT/FAILED, attempts, nextAttemptAt, lockedUntil, lastError, createdAt, sentAt; index on status, nextAttemptAt). Migration `backend/prisma/migrations/20261213020000_email_outbox/migration.sql`, generated by `prisma migrate diff` from the pre-change schema. It is untracked because `*.sql` is git-ignored: force-add it when committing.
- **Code:**
  - `services/emailOutbox.ts` (enqueue, claim, send, retry).
  - `integrations/email.ts`: pure `deletionMail` / `serviceDeletionMail` builders; the immediate senders use them, so output is unchanged.
  - `calls.service.ts` / `carryIn.service.ts`: the array transaction accepts extra operations (workflow ledger entries).
  - Both controllers: with `EMAIL_OUTBOX=1`, recipients are read first, the outbox row joins the deletion transaction, there is no SMTP wait, and the response adds `notificationEmail: 'queued' | 'none'`. With the flag off (default), the code path, queries and immediate send are unchanged; the characterization suite proves this.
  - `jobs/index.ts`: worker every `OUTBOX_INTERVAL_MS` (30 s default), started only when the flag is on, never overlapping in-process; `processEmailOutbox` is exported. `app.ts` passes the transporter.
- **Guarantees:**
  - **Enqueue is atomic with the deletion:** a committed deletion always has its email row; a rolled-back one never does.
  - **Claim:** compare-and-set lease (`updateMany where PENDING, due and unleased`), so concurrent workers never send the same row.
  - **Retries:** ≤ 5 attempts with exponential backoff (30 s → 1 h cap), then FAILED with `lastError` kept and logged.
  - **Restart:** pending rows persist; a lease held by a crashed worker expires after 2 min and the row is reclaimed.
  - **Delivery is AT-LEAST-ONCE, not exactly-once.** A crash or timeout after the SMTP server accepted a message resends it with the same `Message-ID <outbox-<id>@callflow.local>`, which mail clients may collapse. The deletion is never repeated.
- **Tests (disposable PG, fake transports, no real recipients):**
  - `tests/emailOutbox.database.test.ts` 8/8: flag-on enqueue with no SMTP wait and correct recipients (actor excluded); rolled-back deletion leaves no row; single send, SENT, stable Message-ID, never resent; SMTP failures back off then FAILED at the bound; 2 concurrent workers × 12 rows → 12 sends, no duplicate; crashed-worker lease respected then recovered; accepted-then-error resends with the same Message-ID (at-least-once shown).
  - `scripts/verifyMigrationBaseline.mjs` 20/20, updated for post-baseline migrations: empty DB → baseline + outbox; existing DBs built from the baseline SQL → resolve baseline → deploy applies exactly `20261213020000_email_outbox`; data and history preserved; no drift.
- **Characterization guard extended:** reviewed entries may now declare `serviceCall` (new workflow arguments) and `workflow` fingerprints. Ledger: API-039, API-073, `deleteCompletedCalls`, `deleteDeliveredServices`.
- **Rollout (needs approval):** apply the migration via `migrate deploy` on staging first, then set `EMAIL_OUTBOX=1`. Monitor FAILED rows (no UI yet; a SQL count or an admin view later).
- **Rollback:** unset `EMAIL_OUTBOX`; the immediate send returns and the table is unused. Code: revert the listed files and ledger entries. The table can stay; a drop needs its own approved migration.

### Batch 3 acceptance (2026-12-13)
- A28 verified (7/7), A13 measured and not implemented, A12 verified (8/8 + 20/20).
- All DB suites on one disposable cluster: existing 10/10 and 1/1; orders 39, carry-in 12, calls+DC 46, sales 16, customers 27, share 7, outbox 8 — all pass.
- Backend typecheck clean; unit 44 pass / 2 skipped.
- Carried forward: atomic OTP consumption → P0 security work (P0.4); same-phone customer-creation contention (P2034) → A29 load test.

### Final batch (2026-12-16): A10, A11, A18, A23, A15, A17, A29 + deferrals

**A10 — Sales import (implemented).**
- **Files:** `frontend/src/utils/locationResolver.js` (new), `frontend/src/components/AddSalesEntryForm.jsx` (batch add), `frontend/tests/locationResolver.test.js`.
- **Behaviour kept:** same matching (trimmed, case-insensitive), auto-create with a capitalised name, a failed create leaves the field unresolved and the row continues, per-row failures logged, `addedCount` and toasts unchanged, progress shows completed of total. Server duplicate detection is unchanged, and rows with the same GST run in file order so the first wins as before. The single-row import path still uses `ensureCityAndArea`.
- **Requests:** before, each row cost GET /cities + GET /areas + POST (≈3 sequential requests). Now, 100 rows across 3 cities need 1 city read, 3 area reads, one create per missing location and the 100 POSTs, with ≤4 rows in flight.
- **Tests:** 3 unit tests (request counts, failed-create retry, concurrency bound + same-key order). Lint 1 → 1 (pre-existing).
- **Not measured end-to-end against a server:** request counts come from the unit fixture.
- **Rollback:** revert the form's batch loop.

**A11 — Spreadsheets (measured; no change).**
- `frontend/tests/spreadsheet-profile.mjs` runs the real utilities in Node (same V8 and library code; download stubbed), via the backend `tsx` loader.
- **Exports:** 5,000 calls 684 ms total / 10 ms longest block; 5,000 orders 524 / 10 ms; 5,000 sales entries + 15,000 logs 1,828 / 39 ms. ExcelJS yields while writing.
- **First use:** compiling the library blocks ~2.5 s once. In the browser it is already a lazily loaded chunk.
- **Import:** reading and parsing a 5,000-row workbook is 126 ms synchronous (1,000 rows: 45 ms).
- **Decision:** no meaningful blocking, so no worker or chunking. **Revisit** if users export more than 20,000 rows, real-device traces show a long task over 200 ms during export or import, or files exceed ~10 MB.
- **Artifact:** `docs/performance-audit/spreadsheet-profile-*.json`.

**A18 — Indexes (implemented).**
- **Method:** `backend/tests/queryPlans.database.test.ts` (opt-in `QUERY_PLAN_ROWS`) runs EXPLAIN ANALYZE on the SQL Prisma actually generates for every paged endpoint, customer history and notifications, at 50,000 rows per table.
- **Findings:**
  - Totals and grouping scans (calls 8–10 ms, orders 15 ms, carry-in 10 ms, sales 69 ms) are inherent to the all-records card totals; an index cannot remove them.
  - Sales "VISITED_BY one salesperson" (110 ms) is a fixture artifact (every synthetic log has the same author).
  - Customer history scanned every call and every service to return 2 rows. The directory sorted 25,000 customers to return 50.
- **Implemented:** `@@index([customerId])` on Call and CarryInService, and `@@index([lastActivityDate(sort: Desc), id(sort: Desc)])` on Customer. Migration `backend/prisma/migrations/20261216010000_a18_customer_indexes/migration.sql`; untracked (`*.sql`), so force-add.
- **Measured (50,000 rows):** history calls 5.36 → 0.12 ms, services 4.11 → 0.10 ms, directory page query 7.53 → 0.10 ms. Write cost on call creation (`indexWriteCost.database.test.ts`, 300 creations each): p50 2.86 ms with, 2.87 ms without (p95 3.92 vs 4.03).
- **Migration path:** `verifyMigrationBaseline.mjs` 20/20 (deploy applies outbox + indexes, in order).
- **Rollout note:** plain `CREATE INDEX` briefly blocks writes on these tables while building (tables are small today). For large tables, build with `CREATE INDEX CONCURRENTLY` outside Prisma's transaction, then `migrate resolve --applied`.
- **Rollback:** drop the three indexes in a new migration.

**A23 — Socket fan-out (measured; no change).**
- `publisher.ts` scans all sockets and runs the policy per event: 2.6 µs/event at 50 sockets, 12.7 µs at 500, 62 µs at 2,000 (in-process, emit stubbed). Even a 10-recipient notification burst at 500 sockets is < 0.2 ms.
- **Decision:** per-user rooms would add authorization complexity for no measurable gain. **Revisit** at > 2,000 concurrent sockets, sustained > 500 events/s, or when adding a second backend instance (which also needs a Socket.IO adapter).

**A15 — Deployment and connectivity (final with existing evidence).**
- **Staging:** frontend on Netlify (Brotli), backend on Render behind Cloudflare. Backend→DB `SELECT 1` takes 2–3 ms warm, so backend and DB are co-located; the handoff's 296 ms was workstation→DB. First request after idle 17.6 s (Render free-tier wake).
- **Pool behaviour (A29, local):** with `connection_limit=5`, paged endpoints queue from 16 concurrent clients (throughput −20–25%, p95 274–532 ms); no timeouts. Default pool: no queuing up to 32.
- **Not verifiable without the owner's consoles:** production region and plan, pooled vs direct `DATABASE_URL`, `connection_limit`. No configuration change is justified by the evidence.
- **Recommendation:** if production uses a pooled URL with a small `connection_limit`, keep ≥ 10 or add the counter consolidation listed under A29.

**A17 — Compression and caching (final).**
- Edge compression is already effective, so there is no app middleware. `private, no-store` is kept on APIs.
- Exact-path immutable headers (`_headers`) are generated at build. **Pending:** after the next approved staging deploy, `curl -I` a hashed asset (expect `immutable`), `/` and `/assets/does-not-exist.js` (expect revalidate).

**A29 — Local measurements (complete for what can run locally).**
- **Load (`scripts/benchmarkLoad.mjs`, `runIsolatedMvcTests.mjs --load`; 5,000 rows/table; mixed paged endpoints; 8 s per level):**

| Clients | Default pool | connection_limit=5 |
|---|---|---|
| 1 | 84 req/s · p50 10.5 · p95 28 · p99 32 ms | 83/s · 10.6 · 30 · 33 ms |
| 8 | 134/s · 56 · 99 · 111 ms | 130/s · 56 · 111 · 125 ms |
| 16 | 136/s · 113 · 168 · 205 ms | 108/s · 136 · 274 · 382 ms |
| 32 | 132/s · 240 · 340 · 408 ms | 102/s · 305 · 532 · 716 ms |

  - 0 errors and 0 pool timeouts. Throughput is capped by the single Node process (~130 req/s on this machine).
  - The current workload (≤ 10 concurrent) meets the read targets (p95 ≤ 400 ms) even with 5 connections.
  - Loopback only: add network RTT (~2–3 ms per statement wave in-region) for deployed numbers.
- **Same new customer, simultaneous `POST /calls` (10 rounds):** 2 parallel 20/20 created; 4 parallel 30/40 (10 HTTP 500); 8 parallel 30/80. Counters always equal committed calls (A13 test). The realistic case (two staff entering the same new number together) is safe.
  - **Resolved in Phase 1 (see below):** higher simultaneity used to return 500 after 3 Serializable retries. Options for the owner: more retries with jitter, or a 409 "please retry" message. Not implemented: it changes error behaviour (business decision).
- **Possible future optimisation:** fold the 4 calls counter cards / 4 profile counts into one conditional-count query (`/calls` 15 → ~8 statements), only if pool waits appear in deployed monitoring.
- **Artifacts:** `docs/performance-audit/load-2026-12-16T12-23-19-370Z.json`, `query-plans-50000-*.json`, `lab-*.json`, `scale-*.json`, `spreadsheet-profile-*.json`.
- **Still needed (cannot be done locally):** staging/production measurement after an approved deploy (`/staging-check perf`), real-device checks, and production monitoring of pool waits and P2034.

### Deferred recommendations (not completed; revisit conditions)
| ID | Why deferred now | Revisit when (measurable) |
|---|---|---|
| A19 Redundant indexes | Duplicate unique + plain indexes on City.name, Brand.name, Location.name, SalesEntry.gstNo, PublicAccessToken.token cost only small storage and write time on low-volume tables; removal needs a migration and dependency review for little benefit | Table write rate or index storage becomes significant (e.g. SalesEntry > 100k rows or index bloat in `pg_stat_user_indexes`), or as part of a planned schema clean-up release |
| A21 Location maintenance | Low-frequency admin action (deactivating a location); per-order sequential updates matter only with many affected orders | A location deactivation affects > 500 orders, takes > 5 s, or users report socket event storms during it |
| A25 Font loading | Changing fonts risks visible design changes (approval needed); external Google Fonts cost cannot be measured in the mocked lab | Real-device LCP on login > 2.5 s attributable to fonts, or the owner approves self-hosting/subsetting |
| A26 Optional modal loading | Route chunks are already lazy; splitting modals adds click-time requests; the A01 pages now load in 0.6–1.3 s in the lab | A route chunk > 150 KB gzip, or real-device first-route load > 3 s on mobile |
| A27 Idle consumption | Owner trade-off between first-use latency (Render free wake 17–24 s) and idle usage/quota; hosting plan undecided (roadmap P0.6) | Hosting plan decided, or quota/cost limits reached; then choose keep-alive vs business-hours policy |
| A30 Server reference caching | Frontend already caches and dedupes reference data; server reference queries are ~1–3 statements and fast | Deployed monitoring shows reference endpoints among the top 3 by DB time, or > 20% of request volume |

### Deferral review (2026-12-16)
**Evidence available:**
- **Repository and local:** schema, code, a fresh frontend build, and the A11, A18, A23 and A29 artifacts.
- **Not available:**
  - No staging benchmark has been run on the optimised build (it is not deployed yet).
  - There is no authorised production monitoring (`pg_stat_*`, request logs).
  - No customer performance feedback is on record.

So no deferred item has new measurable evidence that justifies a change. **Result:** nothing was implemented and no code was changed.

| ID | Classification | Evidence (2026-12-16) | Upgrade trigger |
|---|---|---|---|
| A19 Redundant indexes | Not necessary under current architecture | Exactly 5 duplicates (`@unique` + `@@index` on the same column): City.name, SalesEntry.gstNo, PublicAccessToken.token, Brand.name, Location.name. All are low-write tables. On the hotter Call table, A18 measured 3 extra indexes at +0.0 ms p50 per insert, so a sixth btree on these tables is not measurable either. Removing them needs a shared-database migration for no observable gain. | Production `pg_stat_user_indexes` shows these indexes > 50 MB in total, or SalesEntry/PublicAccessToken insert p95 > 20 ms. **Then:** drop only the plain `@@index` (the unique constraint stays), in a reversible migration (`CREATE INDEX` to roll back). |
| A21 Location deactivation | Remain deferred | `DELETE /locations/:id` (HOST + secret password) does `findMany` on `dispatchFrom contains name`, then a sequential `update`+include and an `order_updated` emit per order. Estimate: ~3 statements per order, so at 2–3 ms in-region ≈ 10 ms per order (100 orders ≈ 1 s, 1,000 ≈ 10 s). It is a rare admin action and no slowness has been reported. **Also noted (integrity, not performance, separate approval):** the deactivation and the order updates are not in one transaction. | One deactivation affects > 500 orders, takes > 5 s, or users report it. **Then:** one transaction with a set-based `UPDATE … SET "dispatchFrom" = NULLIF(array_to_string(array_remove(...)))`, plus a single batched socket event. Needs a frontend handler (API/event change, so approval). |
| A25 Font delivery | Remain deferred | Inter comes from Google Fonts with `display=swap` (text renders immediately in the fallback font) and a `preconnect`. Browsers download only the weights and unicode ranges actually used. The stylesheet costs one cross-origin round trip and blocks rendering. It cannot be measured in the mocked lab. | A real-device trace or field LCP > 2.5 s on login/dashboard in which font CSS or font files sit on the critical path for > 300 ms. **Then:** self-host Inter woff2 (OFL licence; binary assets, no npm dependency) with the same weights, so the appearance is identical. |
| A26 Optional modal splitting | Not necessary under current architecture | Fresh build: every route is its own chunk, and the largest are SalesDashboard 21 KB, Dashboard 16 KB and OrdersPage 14 KB gzip. The modals inside them are only a few KB each. ExcelJS (271 KB) and xlsx (143 KB) are already lazy and **not** preloaded: `dist/index.html` loads only the entry JS (159 KB gzip) and the CSS. Splitting modals would save ≤ 5 KB and add a request on click. | A route chunk > 60 KB gzip, the entry > 250 KB gzip, or a new heavy modal dependency (charts, PDF, editor). |
| A27 Keep-alive / idle policy | Remain deferred (configuration decision; no code change needed) | `KEEP_ALIVE_INTERVAL` is already configurable: 0 disables it, otherwise ≥ 60,000 ms, validated at startup. The staging cold wake is 17.6 s. The right value depends on the Render/Neon plan (free-tier instance hours and compute-hour quota versus always-on), which is undecided (roadmap P0.6). | Hosting plan selected, or quota/cost alerts. **Then:** set the env value per plan (paid always-on: 0, and let Neon autosuspend per the owner's latency preference; free tier: the owner chooses business-hours latency or quota). |
| A30 Server reference caching | Remain deferred | The frontend already shares and caches reference requests. The reference endpoints are 1–3 indexed statements on tables of tens of rows. A server cache would add invalidation paths across several controllers, plus multi-instance staleness. | Deployed monitoring shows reference endpoints among the top 3 by total DB time, or > 20% of requests, or p95 > 100 ms. **Then:** a bounded in-process TTL cache keyed per endpoint, invalidated in the same handlers that emit `*_created/updated/deleted`, with role guards still applied before the cache. |

**Earlier conditional items re-checked (no new evidence, unchanged):**
- **A11 spreadsheets:** trigger is > 20k-row exports or a > 200 ms long task on a device.
- **A13 counters:** measured, not implemented.
- **A23 socket rooms:** trigger is > 2,000 sockets, > 500 events/s, or a second instance.
- **A28 OTP durability:** trigger is a second backend instance or restarts during OTP flows.
- **A29 counter consolidation:** trigger is pool waits or P2034 in deployed monitoring.
- **Same-customer creation contention:** a business decision on retry vs 409 is still pending.

**What would unblock real re-evaluation:** an approved staging deploy followed by `/staging-check perf`, and read-only production metrics (Render request latency, Neon `pg_stat_statements`/`pg_stat_user_indexes`) shared by the owner.

### Phase 1 data-integrity fixes (approved 2026-12-16, verified on disposable PG)
**1. Concurrent creation for the same customer phone (closes the A29 open risk).**
- **Cause:** Serializable transactions on customer upsert + counter update aborted (P2034) whenever 2+ requests touched the same customer row (new *or* existing), and 3 attempts were not enough. HTTP 500 resulted.
- **Fix:** `repositories/transaction.ts`, `customerWriteTransaction`.
  - Read Committed. The phone upsert runs as a native `INSERT … ON CONFLICT` (asserted from the query log) and the counters are atomic increments, so concurrent writers wait on the customer row lock instead of aborting.
  - One transaction still covers customer + call/service + counters.
  - Up to 5 attempts with full-jitter backoff (≤ 400 ms) for P2034, deadlocks (40001/40P01) and a lost `Customer.phone` unique race (P2002 on phone only). Other errors are not replayed.
  - If retries run out: `503 {error, retryable:true}` with `Retry-After: 1` (`calls.controller.ts`, `carryIn.controller.ts`; the frontend already shows "please try again").
  - Share-link submissions keep the Serializable A28 path.
- **Evidence** (`tests/customerConcurrency.database.test.ts`, same-run comparison):

| Simultaneous, same new phone | Before (Serializable, 3 attempts) | After |
|---|---|---|
| 2 / 4 | 2/2, 4/4 | 2/2, 4/4 |
| 8 | 6/8 | 8/8 |
| 16 | 6/16 | 16/16 |

  - 16 simultaneous calls for an existing customer: 17/17 with exact counters.
  - Exactly one customer per phone, every call/service linked to it, exact `outsideCalls`/`carryInServices`/`totalInteractions`.
  - A failure after the upsert rolls back the customer, the interaction and the counters.
  - **HTTP (`--load`, `POST /calls`, 10 rounds):** before, 2→20/20, 4→30/40, 8→30/80. After, 20/20, 40/40, 80/80.
- **Ledger:** API-020 and API-066 (reviewed changes).
- **Unit test:** retry classification and bound (`tests/transactions.test.ts`).
- **Note:** `a13Measurement.database.test.ts` still measures the old Serializable variant by design.

**2. Atomic location deactivation (API-106).**
- **Fix:** `services/locations.service.ts` deactivates the location and rewrites every affected `dispatchFrom` inside one Serializable transaction. Matching is unchanged (substring candidates, exact trimmed comma segments removed, empty → null). The same order payload is built.
- **Events:** published only after commit (`order_updated` per order, then `location_deleted`).
- **Errors:** P2034 after retries → 409. Secret-password check and the 400/401/404 responses are unchanged.
- **Evidence** (`tests/locationDeactivation.database.test.ts`):
  - The legacy algorithm is reproduced on 8 dispatchFrom shapes.
  - Non-candidates are untouched.
  - An injected failure after 2 order updates leaves the location active and every order byte-identical.
  - An unknown id changes nothing.
- **Load note:** about 1 statement + order include per affected order inside one transaction (10 s timeout). Revisit if a location is on > 2,000 orders (A21 stays deferred).

**3. `.gitignore`.**
- **Root cause of the untracked migrations:** `backend/.gitignore` had an unanchored `migration.sql`, which matched every Prisma migration. It is now `/migration.sql`.
- **Now tracked:** baseline, outbox, A18 indexes and the 10 archived pre-baseline migrations. `CLAUDE.md` and `docs/**/*.md` were already tracked after commit a29cf1e.
- **Root additions:** `.env.*` (except `.env.example`), key/cert files, `*.dump`/`*.backup`/`backup*.sql`, `.playwright-mcp/`, `coverage/`, `*.tsbuildinfo`.
- **Still ignored (generated):** `docs/performance-audit/`, `.tmp/`, build output.
- **Untouched:** `.claude/` stays excluded via `.git/info/exclude`.

**Focused regression (2026-12-16):**
- Backend typecheck (src + tests) clean; unit 45 pass / 2 skipped; `mvcMigration` 4/4.
- DB suites: isolated 10/10, reports 1/1, customer concurrency 8/8, location 4/4, A13 1/1, share 7/7, calls 46/46, carry-in 12/12, orders 39/39.
- **Load (same machine, different session):** reads at c=1 were ~40% slower than the earlier run in both pool settings, on unchanged read paths, so the machine state differs. These numbers are not used for read-latency comparisons.

## Final MVC audit checkpoint (ready to start)
**Scope:** compare the current backend with the pre-MVC contract snapshot (`docs/contracts/pre-mvc-contract.md`, `.claude/contracts/`) and the MVC verification records. Use the `mvc-equivalence-auditor` agent (read-only) and the `rbac-auditor` agent on the accumulated diff.

**Intentional changes the audit must expect (all in `backend/tests/approved-handler-changes.json`):**
- **A01/A04/A09 opt-in paged modes:** API-019, API-025, API-034, API-065, API-089, API-091, API-107.
- **A31:** API-099, API-108.
- **A28:** API-080 to API-086.
- **A12:** API-039, API-073, plus the workflows `deleteCompletedCalls` and `deleteDeliveredServices`.

**Non-route changes:**
- `services/*List.ts` (new), `services/shareConsumption.ts`, `services/emailOutbox.ts`, `services/interactions.ts` (transaction variants).
- `config/database.ts` (A16), `server.ts` (A14), `jobs/index.ts` (A12 worker, A28 cleanup rule).
- `integrations/email.ts` (pure builders), `app.ts` (transporter to jobs).
- Schema: `EmailOutbox` model, 3 indexes. Migrations: baseline + `20261213020000_email_outbox` + `20261216010000_a18_customer_indexes`.

**Verification baseline for the audit (2026-12-16):**
- Backend typecheck clean; unit 44 pass / 2 skipped.
- DB suites on disposable PG: 10/10, 1/1, orders 39, carry-in 12, calls+DC 46, sales 16, customers 27, share 7, outbox 8.
- Migration path 20/20. Frontend tests 44/44; build OK.

**Open items for the audit report:**
- Untracked files (`*.md` and `*.sql` git-ignored; `.gitignore` change requested separately).
- Staging validation pending deploy.
- P0 security items (OTP durability/atomicity, OTP and error leaks).
- Same-customer contention policy (owner decision).
- Production connection settings (owner consoles).
- A12 rollout (migration approval, then `EMAIL_OUTBOX=1`).

## Resume here (checkpoint 2026-12-16 — final MVC audit complete, local checkpoint commit on `mvc`)
**A01–A31 final status (all 31 accounted for):**

| Status | IDs |
|---|---|
| Implemented, locally verified; awaiting staging validation | A01, A02, A04, A05, A06, A07, A08, A09, A10, A12 (flag off), A14, A16, A18 (migration not applied to shared DBs), A22, A28, A31 |
| Verified on disposable DB; live application awaits owner | A20 |
| Measured, no change needed | A03, A11, A13, A23 |
| Already implemented | A24 |
| Complete locally; deployed check pending | A15, A17, A29 |
| Deferred with revisit triggers (not started) | A19, A21, A25, A26, A27, A30 |

- **Phase 1 (approved):** same-phone concurrency, atomic location deactivation and `.gitignore` are done (section above). The frontend shows the server's retry message on 503 (`callStore.addCall`, `carryInServiceStore.addService`).
- **Final audit:** [contracts/post-mvc-verification.md](contracts/post-mvc-verification.md), verdict **CONDITIONAL PASS**:
  - Functional equivalence passes (114/114, 0 unexplained).
  - No code regressions.
  - Production release is blocked by conditions C1–C8: deploy prerequisites and the pre-existing P0 security items SEC-01 to SEC-06.
- **New audit item:** FE-01. Realtime refresh reloads at most 100 rows (`callStore.refreshCalls`, the same pattern as the other paged stores), so a list scrolled past 100 shrinks after an event. Needs approval to change.
- **Next actions, each needing approval:**
  1. Push / staging deploy (C1, C2) and the staging migration (C3).
  2. `/staging-check smoke` + `perf` (C8).
  3. P0 security fixes SEC-01, 02, 03, 05, 06.
  4. Owner decisions SEC-04 and DI-02.
  5. Untrack the stale `backend/dist` (DC-01).
  6. `EMAIL_OUTBOX` enablement after the staging migration.
- **Do not** start the deferred optimisations automatically.
