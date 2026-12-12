# Regression and characterization plan

No new application tests or runtime changes were introduced this phase. The current suite declares 22 tests across five files: 21 unit/mock tests pass, one explicitly gated database report test skips. Source-only loaded coverage is partial. Existing cases and evidence are in baseline.json.tests and test-results.txt.

## Existing coverage

- TEST-001: [backend/tests/backendPerformance.test.ts:8](../../backend/tests/backendPerformance.test.ts#L8) — verification rejects incorrect credentials and account changes before a protected write
- TEST-002: [backend/tests/backendPerformance.test.ts:23](../../backend/tests/backendPerformance.test.ts#L23) — keep-alive defaults remain stable and zero really disables the interval
- TEST-003: [backend/tests/backendPerformance.test.ts:31](../../backend/tests/backendPerformance.test.ts#L31) — customer history is bounded and retains engineer visibility with independent cursors
- TEST-004: [backend/tests/backendPerformance.test.ts:46](../../backend/tests/backendPerformance.test.ts#L46) — history rejects malformed paging and caps a valid oversized page
- TEST-005: [backend/tests/backendPerformance.test.ts:60](../../backend/tests/backendPerformance.test.ts#L60) — history can skip an exhausted stream without querying it again
- TEST-006: [backend/tests/queries.test.ts:5](../../backend/tests/queries.test.ts#L5) — India business dates use an inclusive start and exclusive next-day end
- TEST-007: [backend/tests/queries.test.ts:12](../../backend/tests/queries.test.ts#L12) — malformed, impossible, reversed and repeated date parameters are rejected
- TEST-008: [backend/tests/queries.test.ts:17](../../backend/tests/queries.test.ts#L17) — report filters stay parameterized
- TEST-009: [backend/tests/reports.database.test.ts:8](../../backend/tests/reports.database.test.ts#L8) — report SQL matches reference calculations against a read-only database snapshot (SKIPPED this audit)
- TEST-010: [backend/tests/security.test.ts:11](../../backend/tests/security.test.ts#L11) — sessions reject changed credentials, roles, usernames, brands and unstamped tokens
- TEST-011: [backend/tests/security.test.ts:20](../../backend/tests/security.test.ts#L20) — expired, wrong-key and missing-expiry tokens fail before any database lookup
- TEST-012: [backend/tests/security.test.ts:26](../../backend/tests/security.test.ts#L26) — authentication checks the current account and rejects deleted users
- TEST-013: [backend/tests/security.test.ts:34](../../backend/tests/security.test.ts#L34) — company and personal order boundaries apply to events and cancellation
- TEST-014: [backend/tests/security.test.ts:49](../../backend/tests/security.test.ts#L49) — engineers receive only authorized call and notification events
- TEST-015: [backend/tests/security.test.ts:60](../../backend/tests/security.test.ts#L60) — validated public profile is reused without another account lookup or exposing password hashes
- TEST-016: [backend/tests/security.test.ts:77](../../backend/tests/security.test.ts#L77) — connection defaults preserve TLS and explicit settings without changing non-Neon URLs
- TEST-017: [backend/tests/security.test.ts:85](../../backend/tests/security.test.ts#L85) — read retries are bounded and exclude database credentials or schema errors
- TEST-018: [backend/tests/security.test.ts:101](../../backend/tests/security.test.ts#L101) — session validation recovers a transient connection failure but still rejects a deleted account
- TEST-019: [backend/tests/transactions.test.ts:6](../../backend/tests/transactions.test.ts#L6) — serialization conflicts retry the entire operation with a strict limit
- TEST-020: [backend/tests/transactions.test.ts:20](../../backend/tests/transactions.test.ts#L20) — other errors propagate without replaying writes
- TEST-021: [backend/tests/transactions.test.ts:27](../../backend/tests/transactions.test.ts#L27) — customer, interaction and counters share one transaction client
- TEST-022: [backend/tests/transactions.test.ts:42](../../backend/tests/transactions.test.ts#L42) — an active lock is returned without extending it or adding another failure

## Required fixture and harness setup before extraction

Use an isolated database with no production credentials, synthetic deterministic fixture IDs and reset/restore per mutation suite. Broken checked-in migration history must be reconciled on an isolated branch/snapshot first; do not reset a live database. Capture current contracts by driving the existing server as a child process with its own database, SMTP sink, controlled port, environment and cleanup lifecycle. Starting the current entry point deletes notifications, so never reuse production data. Use Node test/native fetch and socket.io-client if approved/available; no dependency was added now. Separate injected/mock units from real DB tests. Inject deterministic randomness/clocks and failures only in a future approved harness; preserve current wire behavior.

Every API ID gets at least: success fixture(s), unauthenticated, malformed/expired/wrong-key JWT, each allowed/denied role, missing/empty/wrong-type fields, invalid/unknown ID, not-found/duplicate/DB-failure cases as applicable. Store status, selected headers, canonical JSON/schema, database before/after diffs, emitted event recipients/payloads, SMTP records and query counts. Normalize only documented nondeterminism (timestamps, generated IDs/tokens) while asserting their formats, relations and expiry. Snapshot legacy error messages and aliases. Do not replace current behavior with desired behavior in characterization expectations.

## Prioritized scenario matrix

| Priority | Area / IDs | Cases | Assertions |
|---|---|---|---|
| P0 | Auth API-003–014 | Normal/special login, missing config, all lockout ladder boundaries/reset windows, spoofed devices, OTP expired/reused/wrong/unverified, reset wrong email/non-HOST | Existing status/body, account queries, secret-vs-login password changes, stamps/revocation; record recovery no-op separately |
| P0 | All session APIs | Ten roles, own/other records, missing/changed brand, account deletion/rename/role/password change, DB outage/retry | 401/403/503 and Retry-After, no forbidden rows/events; session does not become trusted during failure |
| P0 | Users API-015–018 | Duplicate username/email/phone, every role, brand validity, last/other HOST cases, assigned calls, audit FK references | Response redaction, hashes, protected deletion, reassignment, socket logout, rollback |
| P0 | Orders API-107–114 | Every source status × hold/bill/complete/cancel/revert, owner/other/company access, missing remarks, invalid brand/location, concurrent transitions, credential changes mid-request | Exact permitted transitions, untouched fields, holds chronology, scoped events, atomic rollback and bounded P2034 |
| P0 | Calls/services bulk API-039/073 | Mixed eligible/ineligible IDs, duplicate IDs, empty/malformed IDs, no/one/other HOST, wrong secret, concurrent status change, mail/notification failure after commit | Deleted subset, counts/export data, retained audit, current counter behavior, conditional broadcast; distinguish committed 500 from rollback |
| P0 | Public/share API-074–086 | Each token type × alias, expired/tampered/used/missing token, DB vs cookie/query token, simultaneous submit, process restart/cache threshold, unknown creator fallback | Current accepted types/TTL, one-use weaknesses explicitly tracked, exact inserted linked records, publicAccessToken cookie flags, recipient events |
| P1 | Calls API-019–028 | Created/assigned engineer scope, completion/visited ownership, pending/completed/DC combinations, duplicate phone+category and repeat requests | Call snapshot fields, timestamps/remarks/history, atomic counter and notification recipient/payload behavior |
| P1 | Customers API-029–035 | Phone-linked and legacy unlinked interactions, engineer visibility, call/service cursor exhaustion, include flags, limits 1/100/oversized/zero/array/negative, duplicate phone edits | Both result streams independently bounded/sorted, next cursors, profile/counter semantics |
| P1 | Carry-in API-065–073 | Pending edit, checked/repair/warranty annotations, complete then collect; invalid state and each role, parallel completion | Current state/remark rules, actor/timestamps, conflicts, emitted service payload |
| P1 | Sales API-087–095 | GST valid/invalid/duplicate case/whitespace, optional contact/location fields, visit/call types/geolocation, search, invalid/repeated/impossible/reversed dates | Exact report/detail/log counts, stable ordering, Asia/Kolkata date boundaries, raw parameterization, post-write report consistency |
| P1 | Reference API-045–064/096–106 | Public/protected category aliases, active/inactive/reactivate/duplicate/delete, dependent cities/areas/brand/location orders, x-requested-with | Exact differing auth rules, soft/hard/cascade effects, 400/404/409/500 shapes and events |
| P1 | Products API-100–102 | Merge/replace, duplicate trimmed codes, empty list, 10,000/10,001, long code/configuration, failure mid-write | Atomic replacement, preservation of existing merge behavior, count/result shape and retry semantics |
| P1 | Notifications API-040–044 | Own/other username, unread count/list order/limit, already read/deleted, bulk >100, empty/mixed IDs | Ownership filter on every mutation, no private data, current missing-ID semantics, hourly retention |
| P1 | Socket flows | Missing/invalid JWT, allowed/denied recipients for every emitted literal and dynamic event, reconnect, role/brand change, expiry and disconnect | handshake error, server-derived rooms, no unauthorized payloads, call_removed/order_removed, force_logout, timer disposal |
| P1 | DB transactions | Unique conflict, P2034 success at attempts 1/2/3 then exhaustion, non-P2034 no replay, lost connection, concurrent interaction upsert | Same tx client, real rollback, no double counters/rows, safe retry rules; mocks alone insufficient |
| P2 | Jobs/SMTP/lifecycle | Clock boundary before/after expiry, overlapping keep-alive, disabled interval, >1000 share cache, sendMail timeout/failure, SIGINT/SIGTERM/unhandled rejection | Current retention and failure outcomes, no misleading success assumptions, timer/process cleanup |
| P2 | Health/CORS/global errors | /live with unavailable DB, /health retry failures, prod/dev origins including IPv4 loopback, no Origin, OPTIONS/HEAD, malformed JSON/oversized input, unknown paths | Wire status/content-type/cache headers, production error details current behavior, CORS errors and 404 order |
| P2 | Controlled performance | Same restored snapshot/workload per 07 | P50/P95/P99, per-endpoint DB query count, RSS/heap and CPU, error rate; report variance and unexplained regressions |

## End-to-end workflows

1. HOST creates users/reference data → ADMIN creates and assigns call → ENGINEER sees scoped call and marks visit/completion → ADMIN completes DC → HOST exports/deletes → verify audit, notifications, SMTP and other user sockets.
2. Customer creates service through each public link alias → staff inspect/repair/warranty → complete → deliver → HOST deletes eligible services → verify customer counters/history/export/audit semantics.
3. Sales user/public link creates firm → visit/call logs with coordinates → report/search → order creation with brand/location → hold → bill → complete; separate cancel and HOST reversion branches. Company sees only brand records; personal users see only their orders.
4. Login all tabs → account role/brand/username/password changes → old JWT rejection and socket revocation → new login; special admin recovery current no-op recorded, not silently fixed.

## Bug policy and acceptance evidence

Reference BUG-001–012 in 01. Characterization tests document actual current behavior including defects. A security-sensitive defect should not be declared desirable or spread into new architecture by assumption: explicitly decide whether to preserve for extraction or approve a separate fix with changed expectations and risk review. No undocumented fixes.

For each API/OP/FN/RULE/DB/EVENT ID track original source hash, proposed and actual symbols, test IDs, result artifact, preservation/split/merge/retirement reason, intentional difference approval and reviewer. HTTP schemas and counts alone cannot prove state, authorization or event equivalence. Route coverage must be 114/114 with the full required scenario matrix, not one smoke test per module.

<!-- artifact supplement -->
## Legacy artifact disposition

The canonical src and npm-start dist/index.js each register 114 route pairs. A separately invocable legacy dist/src/index.js registers nine routes, including **two additional route pairs** (116 across all variants). It does not run via current npm start; deployment use is unverified. Do not merge its insecure auth/response behavior into the canonical baseline. All 239 generated function bodies and 218 generated database sites are recorded separately in baseline.json.artifactInventory to avoid duplicate source counts. Generated source-map JSON embeds historical source; maps are hashed artifacts, not independent executing implementations.

Verify deployment command/manifests before choosing to preserve or archive this variant. If still used, separately characterize all nine legacy handlers (including seven route-pair overlaps with different auth/contracts) and add API-LEGACY-001/002 to acceptance. Do not run its unauthenticated write paths against production to determine usage.
