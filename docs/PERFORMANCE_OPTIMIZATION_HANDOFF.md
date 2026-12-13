# CallFlow performance optimization: implementation handoff

Prepared: 13 December 2026 (Asia/Calcutta).

## 1. Purpose and authorization

This document is the starting reference for an AI agent implementing performance improvements in CallFlow. It combines the business priorities, verified code findings, measurements, implementation boundaries, dependencies, and acceptance requirements from the Phase 1-3 performance audit.

**This document is not blanket approval to implement all recommendations.** The user requested a comprehensive audit and explicitly required approval before source, schema, dependencies, configuration, or infrastructure changes. The subsequent request to create this handoff authorizes documentation. No individual optimization IDs have yet been approved in this conversation. If the user gives the receiving agent a subsequent implementation instruction, that instruction determines the approved scope. Record it before editing application code; do not ask again about changes that the user has already explicitly authorized.

Current status: audit complete; 31 recommendations identified; 0 implemented by this audit; 0 individually approved as of this handoff. Earlier repository work already implemented several performance improvements. Preserve those improvements; do not count them as new work or assume their historical approvals authorize all new changes.

The original pasted request is available locally at `C:/Users/joypa/.codex/attachments/00604362-65a6-43ff-b304-736c519b7fd8/Pasted text.txt`. This document is intended to remain useful even if that attachment is unavailable.

## 2. Objective and non-negotiable requirements

Improve practical speed, responsiveness, reliability and growth capacity while reducing unnecessary requests, bytes, browser work, database operations and idle consumption. Prefer zero additional infrastructure cost and small, independently verifiable changes.

- Preserve business rules, existing UI/UX unless explicitly approved, validation, authentication, authorization, role boundaries and credential revocation.
- Preserve customer counters, status transitions, financial/order information, audit records, exports, filtering, sorting and selection behavior.
- Preserve atomicity, transaction rollback and database integrity. Do not weaken Serializable protection or remove checks to improve benchmark numbers.
- Do not globally cache private business data or permission-sensitive profiles. Account/role/filter scope, invalidation and reconnection recovery must be explicit.
- Do not automatically replay a write after an uncertain network/database outcome. Only retry writes when an established idempotency or transaction-conflict guarantee makes it safe.
- Do not apply destructive migrations, reset a database, rewrite applied migration history, deploy, move regions or provision paid services without authorization for that action.
- Do not introduce Redis, microservices, external workers, queue infrastructure or new dependencies by default. Demonstrate a need and obtain scope approval first.
- Do not simply detach email/notification promises: durable delivery and failure handling matter.
- Never log secrets, password hashes, OTPs, tokens, sensitive SQL parameters or personal customer data in performance artifacts.
- Run load, mutation, contention and large-dataset tests only in owned local/disposable or designated staging environments. Production access is limited to authorized, bounded, read-only diagnostics.
- Report measured results separately from estimates, targets and unverified assumptions. A smaller code diff or passing build does not establish a speed improvement.
- Preserve unrelated user changes. Check repository status before working and review the final diff. Do not blindly reset or revert.

## 3. Repository and environment orientation

Workspace: `E:/CRM-DEEP/CallFlow`. Shell: PowerShell. Node observed during prior local API benchmarking: v22.23.1. Frontend uses React, Vite, Zustand, Axios, Socket.IO, GSAP, ExcelJS and XLSX. Backend uses TypeScript, Express, Prisma/PostgreSQL, Socket.IO, bcrypt and SMTP.

| Area | Starting points |
|---|---|
| Frontend routing/session | `frontend/src/App.jsx`, `api/apiClient.js`, `store/authStore.js`, `utils/sessionScope.js` |
| Main screens | `frontend/src/pages/{Dashboard,SalesDashboard,OrdersPage,CarryInService,DCPage,CustomerDirectory,EngineerAnalytics}.jsx` |
| Business state | `frontend/src/store/` |
| Requests/realtime | `frontend/src/utils/{sharedRequests,socketLifecycle}.js`, `hooks/{useSocket,useRealtimeRefresh}.js`, `components/NotificationBell.jsx` |
| Spreadsheet operations | `frontend/src/utils/{spreadsheetLoader,excelExport,salesExcelUtil}.js`, import/export components |
| Backend construction/startup | `backend/src/app.ts`, `server.ts`, `index.ts` |
| HTTP/business workflows | `backend/src/routes/`, `controllers/`, `services/` |
| Database | `backend/prisma/schema.prisma`, `prisma/migrations/`, `src/config/database*.ts`, `repositories/reportQueries.ts` |
| Transactions/auth | `backend/src/repositories/transaction.ts`, `services/auth/`, `middleware/authenticate.ts`, authorization policies |
| Events/jobs/email | `backend/src/sockets/`, `jobs/`, `integrations/email.ts` |
| Deployment | root `netlify.toml`, `frontend/netlify.toml`, frontend environment configuration; actual hosting console state remains unverified |
| Existing tests | `frontend/tests/`, `backend/tests/` |
| Prior evidence | `PERFORMANCE_REPORT.md`, `docs/mvc-migration/14-local-performance-comparison.md`, related raw benchmark artifacts |

Read applicable `AGENTS.md` guidance before edits. None was found by the audit's repository search, but recheck because repository state may change. Use relevant installed tools/skills where they add value. The original user explicitly allowed specialist subagent assistance; use read-only specialists or separate nonoverlapping edit ownership if delegation is useful and permitted by the receiving environment.

**Documentation tracking:** `.gitignore` currently ignores `*.md` except `docs/mvc-migration/*.md`, and ignores `/.tmp/`. This handoff exists locally at `docs/PERFORMANCE_OPTIMIZATION_HANDOFF.md` but is ignored by default. No ignore configuration was changed. If the user requests committing this file, explicitly add this document using the repository's approved workflow; do not silently modify ignore policy. New JSON evidence under `docs/performance-audit/` may appear as untracked files. Do not commit without authorization.

## 4. Main conclusions and baseline interpretation

1. The largest verified growth bottleneck is whole-list downloading and rendering across business modules. In the synthetic browser fixture, 1,000 calls mounted 35,188 DOM elements and caused a 269 ms task; 5,000 mounted 175,188 elements and caused a 1,236 ms task.
2. The login logo is 643,585 bytes despite a 40-pixel display height. It accounts for approximately 79% of observed normal login resource transfer in the laboratory.
3. Small edits, revisits and some live/background activity cause avoidable work. Several stale-response races also affect correctness.
4. Current database contents are small and the sampled SQL itself is fast: approximately 0.03-1.73 ms execution. Adding many indexes now is not the first priority.
5. Workstation-to-database reads have much higher wall latency: median approximately 296 ms. This does not establish deployed backend-to-database latency or prove a region mismatch. Measure from the deployed backend before proposing a move.
6. Reliable horizontal scaling is limited by process-local OTP/share-consumption state, independently scheduled jobs and the need for coordinated socket delivery.
7. Migration history does not safely recreate the current schema from empty. Resolve that before approved index/schema work.
8. No current P0 performance incident or supported employee-capacity number has been established.

