# Performance history (staging)

One section per measurement run. Medians unless stated. Raw results: `.claude/perf/results/` (local). Process: [workflow.md](workflow.md). Code effects and infrastructure effects are recorded as separate runs.

## Run 1 — Baseline, 2026-12-12 (raw file is named `2026-12-13-baseline.jsonl` by mistake; timestamps inside are 2026-12-12 UTC)

**Deployed:** frontend and backend = `origin/newui` `90a0224` (fingerprinted). **Infrastructure:** Netlify; Render Free Singapore; Neon in **AWS Frankfurt** (owner confirmed afterwards) — measured server-side `SELECT 1` = **158–160 ms**, so backend and database were **not** in the same region. **Data:** small synthetic set. **Client:** Windows PC in India (Cloudflare `BOM` edge), wired connection. 25 journeys, 20 successful logins.

### Server probes (curl)
| Probe | Result |
|---|---|
| `/__probe` 404, no DB (warm) | TTFB 0.15–0.36 s (DNS ~8 ms, TCP ~25 ms, TLS ~30 ms) |
| `/health` server-side `SELECT 1` (warm) | **158–160 ms** (first call 475 ms) |
| Cold start | see "Cold start" below |

### Login and dashboard (warm backend)
| Metric | Median | Range |
|---|---|---|
| Login page load (desktop, unthrottled) | 1.28 s, 169 KB | 0.69–1.78 s |
| `POST /auth/login` | **1.52 s** | 1.36–2.72 s |
| Press "Sign In" → dashboard data loaded | **3.29 s** | 2.58–5.50 s |
| Socket.IO connected (from click) | 2.35 s | 1.88–3.48 s |
| Socket.IO reconnect after 4 s offline (Chromium/Firefox) | 2.8–5.4 s, resync = 2 requests | — |
| Dashboard API requests after login | 5–6, ~2 KB total | — |

### API latency per endpoint (all roles and pages)
| Endpoint | Sequential DB queries (incl. auth check) | Median | Max |
|---|---|---|---|
| `POST /auth/login` | 3 + bcrypt | 1521 ms | 2686 |
| `GET /orders` | 4 (orders + 2 relation queries + auth) | 1143 ms | 1455 |
| `GET /sales-logs`, `/sales-entries` | 2 | 707–738 ms | 768 |
| `GET /carry-in-services`, `/service-categories/protected`, `/calls/dc` | 2 | 642–706 ms | 813 |
| `GET /calls`, `/categories/protected`, `/notifications/unread-count` | 2 | 607–623 ms | 2133 |
| `GET /users` | 2 | 514 ms | 2191 |
| `GET /auth/rate-limit-status` (no auth) | 1 | 500 ms | 1756 |

### Per role (desktop Chrome, warm)
| Role | Login API | Dashboard ready | Initial API requests | Page navigations |
|---|---|---|---|---|
| HOST | 1.49–1.61 s | 2.8 s | 6 | 0.5–1.6 s per page (10 pages) |
| ADMIN | 1.38–1.58 s | 2.7–3.8 s | 6 | 0.6–1.2 s |
| ENGINEER | 1.57–2.06 s | 2.6–4.3 s | 5 | 0.5–1.3 s |
| ACCOUNTANT | 1.36–1.56 s | 3.2–3.5 s | 5 (lands on /orders) | 1.1–1.3 s |
| SALES_EXECUTIVE, TALLY_CALLER, SALES_ADMIN, COMPANY_PAYROLL, COMPANY_BASED_ACCESS | — | — | — | **not tested: staging credentials invalid (401)** |

### Cross-platform (HOST, simulations on Windows; no physical devices)
| Engine / device / network | Login page | Login API | Ready | Notes |
|---|---|---|---|---|
| Chrome 159 desktop | 0.73 s | 1.61 s | 3.96 s | |
| Edge 158 desktop | 0.77 s | 1.71 s | 2.62 s | |
| Firefox 155 desktop | 1.78 s | 1.62 s | 3.46 s | |
| WebKit 26.6 desktop | 1.10 s | 1.75–2.01 s | 3.30–3.67 s | no errors without the reload step |
| WebKit iPhone 15 Pro sim | 0.69 s | 2.13–2.14 s | 3.27–3.29 s | session persisted across reload |
| WebKit iPad Pro 11 sim | 1.31 s | 1.76 s | 3.40 s | |
| Chrome Pixel 8 sim | 1.34 s | 1.37 s | 2.73 s | |
| Chrome Pixel 8 sim, slow 4G + 4x CPU | 2.50 s | 1.45 s | 3.15 s | |
| Chrome Pixel 8 sim, 3G + 4x CPU | 4.28 s | 1.81 s | 5.50 s | |

