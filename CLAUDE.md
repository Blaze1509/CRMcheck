# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

CallFlow (Tutu Futu CRM) is an internal CRM and operations app for a service and sales business (Gujarat, India, based on the city seed scripts). It covers **field service calls** (engineers), **carry-in/workshop repairs**, and **B2B sales** (firms, visit and call logs, orders through billing and completion). There are two independent npm projects with no root package.json:

- `backend/`: Express 4 + TypeScript (ESM, NodeNext) + Prisma 6 + PostgreSQL (Neon) + Socket.IO + nodemailer
- `frontend/`: React 19 + Vite 7 + Tailwind 3 + Zustand 5 + React Router 7 + axios + GSAP, with Excel through exceljs/xlsx

Reference docs (load only the one you need):
- [docs/roles-and-api.md](docs/roles-and-api.md): role matrix, every endpoint with its guard, socket events
- [docs/data-model.md](docs/data-model.md): entities, modelling conventions, confirmed status workflows
- [docs/security-and-tech-debt.md](docs/security-and-tech-debt.md): known vulnerabilities, integrity risks, debt
- [docs/open-questions.md](docs/open-questions.md): business rules the code does not define. **Ask; never invent answers.**
- [docs/runtime-behavior.md](docs/runtime-behavior.md): startup, background jobs (and what they delete), tokens and auth flows, the progressive rate limiter
- [docs/roadmap.md](docs/roadmap.md): production readiness roadmap, hosting decision, acceptance targets, execution order (proposal awaiting approval)
- [docs/environments.md](docs/environments.md) and [docs/performance/](docs/performance/): verified staging/production deployments, benchmark history and measurement workflow
- [docs/dev-database-plan.md](docs/dev-database-plan.md): plan for a separate dev database (not set up yet; until it is, assume `DATABASE_URL` is production)

## Commands and verification

| Purpose | Command | Baseline (2026-12-12) |
|---|---|---|
| Backend dev | `cd backend && npm run dev` (tsx watch, :4000). Starting it runs scheduled deletions against `DATABASE_URL`, so the guard asks first | — |
| Backend typecheck | `npm --prefix backend exec --no -- tsc --noEmit -p backend` (from the root; bare `npx tsc` there uses a global TypeScript) | passes (0 errors, ~15–25 s) |
| Backend build | `cd backend && npm run build` (writes the tracked `backend/dist/`, so avoid it unless asked) | — |
| Frontend dev | `cd frontend && npm run dev` (127.0.0.1:5173) | — |
| Frontend lint | `npm --prefix frontend exec --no -- eslint -c frontend/eslint.config.js frontend/src/<changed files>` | the full `npm run lint` **already fails** (80 problems: 65 errors, 15 warnings), so lint only the files you changed |
| Frontend build | `npm --prefix frontend run build` | passes (~25 s). Expected warning: a single 2.4 MB JS chunk (658 KB gzip); no code splitting yet. |

- There are **no automated tests and no CI.** The `/verify` skill runs the standard checks.
- After editing `backend/prisma/schema.prisma`, run `npx prisma generate` (it also runs on `postinstall`).
- `npm run seed` is broken (its script is missing). `npm run db:push` uses `--accept-data-loss`. Database-changing commands are blocked or need approval (see "Local Claude config"). `backend/.env` may point to **production**.
- Env: copy each `.env.example` to `.env` (never read the real `.env`). The backend needs `DATABASE_URL`, `JWT_SECRET`, `FRONTEND_ORIGIN`, `EMAIL_*`, `SPECIAL_ADMIN_*` and optionally `KEEP_ALIVE_INTERVAL`. The frontend needs `VITE_API_URL` (used for both REST and Socket.IO).
- Deploy: Netlify builds `frontend/` (root `netlify.toml`, Node 18, SPA redirect). How the backend is deployed is not documented.

## Working with backend/src/index.ts (~4,800 lines, ~46k tokens)