Priority definitions: P0 = proven critical bottleneck/incident; P1 = high practical impact or scaling/reliability prerequisite; P2 = useful efficiency/scalability work; P3 = minor/conditional improvement. Priority does not automatically mean authorization or implementation order.

Exact fresh measurements, historical API percentiles, methodology and limitations are included in the evidence appendix at the end of this file. Do not quote historical results as newly measured or compare localhost APIs directly with remote-database round trips.

## 5. Approval and implementation ledger

Fill this table from the user's actual approval before implementation. An approval of a priority group covers only that group's IDs and the necessary implementation within their documented boundaries; paid services, destructive changes or deployment still need applicable authorization.

| Field | Current value |
|---|---|
| Approved IDs/groups | None recorded |
| User instruction/date authorizing implementation | Not yet supplied |
| Additional UI/UX changes approved | None recorded |
| Database/schema changes approved | None recorded |
| Deployment/infrastructure changes approved | None recorded |
| Paid-service budget | None; prefer zero additional infrastructure cost |
| Implemented in this audit | None |

Track each approved ID separately using: `Not approved -> Approved -> In progress -> Implemented, awaiting validation -> Verified`, or `Blocked/Deferred/Reverted` with a reason. Existing optimizations listed in section 8 are not new completions.

## 6. Recommendation catalogue and implementation contracts

The following describes concrete implementation direction, not a mandate to use a particular new library or architecture. Revalidate every finding against the current source before editing.

### A01 — Bounded business lists

- **Priority/recommendation:** P1; implement early once approved. Main coordinated frontend/backend change.
- **Current behavior:** calls/DC, carry-in, sales, orders and customer lists retrieve every matching record and mount complete result sets.
- **Implementation:** define bounded list responses with stable ordering, filters, total/summary information and explicit continuation. Keep legacy consumers compatible during coordinated rollout where required. Apply permission filters in the backend before pagination. Do not load the full dataset merely to calculate browser counters. Separate full export from ordinary page loading.
- **Dependencies:** coordinate A04, A09 and the eventual A03/A05/A08 behavior. Requires agreement on preserving selection across pages and what existing "select all" means.
- **Acceptance:** no missing/duplicate records between pages under the chosen ordering; correct all-business totals, engineer/personal/company scope, date/status/search filters, sort order, bulk selection and full exports. Live changes reconcile counts/pages without leaking records or silently losing selection. Measure at 100/1,000/5,000+ records.
- **Impact/cost/risk:** 50 versus 5,000 initial rows means 99% fewer row records, not 99% lower latency. No new service required; medium regression risk.

### A02 — Login and visible image assets

- **Priority/recommendation:** P1; early low-risk improvement.
- **Implementation:** create properly sized, efficiently encoded logo candidates, preserve transparency/appearance, use explicit rendered dimensions and inspect other images only where their real usage warrants it. Avoid adding an image CDN/dependency for this task.
- **Acceptance:** visual comparison at normal/high pixel density and mobile/desktop, correct proportions, no added layout movement, measured output/transfer savings. Do not treat an ungenerated size target as a result.
- **Impact/cost/risk:** substantial reduction from the current 643,585-byte image is plausible; exact savings unmeasured. Free; low risk.

### A03 — Table redraw and calculation work

- **Priority/recommendation:** P1; after A01 contracts or alongside a narrowly profiled fix.
- **Implementation:** use narrow Zustand subscriptions, stable derived calculations and isolated rows where browser traces show repeated work. Keep expensive filtering/sorting out of unrelated UI updates. Use virtualization only if a large visible window is still a real requirement after bounded loading.
- **Acceptance:** search/filter/modal/live-event interactions stay correct; fewer expensive tasks/renders under the same fixture. Avoid blanket memoization and implementation-mirroring tests.
- **Impact/cost/risk:** addresses measured large-list blocking; exact improvement unknown. Free; medium risk.

### A04 — Scoped sales activity

- **Priority/recommendation:** P1; coordinate with A01.
- **Implementation:** stop downloading all sales logs to establish dashboard state. Provide relevant database summaries and retrieve detailed history on demand. Scope expensive per-entry activity calculations to the required entries while preserving separate full-data summaries.
- **Acceptance:** current visited/called-by, date, user, count, latest-activity and visit/call filter meanings remain identical. Do not replace the existing efficient SQL aggregate with an application N+1 query loop.
- **Impact/cost/risk:** avoids growing full-history payload/browser memory. Free; medium business-semantics risk.

### A05 — Business request sharing and freshness

- **Priority/recommendation:** P2; after list/filter contracts are stable.
- **Implementation:** share concurrent identical business reads using account/role/filter/page keys. Reuse sufficiently fresh state with explicit mutation invalidation, focus/reconnect reconciliation and late-response rejection. Reuse existing request/session helpers where suitable.
- **Acceptance:** rapid route switches do not duplicate identical pending reads; role/account changes never reuse another scope's result; external edits appear correctly; failed requests remain retryable. Do not introduce indefinite business-data caching.
- **Impact/cost/risk:** fewer duplicate/revisit downloads. Free; medium consistency risk.

### A06 — Targeted post-action updates

- **Priority/recommendation:** P1; early, narrowly scoped work.
- **Implementation:** cancelled customer edits should not refetch the directory. Patch authoritative results for actual changes. Replace repeat-call's fixed 500 ms wait/full-call reload only after verifying result/event ordering and required derived updates.
- **Acceptance:** cancelling does no data request; actual edits/repeated calls show correct values and counts; API response and socket event do not create duplicates. Failures do not show a false successful state.
- **Impact/cost/risk:** removes affected full-list requests and a fixed delay where safe. Free; low-medium risk.

### A07 — Latest-request-wins searches and filters

- **Priority/recommendation:** P1; early correctness/responsiveness work.
- **Implementation:** cancel or ignore obsolete phone, city/area, public sales and order-filter requests; debounce only where it avoids meaningful work. Clear timers/listeners on cleanup. Preserve existing firm/product cancellation.
- **Acceptance:** deliberately resolve requests in reverse order; only the latest authorized input may commit. Clear input, rapid selection changes, unmount, session replacement and lookup failure behave correctly.
- **Impact/cost/risk:** fewer obsolete reads and stale results. Free; low risk.

### A08 — Nonblocking list refresh presentation

- **Priority/recommendation:** P2; after A07.
- **Implementation:** retain already authorized same-account results during refresh with a clear refreshing/error state rather than replacing an entire list with a spinner. This is a small UX change within the approved ID; do not redesign the screen.
- **Acceptance:** initial auth stays protected; old-account data clears immediately; refreshing and failed states are understandable; newer filters are not mislabeled as completed while older results remain visible.
- **Impact/cost/risk:** less interruption; no claim of backend acceleration. Free; low-medium risk.

### A09 — Bounded detail histories and lean list fields

- **Priority/recommendation:** P2; coordinate with A01/A04.
- **Implementation:** list orders need only required fields/hold summaries; complete holds load in detail view. Page detailed sales logs independently while retaining older history access.
- **Acceptance:** every field used by list actions remains present; order transitions and histories remain accurate; older entries accessible; relevant scope enforced on every detail request.
- **Impact/cost/risk:** smaller payloads for long-lived records. Free; medium risk.

### A10 — Sales import efficiency