### Cold start (after 17 min without staging traffic; WebKit iPhone 15 Pro simulation, HOST)
| Metric | Cold | Warm median |
|---|---|---|
| Login page load (Netlify only) | 2.85 s | 1.28 s |
| `POST /auth/login` | **19.5 s** (waited ~19 s for Render to wake; `/auth/rate-limit-status` sent at page load waited the same) | 1.52 s |
| Press "Sign In" → dashboard data loaded | **22.8 s** | 3.29 s |
| Socket.IO connected | 20.8 s | 2.35 s |
| First dashboard requests after wake | 0.8–2.0 s | 0.5–0.7 s |
| `/health` `SELECT 1` right after wake | 355 ms, then 177 ms | 158–160 ms |

No failed requests, no console errors, no timeout (the app allows 75 s for login).

## Run 2 — Database moved to Singapore, 2026-12-12 (raw: `2026-12-12-run2-sg-db.jsonl`)

**Change between runs: infrastructure only** — the staging Neon database moved from AWS Frankfurt to AWS Singapore (owner). Same deployed code (`90a0224`, fingerprinted), same synthetic dataset (identical response sizes), same harness, same client. 13 warm journeys (4 roles + 9 browser/device setups) + probes. Two journeys whose dashboard requests started after the harness's 1.5 s idle window (Android slow 4G, WebKit iPad) are excluded from "dashboard ready".

### Server probes
| Probe | Run 1 | Run 2 | Change |
|---|---|---|---|
| Server-side `SELECT 1` (`/health`) | 158–160 ms | **2 ms** (6 ms first) | −157 ms (−99%) |

### Login and dashboard (warm, medians)
| Metric | Run 1 | Run 2 | Change |
|---|---|---|---|
| `POST /auth/login`, all browsers | 1608 ms | 1078 ms | −530 ms (−33%) |
| `POST /auth/login`, Chromium/Firefox | 1575 ms | 926 ms | −649 ms (−41%) |
| `POST /auth/login`, WebKit | 2014 ms | 1849 ms | −165 ms (−8%) — server wait ~600 ms like Chromium; the rest is outside the request (unexplained, WebKit-on-Windows build) |
| Sign In → dashboard ready (unthrottled) | 3293 ms | **2069 ms** | −1224 ms (−37%) |
| Socket.IO connected (from click) | 2354 ms | 1786 ms | −568 ms (−24%) |
| Socket reconnect after 4 s offline (Chromium/Firefox) | 4058 ms | 3877 ms | −181 ms (−4%, client back-off dominated) |
| Login page load (Netlify, desktop) | 1275 ms | 1610 ms | +335 ms (+26%; no deploy change — CDN/network variance, assets revalidated on every visit) |

### API latency per endpoint (status 200 only, medians)
| Endpoint | Run 1 | Run 2 | Change |
|---|---|---|---|
| `POST /auth/login` | 1521 | 809 | −47% |
| `GET /auth/rate-limit-status` | 500 | 314 | −37% |
| `GET /users` | 514 | 173 | −66% |
| `GET /calls` | 607 | 175 | −71% |
| `GET /categories/protected` | 614 | 167 | −73% |
| `GET /notifications/unread-count` | 623 | 183 | −71% |
| `GET /carry-in-services` | 660 | 261 | −60% |
| `GET /service-categories/protected` | 706 | 276 | −61% |
| `GET /orders` | 1143 | 214 | −81% |
| `GET /sales-logs` | 738 | 274 | −63% |
| `GET /calls/dc` | 642 | 115 | −82% |
| `GET /customers/directory` | 581 | 250 | −57% |
| `GET /analytics/deletion-history` | 732 | 143 | −80% |
| `GET /locations` | 602 | 200 | −67% |
| `GET /sales-entries`, `GET /analytics/engineers` | 707 / 638 | **HTTP 500 after the first call** | regression, see below |

