# Claude Code workflow for Tutu Futu CRM

Which skill or agent to use at each stage of the product lifecycle. Skills are typed as `/name <arguments>`; agents are started by Claude (or on request: "use the qa-engineer agent to …"). All project skills and agents live in `.claude/` (local, git-ignored); a backup is in `D:\Backups\callflow-claude-config\`.

## Lifecycle at a glance

| Stage | Use | What you get |
|---|---|---|
| Idea, client request or complaint | `/business-analysis <request>` | Requirement in `docs/requirements/` with roles, rules, acceptance criteria and open questions |
| Plan a feature | `/feature-planning <requirement>` | Plan in `docs/features/`, ordered tasks, test plan, tracker entry. Uses `/impact-analysis`, `feature-dev:code-architect` |
| Build an endpoint end to end | `/add-endpoint <METHOD /path> <roles>` | Route, socket event, store, listener, role gating, docs |
| Fix a bug | `/fix-bug <symptom>` | Root cause, minimal fix, regression steps |
| Change the database | `/db-change <change or error>` | Reviewed plan, staging-first migration, rollback |
| Write or run tests | `/test-engineering <target>` | Test plan (`qa-engineer`), tests in the existing `node:test` style, results |
| Check before reporting done | `/verify` | Typecheck, lint changed files, build, manual checklist |
| Code review | `/code-review`, `pr-review-toolkit:*` agents | Bugs, simplifications, silent failures, type design |
| Security | `/security-review`, `rbac-auditor` agent, `security-guidance` plugin (automatic on edits and commits) | Vulnerabilities, permission mismatches |
| Business-rule check | `crm-domain-reviewer` agent | Workflow and data-convention violations, open assumptions |
| Measure staging | `/staging-check smoke \| perf \| cold` | Fingerprint, role journeys, browsers/devices, comparison with baseline |
| Investigate slowness | `/performance-audit <symptom>` | Bottleneck (infrastructure vs code), smallest change, before/after record |
| Infrastructure, CI, monitoring | `/devops-engineering <change>` | Reviewed steps, staging first, rollback, cost |
| Dependencies | `/deps-review [backend\|frontend\|both]` | Read-only audit with safe update batches |
| Release | `/release staging \| production <commit>` | Gates, release notes, go/no-go, rollback |
| Something is broken in production | `/incident <symptom>` | Triage, evidence, mitigation, post-incident review |
| Find code fast | `api-explorer` agent | `file:line` for routes, helpers, events |

## Specialised read-only agents

| Agent | Use it for |
|---|---|
| `mvc-equivalence-auditor` | After the MVC code lands: compare against [contracts/pre-mvc-contract.md](contracts/pre-mvc-contract.md) |
| `qa-engineer` | Test plans, acceptance criteria, coverage gaps, running unit tests |
| `database-engineer` | Schema, queries, indexes, raw SQL, pooling, migration safety, database error diagnosis (writes read-only SQL for you to run) |
| `devops-engineer` | Hosting, deployment, CI/CD, monitoring, backups, cost (official sources) |
| `performance-engineer` | Analysing benchmark results and tracing slow requests to code |
| `api-explorer`, `rbac-auditor`, `crm-domain-reviewer` | Existing: locating code, permission audits, business-rule review |

## Rules that apply everywhere
- Staging only for testing (`crmcheck.netlify.app`, `crmback-8jrt.onrender.com`); production is never touched without an approved release.
- Credentials only through environment variables or the conversation, never in files. If a login fails, stop and report.
- Code, schema, dependency, deployment and paid-plan changes need explicit approval; the guard hook blocks destructive database commands and asks before pushes, deploys and dependency changes.
- New `docs/*.md` and `*.sql` files are git-ignored; force-add them when they should be shared.
- Update the task tracker in [roadmap.md](roadmap.md) after each completed task.

## Pending updates
- **After the MVC merge:** update `CLAUDE.md` (backend layout, tests), `/verify` (add `npm test`), `/add-endpoint`, `/fix-bug`, `/db-change`, `/test-engineering` and the agents' file references (marked "Post-MVC" inside each).
- **After the hosting decision:** `/release`, `/devops-engineering`, `/incident` and the `devops-engineer` agent ("Post-hosting-decision" notes).
- **Agent discovery:** verified 2026-12-12 after a restart: 14 skills, 8 agents and 9 plugins load. Each new agent completed a small real task (contract counts, test run with acceptance criteria, raw SQL inventory, Netlify header check from official docs, request-count estimates). A newly added agent still needs a restart before it appears.

## Avoiding overlap
- `qa-engineer` plans tests and runs the suites; `pr-review-toolkit:pr-test-analyzer` reviews a PR's test coverage. Use the first before writing code, the second on a finished diff.
- Each engineering skill delegates review to its matching agent (`/db-change` → `database-engineer`, `/devops-engineering` → `devops-engineer`, `/performance-audit` → `performance-engineer`); call the agent directly only for a read-only question.
- The plugin versions of `code-review` and `code-simplifier` are disabled on purpose; use the built-in `/code-review` and `/simplify`.
- Frontend unit tests run with `npm --prefix frontend test` (node:test, `frontend/tests/`); backend with `npm --prefix backend test`.