- **Priority/recommendation:** P2.
- **Implementation:** resolve unique cities/areas once per import, reuse results, and submit controlled batches/concurrency with per-row outcomes. Preserve uniqueness, validation, progress and partial-failure behavior. Do not unboundedly Promise.all every row.
- **Acceptance:** repeated/new location combinations, duplicate rows, invalid inputs, partial failures and cancellation handled consistently; count requests and compare matched fixtures. Existing product createMany import behavior remains intact.
- **Impact/cost/risk:** current existing-location paths use roughly three HTTP calls per row; many lookup calls can disappear. Free; medium risk.

### A11 — Large spreadsheet responsiveness

- **Priority/recommendation:** P2; defer until a representative large-file trace demonstrates blocking.
- **Implementation:** consider worker processing, chunking or controlled server generation based on actual compatibility/hosting constraints. Retain on-demand spreadsheet libraries and complete export semantics after pagination.
- **Acceptance:** workbook values, formatting and supported import/export round trips match; browser remains usable; memory and elapsed time measured. No external queue by default.
- **Impact/cost/risk:** size-dependent. No additional service required in principle; hosting CPU/storage quotas still apply; medium complexity.

### A12 — Durable email after business completion

- **Priority/recommendation:** P2; schema approval may be required.
- **Implementation:** separate committed deletion/audit work from SMTP waiting using reliable delivery state, bounded retry and observability. An existing-database outbox is an option, not an automatically approved schema design. Do not report delivery success before delivery or silently discard failures.
- **Acceptance:** SMTP timeout/failure, restart after commit, duplicate processing and retry cannot lose the required notification or repeat the deletion. Successful action response no longer waits for SMTP once durable handoff succeeds.
- **Impact/cost/risk:** removes SMTP waiting from direct response; exact delay unknown. Existing infrastructure; medium risk.

### A13 — Consolidated customer counter update

- **Priority/recommendation:** P2.
- **Implementation:** investigate combining customer upsert and counter modification while preserving transaction scope, initial counters, existing-customer fields and simultaneous call/service creation semantics.
- **Acceptance:** real isolated concurrent writes, rollback, repeated phone and newly created customer counters are correct. Measure actual SQL events: three to two logical ORM operations does not guarantee three to two SQL statements.
- **Impact/cost/risk:** fewer round trips possible. Free; medium integrity risk.

### A14 — Startup critical path

- **Priority/recommendation:** P2.
- **Implementation:** retain database readiness, move optional user-count diagnostics/notification retention off the pre-listen critical path, and handle maintenance failures explicitly. Ensure startup/shutdown and jobs remain owned by one runtime.
- **Acceptance:** healthy startup serves earlier by the measured removed work; unavailable DB does not produce false readiness; no duplicated jobs or unhandled promises; shutdown cleans resources.
- **Impact/cost/risk:** equals deferred maintenance time, not a solution to platform suspension. Free; low-medium risk.

### A15 — Deployed communication, region and connection investigation

- **Priority/recommendation:** P1; investigate early, change only with evidence and authorization.
- **Implementation:** identify actual frontend API target/proxy, backend and DB regions/plans, direct/pooled connection target, effective pool limits/waits and backend-side read latency. One Prisma client per process already exists. Do not publish credentials from connection URLs.
- **Important:** checked-in production frontend API URL is a Netlify hostname; checked-in files alone do not establish the deployed routing/overrides. The original browser fixture recognized a previous Render hostname. Confirm rather than guessing that the website is broken.
- **Acceptance:** sanitized deployment map and backend-side measurements distinguish network, connection startup, pool wait and SQL time. Region moves and configuration edits are separate approved actions.
- **Impact/cost/risk:** potentially broad but unverified. Investigation free; relocation/plan changes may cost; low investigation risk.

### A16 — Predictable read failure recovery

- **Priority/recommendation:** P2.
- **Implementation:** consolidate legacy broad retry behavior with typed bounded read-only retries where appropriate. Keep understandable unavailable responses and current session-preservation rules.
- **Acceptance:** transient errors recover within documented bounds; credentials/schema/validation errors do not retry; uncertain writes never replay; timeouts match intended user experience.
- **Impact/cost/risk:** avoids applicable two-/four-second retry sleeps; not a healthy-request speedup. Free; medium risk.

### A17 — Verify network compression and caching

- **Priority/recommendation:** P1 verification, conditional implementation.
- **Implementation:** inspect actual deployed Content-Encoding/Vary/cache headers on representative public assets and private API responses. If compression/caching is already effective, record completion of investigation without adding redundant middleware. Keep HTML update behavior correct and hashed assets reusable.
- **Acceptance:** measured bytes decrease if changes are needed; CPU cost acceptable; no shared/private-data caching, broken releases or stale HTML. Preserve private,no-store API policy.
- **Impact/cost/risk:** unknown until deployed headers are measured. Usually existing infrastructure; low-medium risk.

### A18 — Measured indexes for growth

- **Priority/recommendation:** P2; depends on A20 and representative query plans.
- **Implementation:** evaluate customer-history relation/cursor and legacy fallback plans, directory activity sorting, latest notifications/retention and substring search. Add only demonstrated indexes; weigh storage/write costs.
- **Acceptance:** equivalent results/permissions, improved representative plans/latency, bounded deployment impact and safe migration/rollback plan. Tiny-table sequential scans are not inherently bad.
- **Impact/cost/risk:** growth protection; minimal current benefit possible. No paid service required; medium schema/deployment risk.

### A19 — Redundant indexes

- **Priority/recommendation:** P3; depends on A20.
- **Implementation:** catalog confirms duplicate unique/nonunique indexes for City.name, Brand.name, Location.name, SalesEntry.gstNo and PublicAccessToken.token; BrandProduct brandName overlaps a unique index prefix. Check actual usage/dependencies before removing any nonunique index.
- **Acceptance:** every uniqueness/foreign-key/business constraint preserved; representative reads unchanged or acceptable; measured storage/write impact; reversible index recreation.
- **Impact/cost/risk:** modest storage/write savings. Free; low-medium risk.

### A20 — Safe migration baseline

- **Priority/recommendation:** P1 reliability prerequisite; before approved schema/index changes.
- **Implementation:** reconcile repository migration history with actual applied records/current schema, including catalog-only objects such as OtpToken. Design and review a non-destructive baseline strategy. Do not change checksums/applied history blindly or use db push as an undocumented production repair.
- **Acceptance:** static history check and a real disposable empty-DB migration succeed; existing DB upgrade path validated without data loss; schema drift and rollback documented. No live migration merely because a local check passes.
- **Impact/cost/risk:** enables safe releases/recovery, not a measured speed gain. Free; medium-high risk.

### A21 — Location maintenance batches

- **Priority/recommendation:** P2; low-frequency administrative workflow.
- **Implementation:** reduce per-order sequential updates and event storms using bounded batches or a verified set-based operation. Retain exact comma-separated reference matching and intended transactional behavior.
- **Acceptance:** partial names/whitespace/multiple locations, affected order payloads, permissions, failure behavior and socket recipients match current intended rules.
- **Impact/cost/risk:** scales with affected order count. Free; medium risk.

