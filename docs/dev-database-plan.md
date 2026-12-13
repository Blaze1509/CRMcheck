# Plan: separate development database (E2)

Status: **plan only, nothing set up** (2026-12-12). No existing database was contacted while writing it. Until the owner confirms the dev database is in place, treat `backend/.env`'s `DATABASE_URL` as production.

Facts this plan relies on (verified in the repo): Prisma CLI 6.19.3 / client 6.19.2, PostgreSQL provider, 21 models; `backend/src/index.ts` loads `backend/.env` with a plain `dotenv.config()` (so it reads `.env` in the directory the backend is started from); starting the backend immediately runs scheduled deletions and pings ([runtime-behavior.md](runtime-behavior.md)); Docker 29 and WSL are installed on this PC; the migrations folder is inconsistent (timestamped folders, `add_dc_fields/` without a timestamp, a loose `add_whatsapp_number.sql`, plus `backend/migration.sql`), so it cannot be trusted to rebuild the schema (open question 17).

## Decisions needed first (do not assume)
- **Q25** Where the dev DB lives, and whether it may ever hold a copy of production data. This plan assumes **no production data** (customer PII and GPS data, question 13).
- **Q17** Whether production is managed by `db push` or by migrations. Until answered, the dev DB is built from `schema.prisma` (step 3), and migration files are only generated, never applied to production.
- The PostgreSQL major version production runs on (visible in the Neon console). The dev DB should use the same major version; `16` below is a placeholder.

## Option A (recommended): local Docker PostgreSQL
Isolated, free, works offline, cannot reach production, and can be reset at will.

1. **Create the container** (the owner runs this; the password is a local-only value, not a production one):
   ```
   docker run -d --name callflow-dev-db --restart unless-stopped -e POSTGRES_USER=callflow -e POSTGRES_PASSWORD=<local-only> -e POSTGRES_DB=callflow_dev -p 127.0.0.1:5433:5432 -v callflow-dev-pgdata:/var/lib/postgresql/data postgres:16
   ```
   (One line, so it works the same in PowerShell, cmd and Git Bash.)
   Port 5433 and `127.0.0.1` keep it off the network and away from any other local Postgres. Later, a second database `callflow_test` in the same container can serve automated tests (H7).
2. **Separate the environments (owner edits the files; Claude never reads them):**
   - Move the production `DATABASE_URL` out of `backend/.env` (keep it in a password manager or the hosting provider's settings). `backend/.env` should contain only dev values: `DATABASE_URL=postgresql://callflow:<local-only>@127.0.0.1:5433/callflow_dev`, a new random `JWT_SECRET`, `FRONTEND_ORIGIN=http://127.0.0.1:5173`, dev-only `SPECIAL_ADMIN_*` values, and either a test mailbox or empty `EMAIL_*` (OTP email will then fail, see S14).
   - Frontend: `VITE_API_URL=http://127.0.0.1:4000` in `frontend/.env.development.local` (Vite loads it for `npm run dev`; the committed `.env.production` is used only by `vite build`).
   - Recognisable values (`127.0.0.1:5433`, `callflow_dev`) make it obvious in logs which database is in use.
3. **Create the schema** (owner runs these from `backend/`, after checking `DATABASE_URL` points at 5433; Claude is blocked from `db push` by design):
   - `npx prisma db push` on the **empty** dev DB (no `--accept-data-loss` needed, and never use `npm run db:push`, which adds it).
   - Check it matches: `npx prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --exit-code` → exit 0 = in sync, 2 = differences.
4. **Dummy data** (a new script, needs approval when it is written):
   - `backend/scripts/seed-dev.ts` (or `.js`) that **refuses to run unless the `DATABASE_URL` host is `127.0.0.1`/`localhost`** and the database name ends in `_dev` or `_test`.
   - Fixtures, all fictional (`@example.com` emails, `+91 90000 0xxxx`-style numbers, made-up firm names and GST-format strings): one user per role (9 roles) with bcrypt-hashed passwords and secret passwords; cities and areas; call and service categories; brands, products and locations; calls in every status, including `dcRequired` with `dcStatus` PENDING and COMPLETED; carry-in services in each status and sub-state; sales entries with VISIT and CALL logs; orders in PENDING, ON_HOLD, BILLED, COMPLETED and CANCELLED with `OrderHold` rows; notifications; a few `AuthAttempt` rows to show lockouts.
   - No new dependency is required (no faker); it runs through the guarded `node scripts/...` / `tsx scripts/...` path, which asks first.
   - Reset = `docker rm -f callflow-dev-db && docker volume rm callflow-dev-pgdata`, then steps 1–4 again.
5. **Run the app**: backend `npm run dev` (the guard asks; approve only after confirming step 2), frontend dev server, then the Playwright runtime check in `/verify` becomes safe.

## Option B: Neon branch
Closer to production (same Postgres build and network latency), but a normal branch **copies production data**, and the branch lives in the same Neon project as production. Only consider it if Q25 allows it; prefer a schema-only branch if the Neon plan offers one, and give it its own role/password. Steps 2–5 are the same, with the branch's connection string.

## Safe schema-change workflow (after the dev DB exists)
1. Edit `schema.prisma` (approved schema changes only, CLAUDE.md constraints).
2. On the dev DB: `npx prisma migrate dev --create-only --name <change>` (the guard asks), review the generated SQL for drops or renames, then apply with `npx prisma migrate dev`.
   - Until question 17 is settled, the existing history may not replay cleanly. A one-time fix is to create a **baseline** on dev: `npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script > prisma/migrations/0_init/migration.sql` and mark it applied with `npx prisma migrate resolve --applied 0_init`. Do the equivalent on production only after the owner decides how production is managed.
3. `npx prisma generate`, then `/verify`.
4. New `migration.sql` files are ignored by the root `.gitignore` (`*.sql`): add them with `git add -f` when committing.
5. Production deployment of a schema change is always a manual, owner-run step.

## Risks and how this plan handles them
| Risk | Mitigation |
|---|---|
| Backend started against production by mistake | Production URL removed from `backend/.env`; guard asks before starting the backend; recognisable dev host and port |
| Seed script run against production | Seed script refuses non-local hosts and non-`_dev`/`_test` database names |
| Real customers emailed from dev | Fictional `@example.com` data; test mailbox or no email credentials |
| Dev schema drifts from production | `migrate diff --exit-code` check; baseline once question 17 is answered |
| Docker volume deleted | Dev data is disposable by design; the seed script recreates it |
