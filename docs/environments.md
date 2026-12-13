# Environments and deployments

Verified 2026-12-12 from outside (HTTP fingerprints, public bundles, server-reported timings) unless marked "owner-stated". Re-verify with the fingerprint checks in [performance/workflow.md](performance/workflow.md) after every deploy or infrastructure change.

## Staging (all development, testing and measurement happens here)

| Part | Value | Verified |
|---|---|---|
| Branch | `newui` (Netlify and Render deploy from it, owner-stated) | Deployed commit = `90a0224` (frontend and backend fingerprints). |
| Frontend | Netlify, `https://crmcheck.netlify.app` | Same `index-BWq6xu63.css` as a local build of `90a0224`, 21 lazy chunks, `callflow:reconnected` marker. Calls only `https://crmback-8jrt.onrender.com`. Hashed assets are served with `Cache-Control: public,max-age=0,must-revalidate`. |
| Backend | Render **Free**, Singapore (owner-stated), `https://crmback-8jrt.onrender.com` | Runs the newui code (`Missing or invalid Authorization header`, `Cache-Control: private, no-store`). Edge: Cloudflare, Mumbai (`BOM`) PoP from India. Sleeps after 15 min idle (cold login measured, see history). |
| Database | Separate Neon project, **AWS Singapore since 2026-12-12** (owner-stated; previously Frankfurt) | **Co-located:** server-side `SELECT 1` = 2 ms (6 ms first call). Before the move it was 158–160 ms, consistent with Singapore↔Frankfurt. |
| Database connection settings | Not readable by Claude (`.env`/Render env) | **Open regression (since the Singapore move):** `GET /sales-entries` and `GET /analytics/engineers` return 500. Render logs: Prisma `P2010`, PostgreSQL `42P01 relation "SalesEntry" / "User" does not exist`. Verified in code: these use `$queryRaw` with **unqualified** table names (`FROM "User"`, `FROM "SalesEntry"`, `FROM "SalesLog"`, `FROM "Call"` in `src/services/reportQueries.ts`), so PostgreSQL resolves them through the connection's `search_path`; Prisma's ORM queries are schema-qualified from the `DATABASE_URL` `schema` parameter (default `public`) and keep working. A third unqualified raw query in `PUT /sales-entries/:id` will fail the same way. Root cause therefore = the effective `search_path` on the new database does not contain the schema holding the tables (tables restored into a non-`public` schema, or a role/database-level `search_path` override). The earlier `pgbouncer=true` hypothesis was wrong (42P01 is not a prepared-statement error). Exact variant pending the read-only checks in the regression section of the latest report. |
| Data | Synthetic test data | Small and unchanged by the move (identical response sizes in both runs, e.g. calls ~1 KB, orders ~1.1 KB). List-size effects are not yet visible. |
| Accounts | Role accounts `<role>_user` | Valid: `host_user`, `admin_user`, `engineer_user`, `accountant_user`. Invalid (401): `sales_executive_user`, `tally_caller_user`, `sales_admin_user`, `company_payroll_user`, `company_based_access_user`. |

## Production (never modified or measured beyond read-only probes)

| Part | Owner-stated | Observed |
|---|---|---|
| Frontend | Netlify | Production URL not yet confirmed. `call-manage.netlify.app` (the only Netlify URL in tracked code) returns Netlify "site not found". |
| Backend | Render Free, Virginia | `https://deploy-call-1.onrender.com` (named in a newui test file) serves **January 2026 code** (`/health` matches commits `0cab58a`–`6ee9a8c`; `/orders`, `/brands`, `/locations`, `/sales-entries`, `/auth/rate-limit-status` return 404). Whether this is the live production backend is unconfirmed. Cold start measured 2026-12-12: 27.7 s to first byte. |
| Database | Neon, AWS us-east-2 (Ohio) | Not accessed. |
| Branch | "existing live branch" | Not identified. |

## Code versions (2026-12-12)
- Local `newui` = `origin/newui` = `90a0224` "optimised" (merged locally later on 2026-12-12) = the staging deploy.
- Other remote branches: `main` (2026-04-16), `master` (2026-04-18), `tempui`, `neww`.
- Local docs written before `90a0224` describe the old code in places (single-file backend, S1/S2/S4/S5/S12 status) and still need updating.