### A22 — Coalesced notification counts

- **Priority/recommendation:** P2.
- **Implementation:** share pending unread-count requests and coalesce event/focus/visibility/reconnect bursts. Counts remain server-authoritative; preserve existing immediate list updates and five-minute visible-tab fallback.
- **Acceptance:** burst event tests reduce requests, counts converge correctly after mark-read/delete/reconnect, timers/listeners clean up and account changes isolate state.
- **Impact/cost/risk:** modest normally, useful during bursts. Free; low risk.

### A23 — Targeted realtime delivery

- **Priority/recommendation:** P2; implement only when connected-user/event workload justifies it.
- **Implementation:** authenticated per-user rooms may replace repeated socket scans for notification recipients. Broader role/record rooms require an explicit authorization design. Do not broadcast data more widely for convenience.
- **Acceptance:** all existing role/company/personal/engineer boundaries, record-removal hints, credential expiry/revocation and reconnect behavior preserved. Measure event CPU, delivery latency and payloads with an owned fixture.
- **Impact/cost/risk:** reduces recipient-by-socket scanning at scale. Free for single-process work; replicas require separate coordination; medium risk.

### A24 — Login status requests

- **Priority/recommendation:** P2; early small change.
- **Implementation:** stop fetching device/action-level lockout status for username pauses that do not affect the request; preserve needed initial/expiry/recovery checks and timer cleanup.
- **Acceptance:** progressive server lockout/remaining attempts still display and enforce correctly; typing generates fewer reads; unmount does not trigger pending work. Do not lower password hashing cost.
- **Impact/cost/risk:** one avoided read per unnecessary pause. Free; low risk.

### A25 — Font loading

- **Priority/recommendation:** P3; measure before changing appearance.
- **Implementation:** establish actual font/weight usage and external stylesheet cost; evaluate self-hosted subset or current system fonts only within approved visual scope.
- **Acceptance:** approved typography/layout retained, real font loading measured, no new layout shift or licensing issue. The existing lab stubs Google font CSS and cannot quantify this improvement.
- **Impact/cost/risk:** uncertain startup benefit. Free; visual-change risk.

### A26 — Optional modal loading

- **Priority/recommendation:** P3.
- **Implementation:** consider deferring heavy optional modals after examining route chunks and interaction frequency. Preserve existing route splitting and eager small login route.
- **Acceptance:** measured route-first-use benefit exceeds extra modal-open delay; loading/failure/retry states work; avoid a request waterfall for common actions.
- **Impact/cost/risk:** likely modest. Free; low-medium UX risk.

### A27 — Explicit idle consumption policy

- **Priority/recommendation:** P2; requires user preference about first-use latency versus idle usage.
- **Implementation:** measure actual plan/quota/cold behavior before choosing existing keepalive settings or a business-hours policy. Default 240-second DB probing schedules 360 probes/day/process while running; zero already disables safely.
- **Acceptance:** selected policy's first-use delay, scheduled probe count and quota implications documented. Do not claim a stopped process can wake itself or guarantee a free host remains available.
- **Impact/cost/risk:** fewer idle probes may increase first-use delay; other jobs/requests still consume resources. Free; explicit latency trade-off.

### A28 — Atomic share consumption and durable recovery state

- **Priority/recommendation:** P1; single-use correctness is relevant now; durability/coordination required before replicas.
- **Implementation:** replace check-then-create-then-mark replay handling with atomic durable consumption coordinated with business creation. Review OTP lifecycle persistence without weakening one-time/expiry rules. Existing PostgreSQL may suffice. Coordinate jobs and cross-instance socket delivery before adding replicas.
- **Acceptance:** two simultaneous submissions produce exactly the intended single result; rollback does not irretrievably consume an unsuccessful token; retries/restarts cannot create duplicates; expired/used tokens and OTPs reject correctly; account/security boundaries remain intact. Schema work requires scope approval.
- **Impact/cost/risk:** reliability and safe scaling, not a proven latency gain. Existing infrastructure; medium-high risk.

### A29 — Representative measurements and regression budgets

- **Priority/recommendation:** P1; start here for any approved group.
- **Implementation:** fix fixture API targeting without allowing production escape; capture sanitized endpoint timings, errors, query counts/durations, pool waits and browser tasks where appropriate. Add representative owned fixtures for modules, cardinalities, roles and mixed read/write/realtime/export workloads. Use low-overhead sampling rather than logging everything.
- **Acceptance:** raw data, environment/build/fixture identity, sample counts and limitations saved; p50/p95/p99 computed appropriately; realistic budgets based on baseline variance rather than invented thresholds. Monitoring itself must not leak data or materially slow requests.
- **Impact/cost/risk:** makes optimization claims trustworthy; no direct speed gain. Existing tooling; low risk.

### A30 — Conditional reference caching

- **Priority/recommendation:** P3; only after measuring remaining query volume.
- **Implementation:** existing frontend request sharing/caching may already suffice. If not, add bounded server reuse for appropriate reference data with explicit write invalidation and scope. Never broaden this to user profiles or all business records.
- **Acceptance:** mutations become visible promptly, failed loads do not become successful-empty cache entries, permissions remain correct and benefits exceed invalidation complexity.
- **Impact/cost/risk:** probably small today. Free; stale-data risk.

### A31 — Small backend query cleanup

- **Priority/recommendation:** P3.
- **Implementation:** verify unused assigned-user lookup in brand deletion and independent order validation reads. Remove only truly unnecessary work; overlap independent reads only while preserving validation/error precedence and intended checks.
- **Acceptance:** same responses/error precedence/business effects, one fewer lookup or sequential wait where applicable; scoped query-count evidence.
- **Impact/cost/risk:** minor administrative/action benefit. Free; low-medium risk.

## 7. Recommended implementation sequence and dependencies

This sequence applies only to approved IDs; do not infer approval from ordering.

| Stage | IDs | Reason / gate |
|---|---|---|
| Baseline and small improvements | A29, A02, A06, A07, A24 | Preserve evidence, fix unnecessary work with limited scope |
| Main growth bottleneck | A01, A04, A09 | Coordinate APIs, summaries, filters, details, selection and exports |
| Rendering/freshness | A03, A05, A08 | Build on stable bounded-list contracts |
| Deployment investigation, parallel where useful | A15, A17 | Measure actual deployment before moving regions or adding compression |
| Database safety gate | A20 | Must precede approved A18/A19 or other schema/index work |
| Additional workflow efficiency | A10, A12, A13, A14, A16, A22 | Prioritize by actual frequency and measured delay |
| Current single-use correctness / scaling prerequisites | A28 | Test atomic consumption now if approved; durability/coordination before replicas |
| Growth/conditional work | A11, A18, A19, A21, A23, A25, A26, A27, A30, A31 | Implement only where evidence and approved scope justify it |

A12/A28 may require schema work and therefore an A20-compatible migration strategy even if implemented earlier for business reasons. A18 must be justified after the final query shapes from A01/A04/A09 exist. A11 must preserve whole-export semantics after pagination. A05/A08 must preserve account isolation, cancellation and authorization gates.

## 8. Existing optimizations to preserve