### Regression found
`GET /sales-entries` and `GET /analytics/engineers` (the only `$queryRaw` endpoints) succeed on the first call after a fresh connection, then return 500 on every call, sequential or parallel; ordinary Prisma queries keep working. Not present in run 1 (Frankfurt database). Suspected: pooled `DATABASE_URL` (PgBouncer transaction mode) without `pgbouncer=true` → prepared-statement conflicts. Unconfirmed until the Render log lines `Sales entries fetch error:` / `Engineer analytics failed:` are read.

### Cold start
Not measured in run 2: the first background attempt was stopped at its time limit without producing a result, and the second attempt found the backend already awake (login 1.25 s, `SELECT 1` 2 ms). Run 1 cold login (19.5 s API, 22.8 s to dashboard) remains the latest cold measurement.

### New staging baseline (for the next optimization)
Warm: login API ~0.8–1.1 s, Sign In → dashboard ~2.1 s, typical API call 115–275 ms, `/orders` ~214 ms, DB round trip 2 ms. Cold: ~20 s (run 1, Render Free wake-up).

## Run 3 — Reliable Singapore baseline, 2026-12-12 (raw: `2026-12-12-run3-sg-baseline.jsonl`)

**Harness fixed before this run:** "ready" now waits until *all* requests (lazy route chunks, assets, API; Socket.IO excluded) have been idle for 1.5 s, and records the end of the last request. Previously only API requests counted, so a slow chunk download could end a measurement early (run 2: 2 of 13 journeys). Every run-3 journey captured its dashboard and page requests (`dashboardApiCaptured=true`). Run 1/2 "ready" values remain valid for unthrottled runs that captured their dashboard requests.

**Infrastructure:** Render Free Singapore + Neon AWS Singapore (`SELECT 1` 2–4 ms). Code `90a0224`. Same synthetic data.

### Cold start (genuine: no staging traffic from 16:30 to 17:07 UTC)
| Metric (WebKit iPhone sim, HOST) | Run 1 cold (Frankfurt DB) | Run 3 cold (Singapore DB) |
|---|---|---|
| `POST /auth/login` | 19.5 s | **22.9 s** |
| Press "Sign In" → dashboard complete | 22.8 s | **24.0 s** |
| Dashboard API calls after wake | 0.8–2.0 s | 0.27–0.42 s |

Render Free wake-up (~20–22 s) dominates; the database move does not change it. In this run the login POST left the browser 2.8 s after the click (warm runs: 0.05–0.23 s) — observed once, unexplained.

### Warm (HOST, `/orders` + `/carry-in-service` navigation)
| Setup | Login API | Sign In → dashboard complete | `/orders` page | `/carry-in-service` page |
|---|---|---|---|---|
| Chrome desktop ×3 | 857 / 955 / 1042 ms | 1478 / 1599 / 1824 ms | 457–493 ms | 520–893 ms |
| Chrome Pixel 8 sim | 1062 ms | 1859 ms | 458 ms | 461 ms |
| Chrome Pixel 8 sim, slow 4G + 4x CPU | 1138 ms | 3256 ms | 1149 ms | 826 ms |
| WebKit iPhone 15 Pro sim ×2 | 1252 / 3457 ms | 2229 / 4584 ms | 755–996 ms | 629–637 ms |
| WebKit iPad Pro 11 sim | 1805 ms | 3741 ms | 1043 ms | 949 ms |

### Report endpoints
`GET /sales-entries` and `GET /analytics/engineers` still fail (HTTP 500, `42P01 relation does not exist`) — see [../environments.md](../environments.md). To be re-validated (sequential and concurrent) after the database setting is corrected.

### Current staging targets (proposed)
| Metric | Run 3 | Target after next fixes |
|---|---|---|
| Warm login API (Chromium) | ~0.95 s | ≤ 0.6 s |
| Warm Sign In → dashboard (Chromium desktop) | ~1.6 s | ≤ 1.2 s |
| Cold Sign In → dashboard | ~24 s | ≤ 3 s (requires an always-on backend) |
| Typical API call (warm) | 115–275 ms (run 2) | ≤ 200 ms p95 |
