# Performance verification workflow

Every significant optimization follows the same loop, and every measurement is recorded in [history.md](history.md) so results can be compared objectively. Only the **staging** environment is measured ([../environments.md](../environments.md)); production is never load-tested or modified.

## The loop
1. **Baseline**: run the standard suite (below) on the current staging deploy and add a row to `history.md` with the deployed commit.
2. **Bottleneck**: name the confirmed bottleneck and its evidence (a measured number, not an assumption).
3. **Smallest effective change**: propose it with the expected effect stated as an estimate.
4. **Approval**: nothing is implemented before the owner approves.
5. **Verify**: `/verify` (typecheck, lint changed files, build), backend `npm test` and frontend `npm test` once the newui commit is merged locally, plus a security check of the change.
6. **Deploy to staging** after approval (push to `newui`; Netlify and Render auto-deploy from it). Confirm the deployed commit with the fingerprint check below.
7. **Re-measure** with the same suite, same browsers, same time-of-day band where possible, at least 3 runs.
8. **Compare** medians against the baseline row; report the change as measured, never as an estimate.
9. **Regressions**: compare every other row of the suite too (other roles, pages, browsers); any metric worse by more than 20% is investigated before the change is kept.

Infrastructure changes (region, plan) are recorded as their own rows, so code effects and hosting effects are never mixed.

## Standard suite
Tooling: `.claude/perf/journey.cjs` (local, git-ignored). Uses the globally installed `@playwright/cli` engines; installs nothing. Records timings, request paths, status codes and byte counts only (no bodies, headers, tokens or page text) and blocks every non-GET API request except `POST /auth/login`, so it is read-only. Results append to `.claude/perf/results/<date>-<label>.jsonl`.

Credentials are passed **only as environment variables for the command**, never written to files:
```
MSYS_NO_PATHCONV=1 PERF_FRONTEND=https://crmcheck.netlify.app PERF_API=https://crmback-8jrt.onrender.com \
PERF_USER=<user> PERF_PASS=<password> PERF_ENGINE=chrome PERF_DEVICE=desktop PERF_NET=none \
PERF_ROUTES=/orders,/carry-in-service PERF_RELOAD=1 PERF_RECONNECT=1 PERF_LABEL=<label> \
PERF_OUT=.claude/perf/results/<file>.jsonl node .claude/perf/journey.cjs
```
`MSYS_NO_PATHCONV=1` is required in Git Bash, otherwise `/routes` are rewritten into Windows paths.

| Suite item | Settings |
|---|---|
| Server probe | `curl` timings for `/__probe` (404, no DB) and `/health` x6 (`latency` field = server-side `SELECT 1`) |
| Warm login per role | `chrome` / `desktop`, each valid role, its own routes |
| Cross-platform | `chrome`, `msedge`, `firefox`, `webkit` desktop; `webkit` `iphone` and `ipad`; `chrome` `android` with `none`, `slow4g`, `3g` |
| Cold start | no staging traffic for 17 min, then `webkit` `iphone` login (`PERF_ROUTES=` empty) followed by `/health` |

Readiness rule (fixed 2026-12-12): a view counts as complete when no request of any kind (lazy chunks, assets, API; Socket.IO excluded) has been in flight for 1.5 s; `dashboardReadyMs` is the end of the last such request, and `dashboardApiCaptured` must be `true` for a run to count.

Simulation limits: browsers run on Windows. "WebKit" is Playwright's Windows WebKit build (26.6), not Safari: it shares the engine but not Apple's networking stack, Low Power Mode, background-tab suspension or Intelligent Tracking Prevention. iPhone/iPad/Android runs emulate viewport, touch, user agent and device pixel ratio only, not device CPU, memory or radio behaviour. Physical-device results must be collected separately and labelled as such.

Known harness limits: network throttling and CPU throttling exist only for Chromium (CDP); `PERF_RECONNECT` (offline toggle) does not drop an existing WebSocket in WebKit or in throttled Chromium, so reconnection is only measured in unthrottled Chromium/Firefox; requests in flight during `PERF_RELOAD` are reported as failed by WebKit (harness artifact).

## Deployed-version fingerprint
- Frontend: `crmcheck.netlify.app/` → `index-*.css` hash and the `callflow:reconnected` marker in the main JS; the API origin embedded in the bundle must be the staging backend.
- Backend: unauthenticated `GET /auth/me` returns `Missing or invalid Authorization header` on the newui code, and every response carries `Cache-Control: private, no-store`.
- Render and Netlify dashboards show the exact deployed commit; record it in `history.md`.