- Eager small login route; 18 secondary/business routes lazy loaded.
- ExcelJS/XLSX loaded on demand with shared loader/retry behavior; optional large chunks are not startup payloads.
- One application-owned socket; lifecycle cleanup, bounded recovery, revocation handling and active-page reconciliation.
- Role-aware socket payloads and account-scoped client resets with rejection of old-session responses.
- Reference/auth request sharing and successful-empty lookup caching.
- Only the visible desktop/mobile layout mounts; reduced-motion support and first-12-row animation bounds.
- Bounded customer history with independent call/service cursors, engineer scope, legacy-phone fallback, parallel reads and cancellation.
- Server-side parameterized analytics/sales aggregation and memoized sales activity index.
- Notification list capped at 50; event-driven updates; five-minute visible-only idle fallback.
- Firm search capped at 20; product bulk import uses createMany/validation/transactions.
- One injected Prisma client per server process; no per-request client construction.
- Live account validation and request-local profile reuse; no authorization cache should replace this.
- Atomic counters and bounded Serializable transaction-conflict retries; bounded typed session read recovery.
- Configurable nonoverlapping DB keepalive with zero/off support; CORS preflight cache 600 seconds; Netlify Node22 configuration.

## 9. Measurement and test workflow

### Before the first approved edit

1. Read this document, current source, applicable local guidance and the user's approval. Record IDs and any additional boundaries.
2. Inspect `git status`/diff and preserve unrelated work. Recheck packages/lockfiles and runtime versions; baseline numbers can age.
3. Select representative fixtures/workflows and capture before measurements. Use the same fixture, build mode, device/network profile and load shape after the change.
4. Identify every consumer of an endpoint/store before changing its contract. Write down cross-module/role/export/realtime dependencies.
5. Define meaningful functional and performance acceptance checks for the change. Avoid writing tests that merely mirror implementation.

### Existing commands

PowerShell may block `npm.ps1`; use `npm.cmd` without changing execution policy.

```powershell
# Run from frontend/
npm.cmd test
npm.cmd run lint
npm.cmd run build
python -u tests/performance.browser.py
python -u tests/realtime.browser.py

# Run from backend/
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
node scripts/checkMigrationHistory.mjs
```

Read browser scripts before running. `performance.browser.py` requires fixture targeting correction for the checked-in current API origin; otherwise dashboard times out. All external API traffic must remain intercepted or pointed only at an owned fixture. `realtime.browser.py` also needs current target compatibility reviewed. Do not treat a failed fixture as a measured application regression.

`npm.cmd test` skips the two opt-in real-database integration suites by default. `npm.cmd run test:isolated-db` is the existing disposable PostgreSQL harness: inspect it first, confirm its owned loopback-cluster safeguards, and note it creates schema/fixtures, rebuilds output and rewrites existing benchmark evidence. Use only when allowed by the current task, and preserve historical artifacts. Never point mutation tests at the application DATABASE_URL.

`backend/scripts/auditDatabase.mjs --summary` reads the configured database inside READ ONLY; it is not a local fixture automatically. The audit's extra read-only plan probe was `.tmp/performance-audit/database-measure.mjs`, with READ ONLY and a five-second per-statement limit. Read connection targeting before any diagnostic. Do not run unbounded EXPLAIN ANALYZE or production load tests.

### After each independently testable change

- Run focused tests, then relevant existing suites/type checks/builds. Record baseline failures rather than presenting an already-failing gate as newly passing.
- Verify affected UI/API workflows and all relevant roles; include unauthorized reads/writes and account replacement/revocation.
- Check success, failure, cancellation, retry, stale-response, disconnect/reconnect and duplicate-event behavior.
- For schema/counter/token/import work, use real isolated PostgreSQL tests for rollback, races, uniqueness and integrity.
- Repeat the same performance scenario. Record request/query count, bytes, percentile sample count, browser long tasks, errors and applicable CPU/memory scope.
- If the result is not measurable or regresses, investigate and report honestly. Fix or revert only the agent's approved change when appropriate; preserve user work.
- Do not deploy simply because local tests pass. Deployment is a separate authorized step where applicable.

### Known verification baseline

Fresh audit checks: frontend 19 tests passed; backend 37 passed and 2 integration tests skipped; backend runtime/test type checks passed; both production builds passed. Frontend lint has 56 errors and 12 warnings. Static migration history check fails. The initial sandbox backend test attempt failed in tsx account-profile lookup before assertions; a permitted outside-sandbox retry passed. That is an environment limitation, not a code failure.

No production employee-capacity claim, complete role/workflow matrix, real-world INP, sustained memory-leak conclusion or production cold-start baseline exists. Original API benchmarks were small local read workloads. Build/test durations are not user/API latency.

## 10. Business answers to retain in future reporting

| Question | Evidence-based answer |
|---|---|
| Biggest causes? | Oversized visible startup image, unnecessary repeat work, unbounded list/history growth, and a communication path needing deployed-side measurement. Current tiny SQL execution is not the main demonstrated bottleneck. |
| Biggest noticeable changes? | A02 for startup, A01/A03/A04 for growing business screens, A06/A07 for everyday interactions; A15 only if deployed evidence confirms avoidable delay. |
| Free opportunities? | Almost all code changes can use existing infrastructure. Engineering effort and hosting quotas still matter; region/plan changes need assessment. |
| Already optimized? | Section 8. Preserve these mechanisms and do not claim them as newly implemented. |
| Unnecessary now? | Redis/microservices/extra queue service, blanket business caching, ORM replacement, indiscriminate indexes and arbitrary spreadsheet rewrites. |
| Free-tier limits? | Conditional hosting suspension, database scale-to-zero, quotas and variable shared resources; actual plan not verified. Self-pings are not an availability guarantee. |
| Can consumption fall? | Yes: bounded lists, targeted updates, shared imports, fewer repeated reads/count requests and an explicit idle policy. |
| Employee capacity? | Unknown. Eight concurrent local read requests in historical tests are not eight employees or proof of a maximum. |
| Growth outlook? | Whole-list design will not remain predictably smooth; synthetic 5,000-call rendering demonstrates the issue. |
| Realistic speed? | Local login readiness around 0.2s normal/1.8s selected throttling is already possible. Production operation targets require deployed measurements; network distance/suspension remain. |
| Architectural limits? | Whole-list/history retrieval, synchronous SMTP response waiting, per-process OTP/replay state/jobs and cross-instance socket coordination. Incremental fixes can stay in the current architecture. |
| Implementation order? | Section 7, restricted to approved IDs and actual measured business priorities. |

## 11. Required final report from the implementing agent

Keep the main report business-oriented and put implementation detail in an appendix. Include these tables and explicitly distinguish measured versus estimated impact:

| Feature/operation | Before | After | Improvement | User benefit |
|---|---|---|---|---|
| Populate from comparable measurements | | | | |

| ID | Approval evidence | Change/status | Functional verification | Performance verification |
|---|---|---|---|---|
| Populate for every approved ID | | | | |

Also state identified/approved/implemented/verified/deferred counts, remaining bottlenecks, failed/skipped checks, network/query/resource reductions, capacity limits, data consistency/realtime outcomes, infrastructure costs and unresolved free-tier limitations. Do not merge "implemented" with "verified."