**Never read the whole file.** Locate first, then read a window:
1. Find routes: `grep -nE "^app\.(get|post|put|delete)\(['\"]/orders" backend/src/index.ts` (swap in the path prefix; routes use both `'` and `"` quotes). Every route starts at column 0 as `app.<verb>(`.
2. Read only that handler: Read with `offset=<line>` and `limit≈60–120`.
3. Find shared helpers by name: `grep -n "function authMiddleware\|function requireRole\|const emitToAll\|function validatePublicAccess\|ORDER_PAGE_ROLES =" backend/src/index.ts`.
4. Find where an event is sent: `grep -n "emitToAll('order_" backend/src/index.ts`.

Layout: setup and infrastructure come first (env checks, Prisma `withRetry`/keep-alive, CORS, OTP and share-token caches, mailer, JWT helpers, middleware). Routes follow in roughly this order: auth → users → calls → customers/analytics → notifications → lookups → carry-in → public/share → sales → brands → locations → orders. Socket.IO connection handling, the error handlers and shutdown are at the end. Only Brands, Brand Products, Locations and Orders have `// ─── X ───` banner comments, so grep route paths rather than banners. The only other backend module is `src/utils/progressiveLimiter.ts`. For tracing across files, use the `api-explorer` agent.

## Architecture and cross-cutting dependencies

A change to one domain usually touches this chain. Check every link:

```
Prisma model ─▶ route in index.ts (authMiddleware → requireRole([...]) → prisma → emitToAll('<entity>_<action>', record) → res.json)
   └▶ frontend/src/store/<domain>Store.js (API call through apiClient + handle* socket handler)
       └▶ frontend/src/hooks/useSocket.js (socket.on(event) → store.handle*)
           └▶ page/component ─▶ App.jsx ProtectedRoute allowedRoles + Navbar.jsx role conditions
```

