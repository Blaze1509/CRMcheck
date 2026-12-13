# CRM redesign tracker

Reference: user-supplied CRM image; visual direction only. Existing Deep Infotech / CallFlow content, routes, permissions, data and workflows remain authoritative.

## Baseline — 13 December 2026

- React 19, React Router 7, Vite, Tailwind 3, Zustand, Axios, Socket.IO; GSAP and spreadsheet libraries already installed.
- 19 routes, 19 page components, 34 shared component files. No AGENTS.md found in the workspace. Working tree clean before implementation.
- Lazy business routes, conditional desktop/mobile rendering, shared request caches, dynamic spreadsheet imports and real-time refresh hooks must remain intact.
- Production build passes: entry JS 468.42 kB / 155.95 kB gzip; CSS 48.32 kB / 8.75 kB gzip. Existing lazy ExcelJS chunk warning.
- 27/27 existing Node tests pass. Existing lint: 56 errors / 12 warnings (unused variables, empty catch blocks, hook dependencies).
- Existing UI: horizontal role-dependent navigation, red accents, duplicated literal theme values, inconsistent large page margins, oversized modal animation and button scaling. Public forms and separate admin authentication have independent layouts.

## Implementation batches

| Batch | Status | Evidence |
|---|---|---|
| Route/component audit and performance baseline | Verified | 19 routes, 34 existing shared components; build/tests; baseline bundle and browser artifacts |
| Central tokens and reusable component styles | Verified | tokens.css, Tailwind semantic utilities, index.css |
| Responsive application shell and role navigation | Verified | 57 route/viewport checks, desktop collapse/mobile Escape, nine roles |
| All page and custom component migration | Verified | All 19 pages, 67 dialog instances, normalized source preservation audit |
| Browser coverage, role/responsive/interaction checks | Verified within stated limits | Chrome route coverage and workflows; real Socket.IO/Excel fixture tests; see report for live/device limits |
| Final report and future page guidance | Complete | CRM_REDESIGN_REPORT.md; committed evidence summary |

## Route coverage (before = after)

| Route | Page | Existing access |
|---|---|---|
| `/login` | Login | Public |
| `/forgot-password` | ForgotPassword | Public, existing auth initialization |
| `/share/:linkId` | PublicCallForm | Shared link |
| `/share/sales/:linkId` | PublicSalesForm | Shared link |
| `/share-service/:linkId` | PublicServiceForm | Shared link |
| `/secreturl` | AdminLogin | Independent admin authentication |
| `/secreturl/manage` | AdminUserManagement | Existing independent admin session |
| `/` | Dashboard (Call Management) | Signed in; existing sales/account role redirects |
| `/sales-dashboard` | SalesDashboard | HOST, SALES_EXECUTIVE, TALLY_CALLER, SALES_ADMIN |
| `/orders` | OrdersPage | HOST, ACCOUNTANT, SALES_EXECUTIVE, COMPANY_PAYROLL, SALES_ADMIN, COMPANY_BASED_ACCESS |
| `/profile` | Profile | Signed in |
| `/users` | UserManagement | HOST; additional existing security challenge |
| `/analytics` | EngineerAnalytics | HOST |
| `/customers` | CustomerDirectory | HOST |
| `/carry-in-service` | CarryInService | Signed in |
| `/dc` | DCPage | HOST, ADMIN |
| `/settings/categories` | CategorySettings | HOST |
| `/settings/brands` | BrandSettings | HOST |
| `/settings/locations` | LocationSettings | HOST |

## Verification boundaries

Browser fixtures are isolated test data intercepted inside the browser; application data sources remain unchanged. No live credentials or backend/database mutations are authorized or needed for this presentation change. Report fixture validation separately from live integrations. No claim of real-device or unavailable browser testing.

## Final checkpoint

Implementation complete. Production build and 27 Node tests pass. Existing lint diagnostics remain unchanged. Chrome checks cover 19 routes at three widths, nine role menus/access redirects, five representative workflows, keyboard dialogs, mobile navigation, real-time events and Excel export. See the report for unverified live-data, conditional-branch and platform coverage. No backend, auth/store/API/hook or dependency-manifest changes.