Technical appendix must list modified files, API/schema/index/dependency/config changes, benchmark methodology/raw artifact locations, test results, rollout prerequisites and concrete rollback instructions. Incremental changes should have independent rollback boundaries. No destructive DB rollback or blind git reset.

## 12. Suggested instruction to give the receiving agent

> Read `docs/PERFORMANCE_OPTIMIZATION_HANDOFF.md` completely, including the evidence appendix, and inspect current source before implementation. I approve only the following IDs: **[insert IDs or priority group]**. Work within those contracts, preserve all business/security/data-consistency behavior, and make incremental changes with comparable before/after measurements and relevant regression checks. Do not deploy, add paid services, perform destructive operations or expand scope without applicable authorization. Keep the approval/implementation ledger current and report implemented versus verified results separately.

Replace the bracketed scope with an actual decision. Until then, the document authorizes review/planning only.

---

## 13. Detailed audit evidence appendix

The following is the preserved audit evidence, included here so another agent does not depend on temporary files. Relative source references in the appendix are relative to the repository root. The persistent raw database evidence is [`performance-audit/database-results.json`](performance-audit/database-results.json).


### Performance audit evidence — 13 December 2026

Scope: Phase 1–3 only. No application source, dependency, configuration, infrastructure, business-data or schema changes. Production builds regenerated output; Git status/diff remained clean. New files in this directory are audit artifacts only. Three specialist read-only audits covered frontend, backend, and database/infrastructure. No production load test was run.

#### Fresh measurements

Frontend production build: Vite 7.3.8, 222 transformed modules, 9.90s. Initial JS chunk 468.16 kB raw /155.87 kB gzip; CSS48.32/8.75 kB. These are decimal kB as reported by Vite. Optional ExcelJS937.26/270.73 kB and XLSX429.19/142.94 kB are lazy loaded, not startup downloads. No arbitrary package replacement is justified by their optional chunk warning.

Existing Python Playwright laboratory, current production build, Chrome1365×900. Login has3 fresh contexts per condition. APIs are intercepted, external Google font CSS empty, external requests blocked, local static server gzips HTML/JS/CSS. Login readiness means the Sign In button is visible; not successful authentication. Slow profile:1.6Mbps download,150ms added latency,4×CPU slowdown. Scheduling noise is uncontrolled.

| Current login sample | Ready wall ms | LCP ms | CLS | Resource entries | Observed resource transfer bytes |
|---|---:|---:|---:|---:|---:|
| normal1 |245.6|224|0|6|816997|
| normal2 |191.6|200|0|6|816997|
| normal3 |201.0|188|0|6|816997|
| slow1 |2019.6|1844|0|5|173112|
| slow2 |1773.9|1620|0|5|173112|
| slow3 |1836.0|1688|0|5|173112|

Medians: normal ready201.0ms/LCP200ms; slow ready1836ms/LCP1688ms. Slow resource collection has fewer entries and must not be interpreted as a complete transfer total or a byte-saving improvement. Observations stop1.8s after readiness. Login has1 mocked rate-limit request. No page JavaScript errors in completed samples. The normal transfer includes the643585-byte deep.png logo, approximately79% of observed normal resource transfer. No optimized asset has been generated; savings remain an estimate until appearance and output bytes are verified.

The original dashboard fixture failed because it only recognizes the former Render API hostname whereas the current checked-in frontend production API origin is https://crmcheck.netlify.app/. A second run adjusted interception only in memory to recognize that origin; no file/configuration or production request changed. This mismatch is a benchmark maintenance issue, not proof of a broken deployed application. Google font CSS remains stubbed, API responses mocked, sockets disabled, calls have an artificial200ms delay.

| Synthetic calls | Ready wall ms | DOM elements | JS heap bytes | Longest browser task ms | Mounted rows |
|---|---:|---:|---:|---:|---:|
|100|1079.7|3688|8018144|53|100|
|1000|1186.7|35188|24206355|269|1000|
|5000|3041.6|175188|93805038|1236|5000|

One run/cardinality, not percentiles. Approximately7.65/23.09/89.46MiB JS heap, excluding native/browser/image memory. Dashboard CLS0.0015 in each; early heading LCP688/524/552ms does not measure table completion. All scenarios request auth/me, notifications/unread-count, calls, categories/protected and users once each.18 resource entries and842113 observed resource-transfer bytes exclude reliable accounting for mocked API bodies; identical transfer does not imply identical real API payloads. Browser task duration is not INP. Increased data size clearly increases DOM/heap/task burden, but exact speedup from any proposal is unmeasured.

Configured database was inspected only with explicit READ ONLY transactions. Existing auditDatabase.mjs:79 catalog indexes; planner estimates5 calls,5 services,7 sales entries,5 logs,5 orders,5 customers,6 users. Estimates are not exact counts or proof this database represents production scale. No personal records/password hashes were exported. Current public Call plan actually returned5 rows and sales plan7 rows.

Fresh read-only sampling: connection2061.638ms (already used database; NOT a verified cold start).30 sequential SELECT1 round trips inside one read-only transaction: p50 296.072ms, p95 698.984ms, p99 771.029ms. P99 at30 samples is exploratory and equals the maximum. Scope is this workstation→configured database, not deployed backend→database, API latency, or pure network RTT. Includes Prisma/driver overhead and scheduling. Do not promise moving a region will fix this without backend-side measurement. No concurrent DB traffic generated.

Six EXPLAIN ANALYZE SELECTs used SET LOCAL statement_timeout=5000ms inside READ ONLY; no application or database schema changes. Plans are for the current tiny dataset, not large-data performance.

| SELECT shape | Planning ms | Execution ms | Client wall ms |
|---|---:|---:|---:|
| all calls |0.054|0.030|619.010|
| actual sales aggregate builder |8.379|1.725|839.586|
| actual engineer aggregate builder |0.167|0.092|599.885|
| customer activity ordering |0.056|0.040|585.592|
| bounded history predicate |0.082|0.037|586.095|
| latest notification predicate |0.083|0.255|569.952|

History uses synthetic customerId1/phone0000000000 and notifications a deliberately nonexistent username: those plans do not represent typical result cardinalities. Full metrics and sanitized catalog definitions: database-results.json. SQL was read-only; EXPLAIN overhead and client query preparation make its wall times unsuitable for direct comparison with ordinary endpoint timing. Sequential scans on five-row tables are sensible and are not themselves a defect.

#### Existing API baseline, not rerun in this audit

docs/mvc-migration/14-local-performance-comparison.md and local-performance-results.json record two owned disposable PostgreSQL runs, totaling11520 measured reads across two code versions/two run orders.8 endpoints, concurrency1/8,3 batches×60 measurements/endpoint,16 warmups. Small fixture:102 calls,21 sales entries,62 sales logs,42 orders. Numbers below describe the current-version side of the reverse-order historical run and are medians of3 per-batch percentiles, not pooled percentiles.