- **Auth:** `POST /auth/login` returns a 7-day JWT `{id, username, role, brandName}`. It is sent as a Bearer token and stored in the persisted `authStore`. The JWT's role is trusted until the token expires. Destructive actions (bulk deletes, order revert) also check the user's bcrypt `secretPassword` (`/auth/verify-secret`). `SPECIAL_ADMIN` is an account set up through env vars, not a DB user. It has its own `/secreturl` UI and stores its token in `localStorage.adminToken`.
- **RBAC:** roles are plain strings: `HOST`, `ADMIN`, `ENGINEER`, `SALES_EXECUTIVE`, `SALES_ADMIN`, `TALLY_CALLER`, `ACCOUNTANT`, `COMPANY_PAYROLL`, `COMPANY_BASED_ACCESS` (plus the env-based `SPECIAL_ADMIN`). The same lists are copied in **three places that must stay in sync**: backend `requireRole`/inline arrays (`ORDER_PAGE_ROLES`, `ORDER_ACTION_ROLES`), `App.jsx` (`ProtectedRoute` and the role-based `/` redirect), and `Navbar.jsx` (`HIDE_MAIN_DASHBOARD`, `SALES_DASHBOARD_ROLES`, `ORDERS_ROLES`, inline checks). Records are filtered by user only in a few places: `ENGINEER` calls, `SALES_EXECUTIVE`/`COMPANY_PAYROLL` own orders, `COMPANY_BASED_ACCESS` by brand. Use the `rbac-auditor` agent after any permission change.
- **Socket.IO:** `emitToAll` broadcasts to **every** socket (unauthenticated). `force_logout` targets one user through the `userSockets` map that the client fills with `register`. A mutating endpoint without the emit, listener and store handler leaves other clients stale.
- **Frontend:** each domain has one Zustand store that owns its API calls, state, toasts and socket handlers. Pages call stores directly. `src/api/apiClient.js` adds the JWT and `X-Device-Id` (used by the rate limiter), logs out on a 401 `Invalid token`, and handles `X-Silent-404`. Use it for every authenticated call. Raw `fetch` is only for the public `/share/...` pages. Keep the Vite `buffer`/`process`/`global` polyfills, which exceljs needs.
- **Data conventions:** statuses are untyped strings, checked only in handlers. Operational records reference users **by username string** (renames don't cascade). Customer fields are copied onto calls and services, with `Customer.phone` as the upsert key and counters updated by hand. Lookups are soft-deleted (`isActive`). Calls and services are hard-deleted with an audit count.

## Confirmed business rules (from code; details in docs/data-model.md)

- Call: `PENDING`/`ASSIGNED` → `VISITED` (remark required) → `COMPLETED`, with an optional DC step (`dcRequired` → `dcStatus` `PENDING` → `COMPLETED`). Only the assignee, HOST or ADMIN may complete it or mark it visited. Bulk delete is HOST-only, needs the secret password, and is limited to COMPLETED calls whose DC is done or not required.
- Carry-in: `PENDING` → `COMPLETED_NOT_COLLECTED` → `COMPLETED_AND_COLLECTED`. `check`, `warranty` and `repairing` are sub-states within PENDING (warranty and repairing exclude each other).
- Order: `PENDING`/`ON_HOLD` → `BILLED` → `COMPLETED`. `CANCELLED` can be reverted only by a HOST with the secret password. Hold, bill and complete are limited to HOST, ACCOUNTANT and SALES_ADMIN.
- Sales entries have no status. Activity is recorded in `SalesLog` (`VISIT` with optional GPS, or `CALL` `RECEIVED`/`OUTGOING`). `gstNo` is unique.
- Unresolved (do not assume): the meaning of DC, role duties, billing and pricing, data retention, multi-tenancy. See docs/open-questions.md.

## Engineering constraints

- Don't change `schema.prisma` or migrations, or add dependencies, unless the task asks for it. If a schema change is approved, keep the string-status and username-reference conventions, and say that deploying it needs a `db push` or migration.
- The root `.gitignore` ignores `*.md` and `*.sql`. New docs and **new Prisma migration SQL files are silently untracked**. Point this out whenever you create one (the owner has chosen not to change `.gitignore` yet).
- Keep the backend single-file layout unless a refactor is requested. Add routes next to their domain.
- Known security issues (share-link JWTs accepted as auth tokens, unauthenticated socket broadcasts, the `'dev-secret'` fallback, missing order-ownership checks, the plaintext password fallback, the client-controlled rate-limit key, OTPs in responses and logs): don't copy these patterns, and fix them only as separate approved work.
- Don't read secrets, `.env` contents, or customer PII from any database. `detail fullexplain.txt` is stale, so prefer the code and `docs/`.

## Local Claude config (not in git; excluded through `.git/info/exclude`)

- `.claude/settings.local.json`: starts in manual-approval mode, with bypass mode disabled. It denies reading or editing `.env` files, destructive Prisma commands, Gmail, and Drive writes. It asks before push, commit, migrations, seeds, dependency changes, deploys, Docs and Artifact publishing.
- `.claude/hooks/guard.cjs` (PreToolUse): a second layer for shell commands. It blocks commands that reference secrets files, destructive DB commands, `psql`, dotenv-loading ad-hoc code and `git clean -x/-X`. It asks before push, deploy, migrations, dependency changes, starting the backend, ad-hoc Prisma code, history-rewriting or work-discarding git commands, `git config` writes, and deleting or overwriting `CLAUDE.md`, `docs/`, `.claude/` or `.git`. After changing it, run `node .claude/hooks/guard.test.cjs` (all cases must pass).
- `.claude/settings.json`: only env vars for the security-guidance plugin. The per-turn Stop review is off (`ENABLE_STOP_REVIEW=0`); edit-time pattern warnings, the commit key scan and the commit/push LLM review stay on.
- Backups of `CLAUDE.md`, `docs/` and `.claude/` (all untracked): `D:\Backups\callflow-claude-config\<date>_<label>\` with a `MANIFEST.sha256`.
- Skills: `/add-endpoint`, `/verify`, `/fix-bug`, `/impact-analysis`, `/business-analysis`, `/feature-planning`, `/db-change`, `/test-engineering`, `/staging-check`, `/performance-audit`, `/devops-engineering`, `/deps-review`, `/release`, `/incident`. Agents (all read-only): `api-explorer`, `rbac-auditor`, `crm-domain-reviewer`, `mvc-equivalence-auditor`, `qa-engineer`, `database-engineer`, `devops-engineer`, `performance-engineer`. Which to use when: [docs/claude-workflow.md](docs/claude-workflow.md).
- `.claude/perf/` (staging measurement harness and results) and `.claude/contracts/` (pre-MVC contract snapshot JSON and its generators).
