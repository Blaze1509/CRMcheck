# Tutu Futu CRM — Production readiness roadmap

Status: **approved by the owner on 2026-12-12**, with these standing instructions: do not modify the backend while the MVC migration is completed on another machine; keep Render, Neon and Netlify for now; defer hosting purchases and any AWS move until the MVC code is merged and verified; every code, schema, dependency, deployment or production change still needs its own approval. Update the task tracker after each completed task.

## Task tracker

Statuses: **Done** · **Approved** (may proceed) · **Pending approval** · **Blocked** (waiting on a named dependency) · **Deferred** (owner decision).

| ID | Task | Status | Updated | Notes / next step |
|---|---|---|---|---|
| T-01 | Save roadmap and add this tracker | Done | 2026-12-12 | This document |
| T-02 | Pre-MVC backend contract snapshot | Done | 2026-12-12 | [contracts/pre-mvc-contract.md](contracts/pre-mvc-contract.md); JSON and generators in `.claude/contracts/` (114 routes, 38 events, 5 jobs, 33 response shapes) |
| T-03 | Claude skills (10) and agents (5) | Done, verified after restart | 2026-12-12 | 14 skills, 8 agents, 9 plugins discovered; the 5 new agents each passed a small real task; no duplicates; security config byte-identical to the last backup, guard tests 66/66. Usage guide: [claude-workflow.md](claude-workflow.md) |
| T-04 | Measurement harness readiness fix + reliable Singapore baseline (run 3, genuine cold start) | Done | 2026-12-12 | [performance/history.md](performance/history.md) |
| T-05 | Dependency review | Done | 2026-12-12 | Backend: `qs` (non-breaking fix); `prisma`/`@prisma/config` chain and `nodemailer` need major upgrades. Frontend: `xlsx` no fix; `exceljs` transitive advisories (browser-only use). Local `node_modules` older than the `90a0224` lockfile (approved `npm ci` needed) |
| P0.1 | Report regression (42P01) | **Blocked** (owner diagnostics) | 2026-12-12 | Both endpoints currently passing (owner). **Root cause unconfirmed**: no database setting is changed on a suspected cause alone, only after the read-only diagnostics establish it. Permanent fix kept as post-MVC task PM-1 |
| P0.2 | MVC functional equivalence | **Done** (local, 2026-12-16) | 2026-12-16 | 114/114 routes and guards match 90a0224; 21 reviewed handler changes; 0 unexplained; events/jobs reconciled. [post-mvc-verification.md](contracts/post-mvc-verification.md). Verdict **CONDITIONAL PASS** (conditions C1–C8) |
| P0.3 | Authentication/authorization fixes | **Pending approval** (unblocked) | 2026-12-16 | Still open, pre-existing: SEC-02 limiter key/trust proxy/fail-open, SEC-03 raw-secret fallback, SEC-05 special-admin fallback, SEC-06 dev-secret outside production, SEC-08 DEFAULTSECRET; SEC-04 role scope needs owner decisions. Already fixed in 90a0224: share JWT as auth, socket auth, credentialStamp, login plaintext fallback |
| P0.4 | OTP and error-detail leaks | **Pending approval** (unblocked) | 2026-12-16 | SEC-01 (OTP in response/logs, no verify limit, Math.random) and SEC-07 (67 `String(err)`), both confirmed in code |
| P0.5 | Role and permission verification (9 roles) | Blocked (owner: 5 staging accounts invalid) | 2026-12-12 | — |
| P0.6 | Always-on hosting | Deferred | 2026-12-12 | Owner: keep current hosting until MVC is verified |
| P0.7–P0.10 | Backups, monitoring, regression gate, physical devices | Pending approval | 2026-12-12 | — |
| P0.11 | Production deploy of current code | Blocked (P0.1–P0.10) | 2026-12-12 | — |
| P1-FE | Frontend: asset caching, user-list cache, carry-in duplicate, login-page checks | Done locally, **uncommitted** (commit and staging deploy need approval) | 2026-12-12 | See [P1-FE implementation record](#p1-fe-implementation-record-2026-12-12). Not yet benchmarked: no deployed improvement is claimed |
| P1-BE | Backend P1 items (compression, `/orders` query, pagination, indexes, raw SQL qualification) | Blocked (MVC push) | 2026-12-12 | — |
| DEP-1 | `npm ci` to resync local `node_modules` with the lockfile | Done (frontend) | 2026-12-12 | 406 packages; `package-lock.json`/`package.json` hashes unchanged. The reported lockfile modification is `stash@{0}` (on `2648b91`), not the working tree: npm's `dev` → `devOptional` flag for `@types/react`, not needed; stash left untouched |
| INF-1 | Hosting benchmark and final platform choice | Deferred | 2026-12-12 | After MVC verification, with identical code and data |
| PM-1 | Permanent raw SQL schema-resolution fix (schema-qualify the 3 raw queries: `reportQueries.ts` ×2, `PUT /sales-entries/:id`) | Blocked (MVC push) | 2026-12-12 | Post-MVC; independent of whatever P0.1's diagnostics find |
| P1-FE-M | Measure P1-FE on staging (`/staging-check perf`) against run 3 | Pending approval (needs staging deploy) | 2026-12-12 | Request counts and repeat-visit asset revalidations; see the implementation record |
| FINAL | Final post-MVC audit + Phase 1 integrity fixes | **Done locally**, checkpoint commit on `mvc` (not pushed) | 2026-12-16 | [post-mvc-verification.md](contracts/post-mvc-verification.md): concurrency fix (same-phone 80/80), atomic location deactivation, `.gitignore` (migrations now tracked). Next: approvals for C1–C8 |
| PERF | Performance programme A01–A31 ([handoff](PERFORMANCE_OPTIMIZATION_HANDOFF.md), [tracker](performance-implementation.md)) | **Done locally** (deployed validation pending) | 2026-12-16 | 25 implemented/verified/measured-no-change, 6 deferred with triggers (A19, A21, A25, A26, A27, A30). Committed locally on `mvc`; staging deploy + `/staging-check perf` need approval |

Nothing in sections 2–8 is implemented unless the tracker says Done.

Labels: **[V]** verified by measurement or code · **[E]** estimate · **[A]** untested assumption.
Prices were checked on 2026-12-12 on official pages unless marked *aggregator* (third-party price index; confirm in the AWS Pricing Calculator). INR at ₹93 per USD. Indian GST of 18% on cloud services is added where shown [E: confirm with your accountant].

Related documents: [environments.md](environments.md) (verified deployments), [performance/history.md](performance/history.md) (all benchmark runs), [performance/workflow.md](performance/workflow.md) (measurement process), [security-and-tech-debt.md](security-and-tech-debt.md), [open-questions.md](open-questions.md), [runtime-behavior.md](runtime-behavior.md).

---

## P1-FE implementation record (2026-12-12)

Four independent, frontend-only changes on `newui` (uncommitted). No backend, `netlify.toml`, dependency or lockfile changes. Role lists are unchanged (the `/users` role list was only moved into a constant). Each change can be reverted on its own.

| # | Change | Files | Acceptance criteria | Verified locally | Rollback |
|---|---|---|---|---|---|
| FE-1 | **Static asset caching.** A build-only Vite plugin writes `dist/_headers` with `Cache-Control: public, max-age=31536000, immutable` for each content-hashed file Vite emitted under `assets/`, listed by exact path. There is no `/assets/*` wildcard, so a missing (stale) asset that falls through the SPA rewrite to `index.html` never gets the header. `index.html`, `_redirects` and the unhashed `public/*.png` keep Netlify's default (`max-age=0, must-revalidate`). Output names are Vite's defaults, stated explicitly. The build fails if `public/_headers` is ever added (it would be overwritten). | `frontend/vite.config.js`, `frontend/scripts/immutableAssetHeaders.js` (new), `frontend/tests/immutableAssetHeaders.test.js` (new) | 1. Every `/assets/<name>-<hash>.<ext>` response has the immutable header. 2. `/`, `/index.html`, `/login`, `/logo.png` and `/assets/does-not-exist.js` do **not**. 3. A repeat visit makes 0 revalidation requests for `/assets/*`. 4. After a new deploy, the browser loads the new hashes. | `_headers` lists 31 rules, exactly the 31 files in `dist/assets`; no `index.html`, `.png` or `*` entries; hashes identical to the pre-change build; 3 unit tests | Revert the plugin line in `vite.config.js` (or both files) and redeploy. Browsers keep already-cached hashed files, which is harmless because new deploys use new names. |
| FE-2 | **Session-scoped `/users` cache.** Uses the existing `createReferenceLoader`, which gains a generation-guarded `invalidate()`. The session key is the session epoch plus the token, so login, logout, forced logout (`force_logout`, `user_deleted`, 401 `Invalid token`) and an account switch each start a new session. The cache is invalidated by `user_created/updated/deleted_broadcast` (these still patch the list immediately), by `brand_deleted` (the backend clears `brandName` without a `user_*` event), by a socket reconnect (before pages refresh) and by the store's own create, update and delete calls. Role Management (the `/users` page) always force-loads on entry. Only `HOST, ADMIN, SALES_ADMIN, ACCOUNTANT` request the list, as before. Failures are not cached, and concurrent callers share one request. | `store/authStore.js`, `utils/sharedRequests.js`, `hooks/useSocket.js`, `pages/UserManagement.jsx`, `tests/sharedRequests.test.js` | 1. One `/users` request per session across Dashboard, Orders, Sales Dashboard and Add Order. 2. Role Management loads fresh on each visit. 3. After logout or an account switch, the new session fetches its own list; roles without access make 0 requests and hold no list. 4. A `user_*` or `brand_deleted` event, or a reconnect, makes the next read refetch. 5. A failed fetch is retried on the next read. | Browser run on the production bundle with a mocked API: HOST through Dashboard, Carry-in, Orders, Sales Dashboard and Dashboard again made **1** `/users` call (before: one per page visit). ENGINEER after logout and login: 0. HOST again: a new request. 7 new unit tests (invalidate, stale in-flight responses, invalidation during the only load, new session, roles without access) | Revert the five files. No stored data or schema involved. |
| FE-3 | **Carry-in duplicate request.** `services.length === 0` was used to mean "not loaded". When categories arrived first, the effect re-ran and requested `/carry-in-services` a second time. The same check also misjudged an account with no services, and an account that received a `service_created` event before its first visit (that one showed only the new service). Now an explicit `loaded` flag is set only on success and cleared by the existing session reset, the services and categories effects are separate, and a response from a previous session is discarded. | `store/carryInServiceStore.js`, `pages/CarryInService.jsx` | 1. One `/carry-in-services` request on the first visit in a session, including for an empty list. 2. A revisit uses the socket-maintained list, as before. 3. After an account switch, the new account fetches its own list and never shows the previous one. 4. A failed request is retried on the next visit or reconnect. | Mocked browser run with services slower than categories (the race): **1** request; revisit: 0. ENGINEER after the switch: 1 new request, HOST's row not shown | Revert both files. |
| FE-4 | **Login-page status checks.** `/auth/rate-limit-status` (the request has no username and is looked up per device) ran on page load **and** 400 ms after each typing pause. It now runs on page load and when a lockout countdown ends. `POST /auth/login` still enforces the limit on every attempt, and the lockout display and countdown are unchanged. | `pages/Login.jsx` | 1. Exactly 1 status request on page load, 0 while typing. 2. A lockout is still shown after the server locks the device. 3. A failed status check does not block login. | Mocked browser run: 1 after page load, still 1 after four typing pauses | Revert `Login.jsx`. |

**Checks run (2026-12-12):**
- Frontend unit tests: 27/27 pass (19 before).
- Backend unit tests: 21 pass, 1 skipped (unchanged; no backend edits).
- Frontend build: passes.
- ESLint: 0 problems in every changed file, before and after. The full `npm run lint` reports 68 pre-existing problems in other files.
- Browser checks: run on a local production-build copy with `VITE_API_URL` pointed at a non-existent host. Playwright mocks answered every API call. **Staging and production were not contacted.**

**Expected effect (estimates, not measured):**
- Fewer requests per session:
  - `/users`: from one per page visit to one per session for the four roles that can read it.
  - `/carry-in-services`: one per first visit instead of up to two.
  - Login page: one status check instead of one plus one per typing pause.
- On repeat visits, no revalidation round trips for the 31 hashed assets.

The user-visible gain is probably small, from tens to a few hundred ms on a warm repeat visit, because these requests are mostly off the critical path. No improvement will be claimed until `/staging-check perf` compares against run 3 (task P1-FE-M).

**Remaining risks:**
1. Netlify's handling of `_headers` is verified only from the generated file. Confirm on staging with `curl -I` on a hashed asset, `/` and `/assets/does-not-exist.js`.
2. Socket-reconnect invalidation and the `brand_deleted` path are covered by unit tests and code review, not by a live socket test.
3. Pages other than Dashboard and Role Management still have no reconnect refresh for the user list (unchanged behaviour). They refetch on the next visit after an invalidation.
4. Five of the nine roles still cannot be tested on staging (P0.5).

---

## 1. Where the project stands

| Area | Status |
|---|---|
| Staging speed (warm) | **Good enough [V].** Database round trip 2–4 ms; login 0.86–1.04 s; Chrome desktop dashboard 1.48–1.82 s. iPhone/iPad simulation (WebKit) 2.2–4.6 s. |
| Staging cold start | **Not acceptable [V].** About 24 s to dashboard after 15 minutes idle (Render Free wake-up). |
| Reports | **Passing again (owner, 2026-12-12); cause unconfirmed.** `/sales-entries` and `/analytics/engineers` failed with PostgreSQL error `42P01` in runs 2–3. Their raw SQL (and a third raw query, editing a sales entry) uses unqualified table names that resolve through `search_path` [V by code]; whether that caused the failures is **not established**. |
| Security | **Not ready to sell [V].** Plaintext fallback in `verify-secret`; default `'dev-secret'` token secret; client-controlled rate-limit key; OTPs returned in responses and written to logs; about 68 places that return raw error details. |
| Testing | Unit tests: frontend 27/27, backend 21 pass + 1 skipped (database test, opt-in) [V, 2026-12-12]. No integration tests, end-to-end tests, CI, physical-device tests, and 5 of the 9 roles are untested (invalid staging accounts). |
| Production | Appears to run code from about January 2026 [V for `deploy-call-1.onrender.com`; not confirmed as the live backend]. No backups or monitoring confirmed. |
| Backend | An MVC migration is in progress on another machine. Backend code fixes wait for it to avoid conflicts. |

### Benchmark history (staging, from [performance/history.md](performance/history.md))

| Measurement | Run 1 (Frankfurt DB) | Run 3 (Singapore DB) | Change |
|---|---|---|---|
| Database round trip (`SELECT 1`) | 159 ms | 2–4 ms | −99% |
| Warm login API (Chrome) | ~1.6 s | 0.86–1.04 s | about −40% |
| Warm "Sign In" → dashboard (Chrome desktop) | 3.3 s | 1.48–1.82 s | about −50% |
| `GET /orders` | 1,143 ms | 214 ms (run 2) | −81% |
| Cold "Sign In" → dashboard | 22.8 s | 24.0 s | unchanged (Render wake-up) |

Limits: simulations only (Windows WebKit build, not real Safari; device emulation covers screen, touch and user agent, not device CPU or mobile radio); synthetic data is tiny (~1 KB per list).

---

## 2. Hosting: recommendation and the AWS decision

Complete monthly setups **per customer deployment**. All keep Netlify for the frontend: the Netlify "Ohio" setting applies only to serverless functions; static assets are served from Netlify's global CDN [V, Netlify docs].

| Setup | Components | USD/month | With 18% GST | INR/month | Cold start | Ops effort |
|---|---|---|---|---|---|---|
| **A. Affordable commercial** | Render Starter, Singapore ($7, under 1 CPU, 512 MB) + Neon Launch, Singapore (~$6 if it sleeps overnight, ~$19 always-on at 0.25 compute units) | $13–27 [E] | $15–32 | ₹1,400–3,000 | None | Low |
| **B. Balanced (recommended)** | Render Standard, Singapore ($25, 1 CPU, 2 GB) + Neon Launch, Singapore (7-day point-in-time restore) | ~$45 [E] | ~$53 | ~₹4,900 | None | Low |
| C. AWS Mumbai, simple | Lightsail 2 GB server ($12) + Lightsail managed PostgreSQL 1 GB ($15; $30 with high-availability standby) | $27–42 | $32–50 | ₹3,000–4,600 | None | **Medium:** you run OS patching, HTTPS, process manager, deployments |
| D. AWS Mumbai, standard | EC2 t4g.small (~$8 *aggregator*) + public IPv4 ($3.65) + disk (~$2) + RDS db.t4g.micro (~$15 *aggregator*) + 20 GB gp3 ($2.30); a load balancer adds about $20 | $31–51 [E] | $37–60 | ₹3,400–5,600 | None | Medium–high |
| E. Long-term, many customers | One AWS Mumbai server running several customer backends + one RDS instance holding several customer databases (point-in-time recovery, optional standby) | ~$6–10 per customer at 10 customers [E] | — | ₹650–1,100 per customer | None | Medium–high (automation needed) |

### Price inputs

| Item | Price | Source |
|---|---|---|
| Render Starter / Standard / Pro | $7 / $25 / $85 per month (Starter under 1 CPU 512 MB; Standard 1 CPU 2 GB; Pro 2 CPU 4 GB) | Render pricing |
| Render Free | 0.1 CPU, 512 MB, sleeps after 15 min without HTTP or WebSocket traffic, ~1 min documented wake-up (24 s measured) | Render docs, [V] |
| Neon Launch | $0.106 per compute-unit-hour, $0.35 per GB-month, 7-day restore; Free: 100 CU-hours, sleeps after 5 min, cannot be disabled | Neon pricing |
| Supabase Pro | $25/month including Micro compute (1 GB); Mumbai region available | Supabase pricing |
| Railway Hobby / Pro | $5 / $20 per month including the same amount of usage; ~$20 per vCPU-month, ~$10 per GB-month; Singapore, no India | Railway docs |
| Fly.io shared-cpu-1x 1 GB | $6.70 (Ashburn), $8.50 (Singapore); no India region | Fly.io docs |
| DigitalOcean | Droplets from $4; managed PostgreSQL from $15.15; App Platform $5/$12 but **not in Bangalore** (Singapore yes) | DigitalOcean pricing and regional availability |
| AWS Lightsail | Servers $5 (0.5 GB) / $7 (1 GB) / $12 (2 GB) / $24 (4 GB); managed DB $15 (1 GB) / $30 (2 GB), high availability double | Lightsail pricing |
| AWS EC2 t4g.micro / t4g.small, Mumbai | ~$0.0056 / ~$0.0112 per hour | *aggregator* |
| AWS RDS PostgreSQL db.t4g.micro / small, Mumbai | ~$0.021 per hour (~$15/month) / ~$31 per month; gp3 ~$0.115 per GB-month | *aggregator* |
| AWS Application Load Balancer | $0.0225 per hour + $0.008 per LCU-hour (N. Virginia) | ELB pricing |
| AWS public IPv4 | $0.005 per hour per address | VPC pricing |
| AWS Fargate (N. Virginia, x86) | $0.040478 per vCPU-hour, $0.004446 per GB-hour; minimum 0.25 vCPU | Fargate pricing |

### Not shortlisted
- **AWS Fargate:** minimum 0.25 vCPU plus about $16 for the required load balancer; too much cost and complexity at this size.
- **Elastic Beanstalk:** EC2 plus a load balancer underneath; covered by setup D.
- **Railway Pro:** Singapore only and comparable to Render; migrating gains nothing.
- **DigitalOcean App Platform:** not available in Bangalore.
- **Fly.io:** fine, but no advantage over Render.
- **Google Cloud / Azure:** no edge over AWS Mumbai for this project.

### Is AWS worth it over paid Render? Not now.
AWS Mumbai has three real advantages:
1. Shorter distance to Indian users, probably 50–90 ms saved per request [E, unmeasured]. The dashboard makes about 5 waves of requests, so roughly 0.2–0.4 s.
2. Data stays in India. Neon has no India region [V]; this may matter to Indian business customers under the DPDP Act (open question 13).
3. Lower cost per customer once several customers share infrastructure (setup E).

The costs: moving off Neon (no Mumbai region) and taking on server operations.

**Decision rule:** go to production on setup A or B now, then run the benchmark in section 3. Move to AWS Mumbai only if one of these holds:
- It is at least 25% faster at the median from real Indian clients.
- There are 5–8 or more customers, where shared hosting saves 40% or more.
- A customer requires data to stay in India.

---

## 3. Hosting benchmark plan (needs approval and about $20 for one week)

- **Candidates:**
  - B: Render Standard Singapore + Neon Launch Singapore.
  - C: Lightsail 2 GB + Lightsail managed database, both Mumbai.
  - D: EC2 + RDS Mumbai, only if C looks promising.
- **Controls:**
  - Same application commit (after the MVC merge) and same schema.
  - Same synthetic data at 5,000 rows per main business table.
  - Backend and database in the same region for each candidate.
  - Same client location and network conditions; 5 repeats per profile at 3 different times of day.
- **Measured:**
  - The existing browser suite (`.claude/perf/journey.cjs`): login, dashboard, pages, sockets, all browsers and device simulations.
  - A load tool (k6 or similar; installing it needs approval) at 1 / 5 / 10 / 20 / 50 virtual users, 10 minutes each.
  - Socket.IO: 50 connected clients, events delivered vs events sent.
  - CPU and memory from provider dashboards; error rates; cost per customer deployment.
- **Physical devices:** at least one iPhone, one iPad and one Android phone on Indian mobile networks, timed with a stopwatch protocol plus Safari Web Inspector, recorded separately as physical-device results.
- **Rule:** never against production; synthetic data only; all resources deleted after the trial (with approval).

---

## 4. Verification before and after the MVC migration

### Now (no backend code changes)
1. Diagnose the reports with the read-only checks below. **Owner decision 2026-12-12:** the endpoints pass again, the root cause stays recorded as unconfirmed, and no database setting is changed on a suspected cause alone; the table's fixes apply only once the diagnostics establish the finding:
   - Read-only checks in the Neon SQL Editor (Singapore project):
     ```sql
     SHOW search_path;
     SELECT table_schema, table_name FROM information_schema.tables
      WHERE table_name IN ('User','SalesEntry','SalesLog','Call') ORDER BY 1,2;
     SELECT r.rolname, s.setconfig FROM pg_db_role_setting s LEFT JOIN pg_roles r ON r.oid = s.setrole;
     ```
   - In Render → Environment, note only whether `DATABASE_URL` contains `schema=` (and its value) and whether the host contains `-pooler`. Do not share the full URL.
   - Then, depending on the result:

     | Finding | Immediate fix (database setting) | Permanent fix (code, after MVC) |
     |---|---|---|
     | Tables are in a schema other than `public` | `ALTER ROLE <app_role> SET search_path TO "<schema>", public;` then restart the Render service | Schema-qualify the 3 raw queries with the same schema Prisma uses |
     | Tables are in `public`, but the role or database overrides `search_path` | `ALTER ROLE <app_role> RESET search_path;` (or `ALTER DATABASE … RESET search_path;`), then restart | Same |

   - Verify: both endpoints return 200 in 5 sequential calls and 5 rounds of 3 parallel calls.
   - Do **not** add `pgbouncer=true`: error 42P01 is not a prepared-statement problem.
2. Create a **contract snapshot** of today's backend (read-only): every route's method, path, role guard and emitted Socket.IO event, plus the JSON key structure (keys only, no data) of read endpoints on staging.
3. Keep run 3 of the browser suite as the performance reference.

### After the MVC code is pushed
> **2026-12-16:** items 1–3 done locally ([post-mvc-verification.md](contracts/post-mvc-verification.md)); item 4 (browser suite on staging vs run 3) and item 5 (9 roles) need a staging deploy and fixed staging accounts.

1. The contract diff shows no unexplained route, guard, event or response-shape changes.
2. `rbac-auditor` passes on the diff.
3. Typecheck and the 40 unit tests pass.
4. The browser suite is within ±10% of run 3.
5. All 9 roles are tested once their staging accounts are fixed.

Only then do backend optimizations and security fixes begin.

---

## 5. Roadmap

Every task is verified on staging first. Rollback = redeploy the previous commit or revert the setting. **Pending MVC** = needs the new code layout first.

### P0 — before commercial release

| # | Task | Evidence → fix | Affected code / infra | Depends on | Effort / cost | Risk | Done when |
|---|---|---|---|---|---|---|---|
| 0.1 | Report regression | 42P01 [V] → database `search_path` setting now; schema-qualify the 3 raw queries later (**pending MVC**) | Neon role setting; later `reportQueries.ts`, `PUT /sales-entries/:id` | Owner's read-only checks | 15 min; code fix ~1 h | Low | Both reports return 200 in 5 sequential and 5 parallel rounds |
| 0.2 | MVC functional equivalence | Upcoming rewrite → contract snapshot + diff (section 4) | Whole backend | MVC push | ~0.5 day | — | Zero unexplained route, guard or event changes |
| 0.3 | Authentication and authorization fixes (**pending MVC**) | Plaintext fallback, `'dev-secret'` fallback, spoofable rate-limit key [V] → remove fallback; refuse to start without a real secret; key the limiter on account + server-seen IP | Auth routes, rate limiter, startup | 0.2 | ~1 day | Medium (login behaviour) | Security tests pass; lockout cannot be avoided by changing headers |
| 0.4 | OTP and error leaks (**pending MVC**) | OTP in response and logs; ~68 `String(err)` responses [V] → generic 500 messages; never log or return OTPs | Auth OTP routes, all error handlers | 0.2 | ~0.5 day | Low | A code search finds no OTP or error-detail leaks; tests pass |
| 0.5 | Role and permission verification | 5 roles unverified [V] → fix staging accounts; run `rbac-auditor` and all role journeys | Staging accounts | Owner | ~0.5 day | — | All 9 roles pass the login and page-access matrix |
| 0.6 | Always-on hosting | 24 s cold start [V] → setup A or B for production; Render Starter for staging | Render plan | Approval | 1 h; $7–45/month | Low | Cold dashboard ≤ 3 s after 1 h idle |
| 0.7 | Backup and recovery | None confirmed → Neon Launch point-in-time restore + a monthly test restore into a branch | Neon plan | 0.6 | 2 h; included | Low | A restore drill is documented and timed |
| 0.8 | Monitoring and error tracking | None → uptime check on `/health` + a free error-tracking tier (verify limits) | Monitoring service; small backend hook (pending MVC) | — | 2–4 h; $0 | Low | An alert fires within 5 min of a test outage |
| 0.9 | Regression gate | No CI → `/verify` + unit tests on every merge (manual until P2) | Process | — | 1 h | — | Every release has a recorded verify result |
| 0.10 | Physical Apple and Android testing | Simulations only → iPhone, iPad and Android on 4G | Devices | 0.6 | 0.5 day | — | Section 6 targets met on real devices |
| 0.11 | Production deploy of current code | Live backend appears months old [V-partial] → staged release after 0.1–0.10 | Production Render, Netlify, Neon | 0.1–0.10 | 0.5 day | **High** (schema drift): rehearse on a copy of the production schema first | Production fingerprint equals the release commit |

### P1 — high-impact optimizations

| Task | Evidence | Fix | Affected | Effort | Risk | Done when |
|---|---|---|---|---|---|---|
| Static asset caching (**done locally, FE-1**) | `max-age=0, must-revalidate` on hashed assets [V] | Generated `_headers` listing exact hashed paths (no wildcard, so a missing asset rewritten to `index.html` is never cached) | `vite.config.js`, `scripts/immutableAssetHeaders.js` | 15 min | Low | Repeat visit makes 0 asset revalidations |
| Response compression | No `Content-Encoding` [V] | Compression middleware (new dependency; **pending MVC**) | Backend middleware | 1 h | Low | JSON responses arrive compressed |
| User list re-fetched | `/users` on every page [V] | Session-scoped cache, cleared on `user_*` socket events and logout; only for roles allowed to see users | `authStore.js` | 2 h | Medium (stale data, role isolation) | 1 `/users` call per session; role tests pass |
| Carry-in double fetch | `services.length === 0` used as "not loaded" [V] | Explicit "loaded" flag | `CarryInService.jsx`, `carryInServiceStore.js` | 30 min | Low | 1 call per visit |
| Login-page rate-limit checks | Check on page load + after every typing pause [V] | Check once on load; none while typing | `Login.jsx` | 30 min | Low | ≤ 1 call before submit |
| `/orders` query count | 3 sequential queries [V] | Load relations in one query (**pending MVC**) | Orders handler | 1 h | Low | 1 database round trip |
| Pagination and indexes | Unbounded lists on 8 endpoints [V]; `Call.customerId`, `CarryInService.customerId` unindexed [V] | Paginate endpoints + frontend tables; add 2 indexes (schema change, needs approval and migration) | Backend list routes, stores, pages, schema | 2–3 days | Medium (UI behaviour, exports) | p95 within target at 50,000 rows |
| Login CPU cost | ~0.5 s inferred on 0.1 CPU [E] | Re-measure on paid CPU first; tune only if still slow. **Never weaken password hashing.** | — | — | — | Warm login ≤ 0.6 s |
| Socket reliability | Reconnect 3.9–5.6 s [V] | Tune reconnect back-off; confirm one refetch per reconnect | `useSocket.js`, `socketLifecycle.js` | 2 h | Low | Reconnect ≤ 3 s; 0 lost events in the test |

### P2 — engineering and scalability
- End-to-end role journeys in CI, built from the existing measurement harness.
- CI pipeline: typecheck, lint, tests, build, preview deploy.
- Performance regression check per release (existing workflow in [performance/workflow.md](performance/workflow.md)).
- Synthetic data generator for 500, 5,000 and 50,000 rows.
- Load tests (section 6).
- Scripted onboarding of a new customer: new Neon project, migrations, admin user, environment template.
- Operational runbooks and incident response.
- Database migration history clean-up and a single migration strategy (open question 17).

### P3 — future growth (only when measured demand requires it)
- Shared multi-customer hosting (a tenant ID on every table) at about 15–20 customers.
- More than one backend instance, plus a Socket.IO Redis adapter. Redis only when there are two or more instances.
- India region / data residency.
- Read replicas and further infrastructure based on measured load.

---

## 6. Acceptance targets

Measured on staging with 5,000 rows per main table unless noted. **Scalability is not claimed until load tests pass.**

| Metric | Current workload (30–50 users, ≤10 concurrent) | Peak (20 concurrent) | Growth (50 concurrent, 50,000 rows) |
|---|---|---|---|
| Login, warm / after 1 h idle | ≤ 1.0 s / ≤ 3 s | ≤ 1.5 s | ≤ 2 s |
| Dashboard complete (desktop / iPhone over 4G) | ≤ 1.5 s / ≤ 3 s | ≤ 2.5 s / ≤ 4 s | ≤ 3 s / ≤ 5 s |
| API reads p50 / p95 / p99 | 150 / 400 / 800 ms | 200 / 600 / 1,200 ms | 250 / 800 / 1,500 ms |
| API writes p95 | ≤ 800 ms | ≤ 1,200 ms | ≤ 1,500 ms |
| Reports p95 | ≤ 1.5 s | ≤ 2.5 s | ≤ 4 s |
| Error rate | < 0.1% | < 0.5% | < 1% |
| Socket.IO | ≥ 99.9% of events delivered; reconnect ≤ 3 s | same | same |
| Uptime / time to restore / maximum data loss | 99.5% / 1 h / ≤ 24 h (7-day restore window) | same | 99.9% / 30 min / ≤ 5 min |
| Data consistency | 0 failed counter or audit checks after concurrent-write tests | same | same |

### Load-test plan (approval needed before data generation or execution)
- **Data:** synthetic staging data at 500, 5,000 and 50,000 rows per main business table (calls, carry-in services, customers, sales entries and logs, orders), generated by an approved seed script. Never production data.
- **Load:** 1, 5, 10, 20 and 50 virtual users, 10 minutes each, mixing login, dashboard, search/filter, call and service create/update, sales and orders, reports, and Socket.IO listeners.
- **Measured:** median, p95 and p99 response times; throughput; error rates; database connections and query latency; data consistency after concurrent writes; WebSocket delivery and reconnects; CPU and memory from provider dashboards.
- **Pass mark:** the targets above. Expected first ceiling: Render Free's 0.1 CPU [E].

---

## 7. Claude Code environment (proposed; nothing created yet)

**Kept as is:** agents `api-explorer`, `rbac-auditor`, `crm-domain-reviewer`; skills `/add-endpoint`, `/fix-bug`, `/impact-analysis`, `/verify`; plugins `feature-dev`, `pr-review-toolkit`, `security-guidance`, `claude-md-management`, `frontend-design`, `typescript-lsp`, `context7`, `playwright`; built-ins `/code-review`, `/security-review`, `/simplify`, Plan and Explore agents.

| New component | Covers | Why it isn't covered today | When |
|---|---|---|---|
| Agent `mvc-equivalence-auditor` (read-only, Sonnet) | Architecture, QA | Compares the contract snapshot against the new MVC routes, guards, events and response shapes | Now (used when the MVC code lands) |
| Skill `/staging-check` (`smoke` / `perf` modes) | QA, performance | Wraps `.claude/perf/journey.cjs`, compares with `history.md`, flags regressions over 20% | Now |
| Skill `/db-change` | Database engineering | Schema-change workflow on a dev database, schema-qualified raw SQL rule, migration files, reminder that `.sql` files are git-ignored | Draft now; paths pending MVC |
| Skill `/release` | Deployment, release management | Pre-release gate, deployed-commit fingerprint check, rollback steps | After the hosting decision |
| Skill `/incident` | Monitoring, incident management | Triage runbook: health, logs, provider status, rollback or fix, post-mortem note | After monitoring exists |
| Skill `/deps-review` | Long-term maintenance | Read-only `npm audit` review that proposes only non-breaking updates | Now |

**Updates to existing pieces after the MVC merge:** `CLAUDE.md` (new layout, tests, staging), `/verify` (add `npm test`), `/add-endpoint` (MVC paths, schema-qualified raw SQL rule).

**Deliberately not added:** business-analyst or DevOps agents; their outputs are one-off decisions already recorded in `docs/`.

---

## 8. Order of execution and approvals

| Step | Who | Action | Approval needed |
|---|---|---|---|
| 1 | Owner, then Claude | Run the two read-only database checks; apply the matching `search_path` setting; Claude re-tests both reports | Yes (database setting) |
| 2 | Owner | Fix the 5 staging role accounts; confirm the production frontend URL | — |
| 3 | Owner, then Claude | Upgrade staging to Render Starter ($7); Claude re-measures cold and warm | Yes (paid plan) |
| 4 | Claude | Contract snapshot (read-only); create `mvc-equivalence-auditor`, `/staging-check`, `/deps-review` | Yes (new Claude components) |
| 5 | Claude | Frontend-only P1 fixes (asset caching, user list, carry-in, login checks) — no conflict with the MVC work | Yes (code) |
| 6 | Claude | When the MVC code lands: equivalence audit → P0 security fixes → backend P1 | Yes (code) |
| 7 | Owner, then Claude | Data generation + load tool → load tests; hosting benchmark (~$20) → final hosting choice | Yes (data, tool install, spend) |
| 8 | Owner + Claude | Physical-device tests, backup restore drill, monitoring, then the production release | Yes (production) |

---

## Sources
- Render: [free tier](https://render.com/docs/free), [pricing](https://render.com/pricing), [regions](https://render.com/docs/regions)
- Neon: [pricing](https://neon.com/pricing), [regions](https://neon.com/docs/introduction/regions), [Prisma guide](https://neon.com/docs/guides/prisma)
- Netlify: [functions region](https://docs.netlify.com/build/functions/optional-configuration/)
- Supabase: [pricing](https://supabase.com/pricing), [regions](https://supabase.com/docs/guides/platform/regions)
- Railway: [pricing](https://railway.com/pricing), [plans](https://docs.railway.com/reference/pricing/plans), [regions](https://docs.railway.com/reference/deployment-regions)
- Fly.io: [pricing](https://docs.fly.io/about/pricing), [regions](https://docs.fly.io/reference/regions)
- DigitalOcean: [droplets](https://www.digitalocean.com/pricing/droplets), [managed databases](https://www.digitalocean.com/pricing/managed-databases), [App Platform](https://www.digitalocean.com/pricing/app-platform), [regional availability](https://docs.digitalocean.com/platform/regional-availability/)
- AWS: [Lightsail](https://aws.amazon.com/lightsail/pricing/), [load balancers](https://aws.amazon.com/elasticloadbalancing/pricing/), [Fargate](https://aws.amazon.com/fargate/pricing/), [VPC / public IPv4](https://aws.amazon.com/vpc/pricing/), EC2 t4g Mumbai (*aggregator*: [cloudchipr](https://instances.cloudchipr.com/aws/ec2/t4g.small)), RDS t4g Mumbai (*aggregator*: [bytebase](https://www.bytebase.com/dbcost/rds/instance/db.t4g.micro/))
- Prisma: PgBouncer and prepared statements, connection pooling (Prisma docs via context7)
- Exchange rate: [USD/INR, early December 2026](https://univest.in/blogs/usd-to-inr-today-rupee-opens-higher-92-90-per-dollar-rbi-policy)