| Endpoint | Concurrent requests | p50 ms | p95 ms | p99 ms | SQL/request including authentication |
|---|---:|---:|---:|---:|---:|
|auth/me|1|15.25|16.30|17.09|1|
|calls|1|15.37|17.05|20.89|2|
|customer history limit10|1|15.25|16.74|17.93|4|
|notifications|1|15.22|16.61|17.01|2|
|sales entries|1|15.20|16.43|17.23|2|
|engineer analytics|1|15.28|16.49|17.18|2|
|orders|1|15.32|17.21|18.23|4|
|brand products|1|15.42|16.67|16.96|2|
|calls|8|14.51|38.98|44.43|2|
|customer history limit10|8|8.56|18.75|64.96|4|
|notifications|8|5.36|19.20|23.01|2|
|orders|8|9.66|23.79|26.38|4|

Historical current-version CPU10.595s then9.438s across measured batches; sampled max RSS141.63/161.73MiB across two orders. The before/after CPU comparison reverses sign with run order. No architecture-caused CPU speedup/regression established. Excludes database and load generator; not peak RSS or a leak test.8 concurrent requests do not mean8 or any other number of simultaneously active employees. Mutation/socket/SMTP/mixed workloads remain outside this baseline.

#### Recommendation evidence map

IDs refer to the accompanying approval table. All source paths below are relative to the repository. Line positions can drift with future changes.

| ID | Actual evidence and implementation boundary |
|---|---|
|A01|backend/src/controllers/calls.controller.ts:32 (also DC), carryIn.controller.ts:17, customers.controller.ts:34/116, sales.controller.ts:15/34/52, orders.controller.ts:28. Frontend stores fetch whole arrays; rows mounted in CallTable.jsx:258, SalesEntryTable.jsx:64, CarryInService.jsx:952, CustomerDirectory.jsx:491, OrdersPage.jsx:463, DCPage.jsx:207. Coordinate filtering, sorting, full-data summaries, role scope, selection semantics, cursors and exports.50 rows from5000 means99% fewer initial row records, NOT99% lower page latency.|
|A02|frontend/public/deep.png643585 bytes; pages/Login.jsx:145 h-10. Optimize actual displayed dimensions and encode candidates; preserve visual quality, dimensions, transparency and branding. Other public PNGs also inspect if rendered, not blanket conversion.|
|A03|Whole-store subscriptions App.jsx:46, Dashboard.jsx:25/43–45, CallTable.jsx:27–29, SalesDashboard.jsx:55–56, OrdersPage.jsx:74–75; repeated filtering/sorting/counts Dashboard.jsx:69/171+, CallTable.jsx:48. Narrow subscriptions/profile after bounded datasets; virtualization only if large displayed windows remain necessary.|
|A04|SalesDashboard.jsx:62–63 and salesStore.js:60 load all sales logs; dates filtered locally. Backend repositories/reportQueries.ts:20–48 already uses one parameterized aggregation SQL, not a network N+1. Scope/page aggregation and preserve visited/called-by/date semantics.|
|A05|Dashboard.jsx:49–55, SalesDashboard.jsx:61–69, OrdersPage.jsx:128–134 repeat business reads on mount; business stores do not share pending identical requests. Existing reference/auth request sharing should be reused, scoped to role/account/filter; explicit invalidation/reconnect recovery needed.|
|A06|CustomerDirectory.jsx:75–78 reloads after modal close, including cancel; AddCallForm.jsx:123–136 waits500ms then reloads all calls. Patch acknowledged results and reconcile targeted data/events. Remove delay only after preserving confirmed ordering.|
|A07|AddCallForm.jsx:45–72, useCitiesAndAreas.js:26–34, CityAreaSelector.jsx:52–62, PublicSalesForm.jsx:122–143 lack complete stale-response cancellation. OrdersPage.jsx:128–134/orderStore.js:29–42 can commit older filter reads after newer ones. Firm/product lookup already has cancellation; preserve it.|
|A08|OrdersPage.jsx:421/538 and SalesDashboard.jsx:538/566 replace lists with spinner on refresh. Retain already authorized data for the same account with an explicit refreshing/stale indicator; never bypass initial auth validation or leak previous-account state.|
|A09|orders.controller.ts:42 includes every hold with each list order; sales.controller.ts:110–114 includes all detailed sales logs. List fields and bounded histories need independent contracts preserving access to older details.|
|A10|AddSalesEntryForm.jsx:168–176 sequential per-row ensureCityAndArea + addEntry; salesExcelUtil.js:126/148 repeatedly reads cities/areas. Share unique lookup resolution; controlled batches and per-row outcomes. Current existing-location paths approximately3 HTTP calls/row, more on creation; bound concurrency, retain unique constraints/validation. Product imports already use createMany and should not be rewritten.|
|A11|excelExport.js writeBuffer/row loops and salesExcelUtil.js:220–245 parse workbook on browser thread. Lazy spreadsheet imports already implemented. Workers/chunked generation only for measured large-file blocking; explicit full exports must remain distinct from page loading. No queue/service justified yet.|
|A12|calls.controller.ts:526 and carryIn.controller.ts:353 await deletion mail; integrations/email.ts has10s SMTP connection/greeting/socket timeouts (not a promise of exactly10s total delay). Durable post-commit delivery/retry/outbox needed before responding early. Schema approval required for a new outbox.|
|A13|services/interactions.ts:5–14/19–28 touches customer via upsert then insert then counter update. Combining counter change with upsert could reduce3→2 logical ORM operations, not necessarily SQL statements. Test new/existing customer behavior, concurrent writes, rollback and counters; keep Serializable guards.|
|A14|server.ts:41–45 awaits connection, user.count and notification deletion before listen. Keep DB readiness, defer optional diagnostics/retention; do not start serving unavailable dependencies.|
|A15|Fresh workstation DB round trips are hundreds of ms while SQL execution is tiny. Deployed backend/DB regions and plan unverified; no backend infrastructure manifest found. Singleton Prisma exists; do not claim pooling absent. URL may supply pool limits. Confirm deployed runtime targets, regions, direct vs pooled endpoint and pool waits before changing anything. Checked-in frontend production API origin is a Netlify hostname; checked-in config has SPA fallback but no API proxy. Verify deployment environment/proxy override; do not infer live failure.|
|A16|config/database.ts:8–30 legacy withRetry uses2s then4s sleeps and broad message matching; auth.controller.ts login and health use it. config/databaseConnection.ts already has typed bounded read retries. Never automatically retry uncertain writes.|
|A17|middleware/http.ts:7–14 has no application compression; edge compression unverified. Root Netlify config Node22/build/publish and frontend SPA redirects do not prove deployed cache headers. Verify Content-Encoding, Vary, HTML revalidation and hashed-asset caching first. Sensitive APIs already private,no-store; keep that.|
|A18|Actual catalog confirms Call/CarryInService customerId indexes absent; customerHistory.ts:33–42 ORs customer link/legacy fallback. Notification has(userId,isRead), not latest-order/retention coverage. Customer activity order unindexed. Evaluate(customerId,id), fallback strategy,(userId,createdAt), retention(createdAt), directory(activity,id) and substring search plans only at representative scale; current SQL already fast.|
|A19|Actual catalog confirms redundant unique+nonunique indexes for City.name/Brand.name/Location.name/SalesEntry.gstNo/PublicAccessToken.token. BrandProduct brandName index overlaps prefix of unique(brandName,code). Review usage/dependencies before removing; preserve all constraints.|
|A20|Fresh static checkMigrationHistory.mjs fails on references before creates, out-of-directory SQL, and missing CREATEs for most current models. Live catalog also has OtpToken outside current Prisma models. Reconcile actual deployed schema/applied records and migration baseline, using disposable verification. No live migration applied, no historical migration edited. Reliability prerequisite for index/schema/environment moves.|
|A21|locations.controller.ts:82–103 reads matching orders and awaits each update+event. Preserve exact comma-separated location semantics with bounded batches/set-based transformation and authorized compact events. No concurrency without semantic/transaction tests.|
|A22|NotificationBell.jsx:24–29/121–143 reads unread count on events/focus/visibility/reconnect; useSocket.js:202–205 can overlap recovery. Coalesce pending/burst count reads while retaining server-authoritative totals; do not restore aggressive polling.|
|A23|sockets/publisher.ts:6–13 scans sockets per event; calls.controller.ts:433 repeats notification publication per recipient. Authenticated user rooms may reduce fanout from recipient×socket scans. Role/change/removal/expiry semantics must remain. Introduce broad room topology only if socket profiling justifies it; replicas additionally require coordinated delivery.|
|A24|Login.jsx:44–46/67–73 fetches device/action status after username pauses although username argument unused. Restrict redundant status reads and clean timer; preserve initial/expiry reads and server-enforced progressive login limits. No reduction of bcrypt cost/security.|
|A25|frontend/index.html:8–10 loads external Google Inter stylesheet with5 weights; font stack prefers system fonts on some platforms. Measure actual usage; self-host/subset only used font variants or retain system font after appearance approval. Existing browser lab stubs the stylesheet, so no measured external-font gain.|
|A26|Dashboard.jsx:6+, SalesDashboard.jsx:6–14, OrdersPage.jsx:6–15 eagerly import route-specific modals. Built route JS approx82/100/73kB raw respectively. Optional further splitting may reduce first route load but adds click-time requests. Already lazy route/Excel splitting is effective.|
|A27|jobs/keepAliveConfig.ts default240000ms; jobs/index.ts:21–31 SELECT1.360 scheduled DB probes/day/process when continuously running, excluding retries/other cleanup.0 already disables safely and probes do not overlap. Do not disable blindly: compute quota versus first-use latency tradeoff; process self-ping cannot wake a stopped host.|
|A28|app.ts per-instance Map/Set for OTP/replay state; share.controller.ts check→create→mark permits concurrent submissions through precheck; jobs/index.ts:46–49 clears used-token Set above1000. Durable atomic consumption and persistent OTP state can use PostgreSQL, no new service required. Current single-instance race and restart behavior warrant correctness tests now; coordinate jobs/socket delivery before replicas.|
|A29|Existing tests/benchmark harness provide useful local foundation; HTTP middleware/database client lack production latency/query/pool measurements. Add sampled timings/error rates/query counts without SQL values, then representative isolated read/write/socket/export/multi-role workloads at larger cardinalities. Instrumentation is an enabler, not an optimization. Fix fixture hostname targeting so tests never escape mocks.|
|A30|Reference controller/brands/locations query DB per incoming API request. Frontend caches/deduplicates reference reads already. Consider bounded invalidated server cache only if measured repeat query volume remains material. No global user/authorization/business cache.|
|A31|orders.controller.ts:71/74 independent brand/customer validation reads sequential; brands.controller.ts unused assignedUsers lookup on deletion. Minor safe query cleanup/concurrency candidate after preserving validation error precedence and intended checks.|

