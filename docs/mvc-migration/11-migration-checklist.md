# Migration verification checklist

## Audit phase completed

- [x] Inventory and hash all first-party backend files including generated/operational artifacts.
- [x] Enumerate 114 explicit source API registrations, original order, middleware, exact handler and response/query/payload expressions.
- [x] Assign FN/OP/DB/RULE/EVENT/MODEL/file IDs and proposed destinations.
- [x] Record count methodology, classification limits, runtime uncertainties and separate defect register.
- [x] Execute existing local unit/mock tests with DB test disabled: 21 pass, 1 skip.
- [x] Execute no-emit typechecks and non-mutating migration-history check; record existing failure.
- [x] Document measured partial coverage; mark whole-backend coverage and performance unavailable.
- [x] Cross-check IDs, route counts/sets, file hashes, mappings and document presence.
- [x] Leave application code, database schemas/data and migration implementation untouched.

## Required before implementation / acceptance (pending)

- [x] Obtain explicit user approval to begin MVC implementation (user: “start now make sure to do correctly”).
- [ ] Confirm intended deployed entry artifact and reconcile stale dist variants; freeze source/lock/toolchain and production config names without secrets.
- [ ] Review semantic business-operation/rule classification and assign domain owners; maintain before IDs through split/merge/rename.
- [ ] Provide isolated restorable database/SMTP/socket harness; reconcile database migration history in a separate approved workstream.
- [ ] Capture every endpoint contract/role/validation/error scenario and real DB/event state effects in the plan.
- [ ] Measure full-source coverage with an all-files denominator and a repeatable performance before-run.
- [ ] Agree performance budgets from before-run distributions and fixture manifests.

## Per module extraction

- [ ] Preserve HTTP methods, paths, aliases, registration order, implicit HEAD, preflight and catch-all behavior.
- [ ] Preserve middleware order and all authentication, permission, ownership, brand and secret checks.
- [ ] Preserve input coercion/default/trim/regex/date/state rules and error response semantics; classify intentional fixes separately.
- [ ] Preserve ORM select/include/order/cursor/cascade behavior and raw SQL parameterization.
- [ ] Preserve transaction boundaries, retry eligibility/counts, rollback and partial post-commit failures.
- [ ] Preserve response status/body/header/cookie and nondeterminism constraints.
- [ ] Preserve every socket event/payload/recipient/removal/logout and SMTP side effect; include negative recipient assertions.
- [ ] Preserve cleanup timing/retention, disabled mode, concurrency guards and shutdown outcomes.
- [ ] Resolve every original FN/OP/RULE/DB/EVENT to destination symbol(s), tests or approved retirement. File/function count changes need explanations, not numerical equality.
- [ ] Run existing tests plus characterization, integration, API contract, RBAC, socket and E2E suite before advancing.

## Final post-migration acceptance

- [ ] 114/114 original APIs accounted for and preserved, including aliases/internal health/share surfaces and artifact review.
- [ ] 100% of operation traceability units and semantically reviewed business capabilities accounted for; every split/merge traceable.
- [ ] No missing auth/RBAC/validation/error, DB/schema behavior, socket or integration behavior.
- [ ] No unapproved API or database state differences across identical fixtures.
- [ ] All existing and required new characterization/regression tests pass; no ignored/accidental skip masquerades as pass.
- [ ] Security review: full role/record matrix, token replay/expiry/config paths, injection/mass assignment/error leaks, package-lock vulnerability scan (with date/advisory source), secret scan and changed-boundary review. Existing findings tracked separately; no new identified vulnerabilities. No online advisory scan was executed in this audit.
- [ ] Performance compared on identical manifests; every latency/query/memory/CPU/error-rate difference explained and within agreed budget.
- [ ] Fresh isolated schema deployment/restore validated after separately approved history reconciliation; no production reset.
- [ ] baseline.json After metrics and actual mapping/test/evidence fields populated with no orphan original IDs.
- [ ] Intentional differences explicitly justified and approved; deployment/rollback artifacts reviewed.
- [ ] User approves release after reviewing concrete acceptance evidence.

Implementation status is recorded in 13-implementation-progress.md. Full release acceptance remains pending; mapping/source checks and selected database tests do not complete every acceptance item.

<!-- artifact supplement -->
## Legacy artifact gate

- [ ] Explicitly disposition all nine legacy handler variants and two extra route pairs; no legacy function/artifact is silently dropped.
- [ ] Review deployment command and prove legacy insecure server is not selected; otherwise separately approve contract/policy handling.

<!-- current-implementation -->
## Current implementation checks

- [x] Extract all 114 canonical routes preserving global order and middleware arrays.
- [x] Preserve 306 original function bodies and review six lifecycle rewrites; map all 312 original functions and 956 operation units.
- [x] Separate app construction, bootstrap, config, controllers/routes, services, policies, middleware, repositories/validators/errors, mail/sockets/jobs.
- [x] Pass typecheck, build, compiled app smoke and 37 default regression checks; two opt-in tests skip by default.
- [x] Execute the opt-in database scenarios and report integration against a uniquely marked disposable PostgreSQL cluster, then stop/remove it.
- [x] Capture two-order local performance/query/CPU/RSS evidence and retain its unresolved timing warnings.
- [x] Keep application schema, migration SQL, dependency lockfile and production data unchanged.
- [ ] Complete the remaining role/state/event/email/end-to-end/security matrix.
- [ ] Resolve production migration-history and performance acceptance gates; review legacy artifacts before release.
