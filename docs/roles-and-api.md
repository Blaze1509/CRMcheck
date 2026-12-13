# Roles, permissions and API map

All routes are in `backend/src/index.ts`. Grep for `app.<verb>('<path>'` to find a handler. "Auth" means `authMiddleware` (any valid JWT) with no role check.

## Roles

Valid DB roles, from the whitelist in `POST/PUT /users`: `HOST`, `ADMIN`, `ENGINEER`, `SALES_EXECUTIVE`, `SALES_ADMIN`, `TALLY_CALLER`, `ACCOUNTANT`, `COMPANY_PAYROLL`, `COMPANY_BASED_ACCESS`.

`SPECIAL_ADMIN` is **not a DB user**. It is a single account whose credentials come from env vars (`SPECIAL_ADMIN_*`). It logs in at `/secreturl` → `/auth/special-admin-login` and can only manage users (`/secreturl/manage`). Its token is kept in `localStorage.adminToken`, separate from the main auth store.

| Role | Landing page | Can do (verified from route guards) |
|---|---|---|
| HOST | `/` Dashboard | Everything: user management, settings (categories, brands, locations), analytics, customer directory, bulk deletes (with secret password), order edit and revert |
| ADMIN | `/` | Calls: edit, assign, DC. Edit carry-ins and customers. List users |
| ENGINEER | `/` | `GET /calls` is filtered to calls they created or are assigned to. Complete or mark visited on their assigned calls. Create calls and carry-ins. Carry-in `check` |
| SALES_EXECUTIVE, TALLY_CALLER | `/sales-dashboard` | Create and list sales entries, log visits and calls, add cities and areas. SALES_EXECUTIVE also creates orders and sees **only their own** orders |
| SALES_ADMIN | `/sales-dashboard` | All of the above, plus edit sales entries, full sales logs, and order actions (hold/bill/complete) |
| ACCOUNTANT | `/orders` | Order actions (hold/bill/complete) on all orders. List users |
| COMPANY_PAYROLL | `/orders` | Create orders, see only their own |
| COMPANY_BASED_ACCESS | `/orders` | See orders where `Order.brandName == User.brandName` (the brand is required when the user is created) |

Order role constants: `ORDER_PAGE_ROLES` (view, create, cancel) and `ORDER_ACTION_ROLES = HOST, ACCOUNTANT, SALES_ADMIN` (hold, bill, complete, set `calledBy`).

Role checks are duplicated in three places that must stay in sync:
1. Backend `requireRole([...])` or inline role arrays.
2. `frontend/src/App.jsx` `<ProtectedRoute allowedRoles>` and the `/` redirect logic.
3. `frontend/src/components/Navbar.jsx` (per-link role conditions, `HIDE_MAIN_DASHBOARD`, `SALES_DASHBOARD_ROLES`, `ORDERS_ROLES`).

## Endpoint map (grouped by domain)

| Domain | Endpoints | Guard |
|---|---|---|
| Health | `GET /health` | public |
| Auth | `POST /auth/login`, `GET /auth/rate-limit-status` | public, rate-limited |
| | `GET /auth/me`, `POST /auth/verify-secret` | Auth |
| | `POST /auth/forgot-password`, `/auth/verify-otp`, `/auth/reset-password`: email OTP to reset the **secret password** of the logged-in user (not a logged-out password recovery) | Auth |
| | `POST /auth/special-admin-login`, `-verify-secret`, `-request-otp`, `-verify-otp`, `-update-credentials` | public, env-credentialed. `update-credentials` is a stub that changes nothing |
| Users | `GET /users` | HOST, ADMIN, SPECIAL_ADMIN, SALES_ADMIN, ACCOUNTANT |
| | `POST/PUT/DELETE /users[/:id]` | HOST, SPECIAL_ADMIN. Edit or delete emits `force_logout` to that user's socket |
| Calls | `GET /calls`, `POST /calls`, `POST /calls/check-duplicate`, `PUT /calls/:id/increment` | Auth |
| | `POST /calls/:id/complete`, `/visited` | assignee or HOST/ADMIN (checked in the handler) |
| | `PUT /calls/:id`, `POST /calls/:id/assign`, `GET /calls/dc`, `POST /calls/:id/complete-dc` | HOST, ADMIN |
| | `POST /calls/bulk-delete` | HOST + secret password. Emails the other HOSTs |
| Customers | `GET /customers`, `/customers/phone/:phone`, `/carry-in-customers/phone/:phone`, `/customers/directory` | Auth |
| | `GET /customers/analytics` | HOST. `PUT /customers/:id`: HOST, ADMIN |
| Analytics | `GET /analytics/engineers`, `/analytics/deletion-history`, `/analytics/service-deletion-history` | HOST |
| Notifications | `GET /notifications`, `/unread-count`, `PUT /:id/read`, `DELETE /:id`, `POST /bulk-delete` | Auth. `GET` is filtered to `userId == username`. Ownership checks on the write routes were not verified |
| Lookups | `GET /cities`, `/areas`, `/categories`, `/service-categories` | **public** |
| | `GET /*/protected` | Auth |
| | create, update, delete | mostly HOST. Cities and areas can be created by sales roles too |
| Carry-in | `GET/POST /carry-in-services`, `/:id/complete`, `/deliver`, `/warranty`, `/repairing` | Auth |
| | `/:id/check` | HOST, ADMIN, ENGINEER. `PUT /:id`: HOST, ADMIN. `bulk-delete`: HOST + secret |
| Share links | `POST /share/create-link`, `/share/create-service-link`, `/share/create-sales-link` | Auth. Each returns a 24h JWT link |
| | `GET /share/:linkId`, `/share-service/:linkId`, `/share/sales/:linkId`, and their `/submit` variants | public. The link JWT is the credential, and the one-time-use list is kept in memory |
| | `POST /api/public/create-access-token`, `GET /api/public/cities`, `/areas` | public. Sets a 1h httpOnly `publicAccessToken` cookie |
| Sales | `GET/POST /sales-entries`, `GET /:id`, `POST /:id/visit`, `POST /:id/call`, `GET /sales-logs` | HOST, SALES_EXECUTIVE, TALLY_CALLER, SALES_ADMIN |
| | `PUT /sales-entries/:id`, `GET /sales-logs/full` | HOST, SALES_ADMIN |
| | `GET /sales-entries/search` | sales roles, plus ACCOUNTANT and COMPANY_PAYROLL (used by the order form) |
| Brands, Locations | `GET /brands`, `/brands/:brandName/products`, `/locations` | Auth. Writes: HOST |
| Orders | `GET/POST /orders`, `POST /:id/cancel` | `ORDER_PAGE_ROLES` |
| | `POST /:id/hold`, `/bill`, `/complete` | `ORDER_ACTION_ROLES` |
| | `PUT /orders/:id`, `POST /:id/revert` (+ secret) | HOST |

## Socket.IO events

Server → all clients (`emitToAll`): `user_*`, `call_created|updated|assigned|completed|visited`, `dc_completed`, `calls_bulk_deleted`, `customer_updated`, `service_created|updated`, `services_bulk_deleted`, `city_*`, `area_*`, `category_*`, `service_category_*`, `brand_*`, `location_*`, `sales_entry_*`, `sales_log_created`, `order_*`, `notification_created`.
Server → one user: `force_logout` (via the `userSockets` map, which is filled by the client's `register` event).
Client handlers: `frontend/src/hooks/useSocket.js` → `handle*` methods on each Zustand store.