#### Already effective; preserve

One application-owned socket with cleanup/bounded retry/reconnect reconciliation; protected role-scoped delivery; one injected Prisma client;18 lazy business/secondary routes; eager small login route; lazy ExcelJS/XLSX; reference request coalescing and successful-empty caching; account-scoped reset/late-response rejection; bounded independent customer history cursors/parallel reads; server-side parameterized report aggregation; memoized sales activity index; notifications capped50, event updates,5-minute visible-only idle fallback; firm search capped20; product bulk createMany; only visible responsive layout mounts; reduced-motion/capped12-row animations and native modal scroll locking; request-local auth profile reuse; bounded Serializable transactions/conflict retries; typed session read retries; CORS preflight600s; Node22 deployment configuration. No evidence justifies removing these mechanisms or introducing Redis/microservices.

#### Fresh checks and limitations

- Frontend tests19 passed; production build passed. Full lint56 errors/12 warnings, existing unused bindings/empty catches/hook dependencies, not a measured source of current slowness.
- Backend application/test type checks passed; production build passed; tests37 passed/2 integration tests skipped. Initial sandbox run failed in tsx Windows account lookup before assertions; permitted outside-sandbox retry passed. Integration tests remained disabled; no app DB writes performed.
- Migration static check failed as above; not a newly introduced change.
- Browser login6 completed samples and adjusted dashboard3 completed samples. Original dashboard scenario timed out due stale fixture hostname and is not counted as successful.
- Read-only inventory initially could not initialize inside sandbox; permitted read-only retry succeeded. Read-only plan/round-trip probe also succeeded. No production endpoint was load tested or login attempted. A web-tool attempt to open the configured public /live URL was inaccessible; no inference of service availability is made.
- No production authenticated endpoint p50/p95/p99, deployed DB roundtrip, field LCP/INP/CLS, real login completion, route navigation timing, sustained employee capacity, write contention, socket/SMTP load, long-duration memory leak, deployed cold start, actual regions/plan, CDN compression/cache headers or complete real API payload baseline established. These require the intended deployment plus a representative safe staging fixture/account/telemetry. Do not substitute local lab numbers.
- No heap snapshot proves a memory leak; timers/listeners mostly have cleanup. Do not add generalized memoization/cache/worker layers without observed work.
- No P0 current performance incident is established by available evidence. P1 growth/reliability work is warranted; actual employee SLA/capacity remains unknown.

#### Infrastructure references verified during audit

Render free web services sleep after15 idle minutes; wake can take about1minute. Actual deployment plan unverified: https://render.com/docs/free . Neon scale-to-zero/connection-pooling behavior: https://neon.com/docs/introduction/scale-to-zero and https://neon.com/docs/connect/connection-pooling . These are conditional provider constraints, not measured hosting incidents here. Keeping a service awake trades usage for latency and cannot guarantee free-tier availability.

#### Approval and future validation

31 recommendation IDs; none implemented in this audit. Suggested order: A29 baseline/fixture correctness + A02 low-risk asset work; A06/A07/A24 targeted unnecessary-work fixes; A01/A04/A09 coordinated bounded loading; A03/A05/A08 presentation/freshness; A15 deployment-side investigation; A20 before any approved schema/index work; A12/A13/A14/A16/A22 as relevant; A28 durable single-use correctness before replicas; remaining items based on measured workloads.

Future acceptance: same filters/counters/export/selection semantics, role scopes, auth/revocation, atomic writes and real-time reconciliation; compare the same fixture/build/network/device at multiple sizes. Capture byte/query/request deltas and latency distributions, not only code differences. Only approved changes may proceed. No rollback needed for application or database: nothing changed. Audit artifacts can be retained for review; no deployment was triggered.

