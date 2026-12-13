# Pre-MVC backend contract snapshot

Reference for the MVC functional-equivalence audit. **Do not edit by hand**: regenerate with the scripts in `.claude/contracts/` (local, git-ignored).

- Code: commit `90a0224`, `backend/src/index.ts (pre-MVC single-file layout)`, generated 2026-12-12 by static extraction (`extract-contract.cjs`).
- Response shapes: staging `https://crmback-8jrt.onrender.com` as role `HOST`, 2026-12-12 (`response-shapes.cjs`): **key names and value types only, no values**.
- Machine-readable copies: `.claude/contracts/pre-mvc-90a0224.json`, `.claude/contracts/response-shapes-staging-host-90a0224.json`.
- Extraction is pattern-based: it can miss logic expressed unusually (for example roles checked through a helper with another name). The equivalence audit must read handlers, not only diff this file.

## Totals
| Routes | Public (no auth middleware) | Mutating (non-GET) | Distinct socket events emitted | Scheduled jobs |
|---|---|---|---|---|
| 114 | 21 | 73 | 38 | 5 |

## Role constants
| Constant | Roles |
|---|---|
| `ORDER_PAGE_ROLES` (index.ts) | HOST, ACCOUNTANT, SALES_EXECUTIVE, COMPANY_PAYROLL, SALES_ADMIN, COMPANY_BASED_ACCESS |
| `ORDER_ACTION_ROLES` (index.ts) | HOST, ACCOUNTANT, SALES_ADMIN |
| `ORDER_READ_ROLES` (utils/authorization.ts) | HOST, ACCOUNTANT, SALES_EXECUTIVE, COMPANY_PAYROLL, SALES_ADMIN, COMPANY_BASED_ACCESS |
| `ORDER_WRITE_ROLES` (utils/authorization.ts) | HOST, ACCOUNTANT, SALES_ADMIN |

Valid database roles (user create/update whitelist): HOST, ADMIN, ENGINEER, SALES_EXECUTIVE, ACCOUNTANT, COMPANY_PAYROLL, TALLY_CALLER, SALES_ADMIN, COMPANY_BASED_ACCESS. `SPECIAL_ADMIN` is environment-configured (id -1).

## Authentication and session contract
- `authMiddleware` → `utils/sessionAuth.ts authenticateSession`: HS256 JWT with integer `id`, re-reads the user on **every request** and compares a credential stamp (HMAC of the password hash) plus id, username, role and brandName. Fails closed with 503 `AUTH_SERVICE_UNAVAILABLE` if the database is unreachable.
- Login issues a 7-day JWT `{id, username, role, brandName?, credentialStamp}`; response `{token, user{...}}`.
- Progressive rate limiter (`utils/progressiveLimiter.ts`): actions login, verify-secret, special-admin-login, special-admin-secret, special-admin-otp; key = action + device fingerprint.
- Destructive HOST actions re-verify the secret password (`verifyHostCredential`, then `assertHostCredentialUnchanged` inside the write transaction).
- Every response carries `Cache-Control: private, no-store`.

## Socket.IO contract
- Handshake: io.use(authenticateSession on handshake.auth.token); joins room user:<id>; session-expiry timer emits force_logout.
- Delivery filter: utils/authorization.ts canReceiveEvent; ENGINEER gets call_removed, scoped order roles get order_removed.
- Server → client `force_logout`: user edit/delete (`revokeSockets`) and session expiry.
- Emitted events (38): `area_created`, `area_deleted`, `area_updated`, `brand_created`, `brand_deleted`, `brand_updated`, `call_assigned`, `call_completed`, `call_created`, `call_updated`, `call_visited`, `calls_bulk_deleted`, `category_created`, `category_deleted`, `category_updated`, `city_created`, `city_deleted`, `city_updated`, `customer_updated`, `dc_completed`, `location_created`, `location_deleted`, `location_updated`, `notification_created`, `order_created`, `order_updated`, `sales_entry_created`, `sales_entry_updated`, `sales_log_created`, `service_category_created`, `service_category_deleted`, `service_category_updated`, `service_created`, `service_updated`, `services_bulk_deleted`, `user_created`, `user_deleted_broadcast`, `user_updated`.
- Frontend listeners (`useSocket.js`, 36): `brand_created`, `brand_deleted`, `brand_updated`, `call_assigned`, `call_completed`, `call_created`, `call_removed`, `call_updated`, `call_visited`, `calls_bulk_deleted`, `category_created`, `category_deleted`, `category_updated`, `customer_updated`, `dc_completed`, `force_logout`, `location_created`, `location_deleted`, `location_updated`, `notification_created`, `order_created`, `order_removed`, `order_updated`, `sales_entry_created`, `sales_entry_updated`, `sales_log_created`, `service_category_created`, `service_category_deleted`, `service_category_updated`, `service_created`, `service_updated`, `services_bulk_deleted`, `user_created`, `user_deleted`, `user_deleted_broadcast`, `user_updated`.
- **Emitted but never listened to:** `area_created`, `area_deleted`, `area_updated`, `city_created`, `city_deleted`, `city_updated` → other users' city/area lists do not update live (pre-existing gap).
- **Listened to but never emitted by `emitToAll`:** `call_removed`, `force_logout`, `order_removed`, `user_deleted`. `call_removed`, `order_removed` and `force_logout` are sent per socket (expected). `user_deleted` is a dead listener: the server emits `user_deleted_broadcast` (since Dec 2025), which the frontend also handles.

## Scheduled jobs
| index.ts line | Interval | Calls | Database |
|---|---|---|---|
| 101 | KEEP_ALIVE_INTERVAL (default 240000 ms; 0 disables) | — | $queryRaw |
| 256 | 60 * 1000 ms | — | — |
| 259 | 60 * 60 * 1000 ms | — | — |
| 406 | 60 * 60 * 1000 ms | cleanupOldNotifications, cleanExpiredOTPs, cleanExpiredUsedTokens | — |
| 3054 | 10 * 60 * 1000 ms | — | prisma.publicAccessToken.deleteMany |
| startup | once | cleanupOldNotifications, startKeepAlive | notification.deleteMany (older than 24 h) |

Job effects: notifications older than 24 h are hard-deleted hourly; expired OTPs (in memory) every minute and hourly; the used-share-token set is cleared when it exceeds 1000 entries; expired or used `PublicAccessToken` rows are deleted every 10 minutes; keep-alive runs `SELECT 1`.

## Routes by domain
Columns: guard = authentication and authorization; request = path params / query / body fields read; database = Prisma model operations (`$queryRaw` = raw SQL); writes = status values written; emits = Socket.IO events; leaks = places returning raw error text.

### Health (2)
| Method + path | Line | Guard | Request (params / query / body) | Database | Writes | Emits | HTTP codes | Side effects | Leaks | Frontend callers |
|---|---|---|---|---|---|---|---|---|---|---|
| `GET /live` | 486 | **public** | — | — | — | — | — | — |  | — |
| `GET /health` | 489 | **public** | — | $queryRaw, withRetry() | — | — | 500 | — | 1 | — |

### Auth (12)
| Method + path | Line | Guard | Request (params / query / body) | Database | Writes | Emits | HTTP codes | Side effects | Leaks | Frontend callers |
|---|---|---|---|---|---|---|---|---|---|---|
| `GET /auth/rate-limit-status` | 513 | **public** | q: action, identifier | — | — | — | — | — |  | pages/Login.jsx, pages/UserManagement.jsx |
| `POST /auth/login` | 526 | **public**<br>inline: role === COMPANY_BASED_ACCESS<br>rate-limit: login | b: username, password | user.findUnique, withRetry() | — | — | 400, 429, 500, 503 | issues JWT, bcrypt |  | store/authStore.js |
| `GET /auth/me` | 608 | auth | — | — | — | — | 404 | — |  | store/authStore.js |
| `POST /auth/verify-secret` | 614 | auth<br>inline: role === HOST<br>rate-limit: verify-secret | b: secretPassword | user.findUnique | — | — | 400, 401, 404, 429, 500 | bcrypt |  | components/BrandProductImportModal.jsx, pages/CarryInService.jsx, pages/Dashboard.jsx, pages/OrdersPage.jsx, pages/SalesDashboard.jsx, pages/UserManagement.jsx |
| `POST /auth/special-admin-login` | 671 | **public**<br>rate-limit: special-admin-login | b: username, password | — | — | — | 400, 429, 503 | issues JWT |  | pages/AdminLogin.jsx |
| `POST /auth/special-admin-verify-secret` | 726 | **public**<br>rate-limit: special-admin-secret | b: secret | — | — | — | 400, 429 | — |  | pages/AdminLogin.jsx |
| `POST /auth/special-admin-request-otp` | 762 | **public** | b: email, secret | — | — | — | 400, 401, 500 | email, otpCache |  | pages/AdminLogin.jsx |
| `POST /auth/special-admin-verify-otp` | 821 | **public**<br>rate-limit: special-admin-otp | b: email, otp, token | — | — | — | 400, 429 | otpCache |  | pages/AdminLogin.jsx |
| `POST /auth/special-admin-update-credentials` | 873 | **public** | b: email, otp, token, newUsername, newPassword | — | — | — | 400 | otpCache |  | pages/AdminLogin.jsx |
| `POST /auth/forgot-password` | 926 | auth<br>inline: role !== HOST | b: email | user.findUnique | — | — | 400, 401, 403, 404, 500 | email, otpCache |  | pages/ForgotPassword.jsx |
| `POST /auth/verify-otp` | 1007 | auth | b: email, otp, token | user.findUnique | — | — | 400, 401, 500 | otpCache |  | pages/ForgotPassword.jsx |
| `POST /auth/reset-password` | 1071 | auth<br>inline: role !== HOST | b: email, otp, token, newPassword | user.findUnique, user.update | — | — | 400, 401, 403, 500 | otpCache, bcrypt |  | pages/ForgotPassword.jsx |

### Users (4)
| Method + path | Line | Guard | Request (params / query / body) | Database | Writes | Emits | HTTP codes | Side effects | Leaks | Frontend callers |
|---|---|---|---|---|---|---|---|---|---|---|
| `GET /users` | 1147 | auth<br>requireRole(HOST, ADMIN, SPECIAL_ADMIN, SALES_ADMIN, ACCOUNTANT) | — | user.findMany | — | — | 500 | — | 1 | pages/AdminUserManagement.jsx, store/authStore.js |
| `POST /users` | 1159 | auth<br>requireRole(HOST, SPECIAL_ADMIN)<br>inline: in [HOST, ADMIN, ENGINEER, SALES_EXECUTIVE, ACCOUNTANT, COMPANY_PAYROLL, TALLY_CALLER, SALES_ADMIN, COMPANY_BASED_ACCESS] | b: username, password, email, phone, role, secretPassword, brandName | brand.findFirst, user.create | — | user_created | 201, 400, 500 | bcrypt | 1 | pages/AdminUserManagement.jsx, store/authStore.js |
| `PUT /users/:id` | 1207 | auth<br>requireRole(HOST, SPECIAL_ADMIN)<br>inline: in [HOST, ADMIN, ENGINEER, SALES_EXECUTIVE, ACCOUNTANT, COMPANY_PAYROLL, TALLY_CALLER, SALES_ADMIN, COMPANY_BASED_ACCESS] | p: id<br>b: username, password, email, phone, role, secretPassword, brandName | user.findUnique, brand.findFirst, user.update | — | user_updated, force_logout (revokeSockets) | 400, 404, 500 | bcrypt | 1 | pages/AdminUserManagement.jsx, store/authStore.js |
| `DELETE /users/:id` | 1288 | auth<br>requireRole(HOST, SPECIAL_ADMIN) | p: id | user.findUnique, call.findMany, call.updateMany, deletionHistory.count, serviceDeletionHistory.count, user.delete, serializable transaction | status=PENDING | call_updated, user_deleted_broadcast, force_logout (revokeSockets) | 400, 409, 500 | — |  | pages/AdminUserManagement.jsx, store/authStore.js |

### Calls (11)
| Method + path | Line | Guard | Request (params / query / body) | Database | Writes | Emits | HTTP codes | Side effects | Leaks | Frontend callers |
|---|---|---|---|---|---|---|---|---|---|---|
| `GET /calls` | 1322 | auth<br>inline: role === ENGINEER | — | call.findMany | — | — | 500 | — | 1 | components/AddCallForm.jsx, store/callStore.js, store/dcStore.js |
| `POST /calls` | 1347 | auth | b: customerName, phone, email, address, problem, category, assignedTo, engineerRemark, createdBy | createCallWithCustomer() | — | call_created | 201, 400, 500 | — |  | components/AddCallForm.jsx, store/callStore.js, store/dcStore.js |
| `PUT /calls/:id` | 1388 | auth<br>requireRole(HOST, ADMIN) | p: id<br>b: problem, category, status, assignedTo, customerName, phone, email, address | call.findUnique, call.update | — | call_updated | 400, 404, 500 | — |  | components/AddCallForm.jsx, store/callStore.js, store/dcStore.js |
| `POST /calls/:id/assign` | 1440 | auth<br>requireRole(HOST, ADMIN) | p: id<br>b: assignee, engineerRemark | call.findUnique, call.update | — | call_assigned | 400, 404, 500 | — |  | components/AddCallForm.jsx, store/callStore.js, store/dcStore.js |
| `POST /calls/:id/complete` | 1480 | auth | p: id<br>b: remark, engineerRemark, dcRequired, dcRemark | call.findUnique, call.update | status=COMPLETED | call_completed | 403, 404, 500 | — |  | components/AddCallForm.jsx, store/callStore.js, store/dcStore.js |
| `POST /calls/:id/visited` | 1525 | auth | p: id<br>b: visitedRemark | call.findUnique, call.update | status=VISITED | call_visited | 400, 403, 404, 500 | — |  | components/AddCallForm.jsx, store/callStore.js, store/dcStore.js |
| `GET /calls/dc` | 1580 | auth<br>requireRole(HOST, ADMIN) | q: status | call.findMany | — | — | 500 | — |  | store/dcStore.js |
| `POST /calls/:id/complete-dc` | 1603 | auth<br>requireRole(HOST, ADMIN) | p: id | call.findUnique, call.update | dcStatus=COMPLETED | dc_completed | 400, 404, 500 | — |  | components/AddCallForm.jsx, store/callStore.js, store/dcStore.js |
| `POST /calls/check-duplicate` | 1638 | auth | b: phone, category | call.findFirst | — | — | 400, 500 | — | 1 | components/AddCallForm.jsx |
| `PUT /calls/:id/increment` | 1673 | auth | p: id | call.update, user.findMany, notification.createMany | — | call_updated, notification_created | 400, 404, 500 | — | 1 | components/AddCallForm.jsx, store/callStore.js, store/dcStore.js |
| `POST /calls/bulk-delete` | 1929 | auth<br>requireRole(HOST) | b: callIds, secretPassword | user.findUnique, call.findMany, call.deleteMany, deletionHistory.create, user.findMany, notification.createMany, $transaction | status=COMPLETED, dcStatus=COMPLETED | calls_bulk_deleted | 400, 401, 404, 500 | bcrypt |  | store/callStore.js |

### Customers (7)
| Method + path | Line | Guard | Request (params / query / body) | Database | Writes | Emits | HTTP codes | Side effects | Leaks | Frontend callers |
|---|---|---|---|---|---|---|---|---|---|---|
| `GET /customers/:id/history` | 1752 | auth | p: id | customerHistory() | — | — | 500 | — |  | components/CustomerDetailsModal.jsx, pages/CustomerDirectory.jsx, store/callStore.js |
| `GET /customers` | 1762 | auth | — | customer.findMany | — | — | 500 | — | 1 | components/CustomerDetailsModal.jsx, pages/CustomerDirectory.jsx, store/callStore.js |
| `GET /customers/phone/:phone` | 1771 | auth | p: phone | customer.findUnique | — | — | 400, 404, 500 | — | 1 | store/callStore.js |
| `GET /carry-in-customers/phone/:phone` | 1783 | auth | p: phone | customer.findUnique | — | — | 400, 404, 500 | — | 1 | store/carryInServiceStore.js |
| `GET /customers/analytics` | 1795 | auth<br>requireRole(HOST) | — | customer.findMany | — | — | 500 | — | 1 | — |
| `GET /customers/directory` | 1820 | auth | — | customer.findMany | — | — | 500 | — | 1 | pages/CustomerDirectory.jsx |
| `PUT /customers/:id` | 1843 | auth<br>requireRole(HOST, ADMIN) | p: id<br>b: name, phone, email, address | customer.update | — | customer_updated | 400, 404, 500 | — | 1 | components/CustomerDetailsModal.jsx, pages/CustomerDirectory.jsx, store/callStore.js |

### Analytics (3)
| Method + path | Line | Guard | Request (params / query / body) | Database | Writes | Emits | HTTP codes | Side effects | Leaks | Frontend callers |
|---|---|---|---|---|---|---|---|---|---|---|
| `GET /analytics/engineers` | 1882 | auth<br>requireRole(HOST) | q: days | $queryRaw, engineerAnalyticsQuery() | — | — | 400, 500 | — |  | pages/EngineerAnalytics.jsx |
| `GET /analytics/deletion-history` | 1903 | auth<br>requireRole(HOST) | — | deletionHistory.findMany | — | — | 500 | — | 1 | pages/EngineerAnalytics.jsx |
| `GET /analytics/service-deletion-history` | 1916 | auth<br>requireRole(HOST) | — | serviceDeletionHistory.findMany | — | — | 500 | — | 1 | pages/EngineerAnalytics.jsx |

### Notifications (5)
| Method + path | Line | Guard | Request (params / query / body) | Database | Writes | Emits | HTTP codes | Side effects | Leaks | Frontend callers |
|---|---|---|---|---|---|---|---|---|---|---|
| `GET /notifications` | 2037 | auth | — | notification.findMany | — | — | 401, 500 | — |  | components/NotificationBell.jsx |
| `GET /notifications/unread-count` | 2055 | auth | — | notification.count | — | — | 401, 500 | — |  | components/NotificationBell.jsx |
| `PUT /notifications/:id/read` | 2074 | auth | p: id | notification.update | — | — | 400, 401, 500 | — |  | components/NotificationBell.jsx |
| `DELETE /notifications/:id` | 2100 | auth | p: id | notification.delete | — | — | 400, 401, 500 | — |  | components/NotificationBell.jsx |
| `POST /notifications/bulk-delete` | 2126 | auth | b: notificationIds | notification.deleteMany | — | — | 400, 401, 500 | — |  | components/NotificationBell.jsx |

### Lookups (20)
| Method + path | Line | Guard | Request (params / query / body) | Database | Writes | Emits | HTTP codes | Side effects | Leaks | Frontend callers |
|---|---|---|---|---|---|---|---|---|---|---|
| `GET /cities` | 2156 | **public** | — | city.findMany | — | — | 500 | — | 1 | hooks/useCitiesAndAreas.js, pages/PublicSalesForm.jsx, utils/salesExcelUtil.js |
| `GET /cities/protected` | 2168 | auth | — | city.findMany | — | — | 500 | — | 1 | — |
| `POST /cities` | 2180 | auth<br>requireRole(HOST, SALES_EXECUTIVE, TALLY_CALLER, SALES_ADMIN) | b: name | city.findUnique, city.update, city.create | — | city_created | 201, 400, 500 | — | 1 | hooks/useCitiesAndAreas.js, pages/PublicSalesForm.jsx, utils/salesExcelUtil.js |
| `PUT /cities/:id` | 2219 | auth<br>requireRole(HOST) | p: id<br>b: name | city.update | — | city_updated | 400, 500 | — | 1 | hooks/useCitiesAndAreas.js |
| `DELETE /cities/:id` | 2243 | auth<br>requireRole(HOST) | p: id | city.update, area.updateMany | — | city_deleted | 500 | — | 1 | hooks/useCitiesAndAreas.js |
| `GET /areas` | 2266 | **public** | q: cityId | area.findMany | — | — | 500 | — | 1 | hooks/useCitiesAndAreas.js, pages/PublicSalesForm.jsx, utils/salesExcelUtil.js |
| `GET /areas/protected` | 2286 | auth | q: cityId | area.findMany | — | — | 500 | — | 1 | — |
| `POST /areas` | 2306 | auth<br>requireRole(HOST, SALES_EXECUTIVE, TALLY_CALLER, SALES_ADMIN) | b: name, cityId | city.findUnique, area.findUnique, area.update, area.create | — | area_created | 201, 400, 500 | — | 1 | hooks/useCitiesAndAreas.js, pages/PublicSalesForm.jsx, utils/salesExcelUtil.js |
| `PUT /areas/:id` | 2361 | auth<br>requireRole(HOST) | p: id<br>b: name, cityId | area.update | — | area_updated | 400, 500 | — | 1 | hooks/useCitiesAndAreas.js |
| `DELETE /areas/:id` | 2389 | auth<br>requireRole(HOST) | p: id | area.update | — | area_deleted | 500 | — | 1 | hooks/useCitiesAndAreas.js |
| `GET /categories` | 2406 | **public** | — | category.findMany | — | — | 500 | — | 1 | pages/PublicCallForm.jsx, store/categoryStore.js |
| `GET /categories/protected` | 2418 | auth | — | category.findMany | — | — | 500 | — | 1 | store/categoryStore.js |
| `POST /categories` | 2430 | auth<br>requireRole(HOST) | b: name | category.findUnique, category.update, category.create | — | category_created | 201, 400, 500 | — | 1 | pages/PublicCallForm.jsx, store/categoryStore.js |
| `PUT /categories/:id` | 2469 | auth<br>requireRole(HOST) | p: id<br>b: name | category.update | — | category_updated | 400, 500 | — | 1 | store/categoryStore.js |
| `DELETE /categories/:id` | 2493 | auth<br>requireRole(HOST) | p: id | category.update | — | category_deleted | 403, 500 | — | 1 | store/categoryStore.js |
| `GET /service-categories` | 2515 | **public** | — | serviceCategory.findMany | — | — | 500 | — | 1 | pages/PublicServiceForm.jsx, store/serviceCategoryStore.js |
| `GET /service-categories/protected` | 2527 | auth | — | serviceCategory.findMany | — | — | 500 | — | 1 | store/serviceCategoryStore.js |
| `POST /service-categories` | 2539 | auth<br>requireRole(HOST) | b: name | serviceCategory.create | — | service_category_created | 201, 400, 500 | — | 1 | pages/PublicServiceForm.jsx, store/serviceCategoryStore.js |
| `PUT /service-categories/:id` | 2561 | auth<br>requireRole(HOST) | p: id<br>b: name | serviceCategory.update | — | service_category_updated | 400, 500 | — | 1 | store/serviceCategoryStore.js |
| `DELETE /service-categories/:id` | 2585 | auth<br>requireRole(HOST) | p: id | serviceCategory.update | — | service_category_deleted | 500 | — | 1 | store/serviceCategoryStore.js |

### Carry-in services (9)
| Method + path | Line | Guard | Request (params / query / body) | Database | Writes | Emits | HTTP codes | Side effects | Leaks | Frontend callers |
|---|---|---|---|---|---|---|---|---|---|---|
| `GET /carry-in-services` | 2602 | auth | — | carryInService.findMany | — | — | 500 | — | 1 | store/carryInServiceStore.js |
| `POST /carry-in-services` | 2613 | auth | b: customerName, phone, email, address, category, serviceDescription | createServiceWithCustomer() | — | service_created | 201, 400, 500 | — | 1 | store/carryInServiceStore.js |
| `PUT /carry-in-services/:id` | 2645 | auth<br>requireRole(HOST, ADMIN) | p: id<br>b: customerName, phone, email, address, category, serviceDescription | carryInService.findUnique, carryInService.update | — | service_updated | 400, 404, 500 | — |  | store/carryInServiceStore.js |
| `POST /carry-in-services/:id/complete` | 2692 | auth | p: id<br>b: completeRemark | carryInService.findUnique, carryInService.update | status=COMPLETED_NOT_COLLECTED | service_updated | 400, 401, 404, 500 | — | 1 | store/carryInServiceStore.js |
| `POST /carry-in-services/:id/deliver` | 2728 | auth | p: id<br>b: deliverRemark | carryInService.findUnique, carryInService.update | status=COMPLETED_AND_COLLECTED | service_updated | 400, 401, 404, 500 | — | 1 | store/carryInServiceStore.js |
| `POST /carry-in-services/:id/check` | 2764 | auth<br>inline: in [HOST, ADMIN, ENGINEER] | p: id<br>b: checkRemark | carryInService.findUnique, carryInService.update | — | service_updated | 400, 401, 403, 404, 500 | — | 1 | store/carryInServiceStore.js |
| `POST /carry-in-services/:id/warranty` | 2818 | auth | p: id<br>b: warrantyRemark | carryInService.findUnique, carryInService.update | — | service_updated | 400, 401, 404, 500 | — | 1 | store/carryInServiceStore.js |
| `POST /carry-in-services/:id/repairing` | 2836 | auth | p: id<br>b: repairingRemark | carryInService.findUnique, carryInService.update | — | service_updated | 400, 401, 404, 500 | — | 1 | store/carryInServiceStore.js |
| `POST /carry-in-services/bulk-delete` | 2855 | auth | b: serviceIds, secretPassword | user.findUnique, carryInService.findMany, carryInService.deleteMany, serviceDeletionHistory.create, user.findMany, notification.createMany, $transaction | status=COMPLETED_AND_COLLECTED | services_bulk_deleted | 400, 401, 403, 404, 500 | bcrypt |  | store/carryInServiceStore.js |

### Public / share links (13)
| Method + path | Line | Guard | Request (params / query / body) | Database | Writes | Emits | HTTP codes | Side effects | Leaks | Frontend callers |
|---|---|---|---|---|---|---|---|---|---|---|
| `GET /api/public/cities` | 2990 | public access token | — | city.findMany | — | — | 500 | — |  | pages/PublicSalesForm.jsx |
| `GET /api/public/areas` | 3004 | public access token | q: cityId | area.findMany | — | — | 500 | — |  | pages/PublicSalesForm.jsx |
| `POST /api/public/create-access-token` | 3027 | **public** | — | publicAccessToken.create | — | — | 500 | sets cookie |  | — |
| `POST /share/create-link` | 3071 | auth | — | — | — | — | 500 | issues JWT |  | components/ShareModal.jsx |
| `POST /share/create-service-link` | 3099 | auth | — | — | — | — | 500 | issues JWT |  | components/ShareServiceModal.jsx |
| `POST /share/create-sales-link` | 3126 | auth | — | — | — | — | 500 | issues JWT |  | components/SalesShareModal.jsx |
| `GET /share/:linkId` | 3154 | **public** | p: linkId | — | — | — | 400, 404, 500 | — |  | components/SalesShareModal.jsx, components/ShareModal.jsx, components/ShareServiceModal.jsx, pages/PublicCallForm.jsx, pages/PublicSalesForm.jsx |
| `GET /share/sales/:linkId` | 3192 | **public** | p: linkId | publicAccessToken.create | — | — | 400, 404, 500 | sets cookie |  | pages/PublicSalesForm.jsx |
| `POST /share/sales/:linkId/submit` | 3251 | **public** | p: linkId<br>b: firmName, gstNo, contactPerson1Name, contactPerson1Number, contactPerson2Name, contactPerson2Number, accountContactName, accountContactNumber, address, landmark, area, city, pincode, email, whatsappNumber | publicAccessToken.updateMany, user.findFirst, salesEntry.create | — | sales_entry_created | 201, 400, 404, 500 | usedShareTokens |  | pages/PublicSalesForm.jsx |
| `GET /share-service/:linkId` | 3383 | **public** | p: linkId | — | — | — | 400, 404, 500 | — |  | pages/PublicServiceForm.jsx |
| `POST /share/:linkId/submit` | 3418 | **public** | p: linkId<br>b: customerName, phone, email, address, problem, category | createCallWithCustomer() | status=PENDING | call_created | 201, 400, 404, 500 | usedShareTokens |  | components/SalesShareModal.jsx, components/ShareModal.jsx, components/ShareServiceModal.jsx, pages/PublicCallForm.jsx, pages/PublicSalesForm.jsx |
| `POST /share/:linkId/submit-service` | 3482 | **public** | p: linkId<br>b: customerName, phone, email, address, category, serviceDescription | createServiceWithCustomer() | — | service_created | 201, 400, 404, 500 | usedShareTokens |  | components/SalesShareModal.jsx, components/ShareModal.jsx, components/ShareServiceModal.jsx, pages/PublicCallForm.jsx, pages/PublicSalesForm.jsx |
| `POST /share-service/:linkId/submit` | 3544 | **public** | p: linkId<br>b: customerName, phone, email, address, category, serviceDescription | createServiceWithCustomer() | — | service_created | 201, 400, 404, 500 | usedShareTokens |  | pages/PublicServiceForm.jsx |

### Sales (9)
| Method + path | Line | Guard | Request (params / query / body) | Database | Writes | Emits | HTTP codes | Side effects | Leaks | Frontend callers |
|---|---|---|---|---|---|---|---|---|---|---|
| `GET /sales-logs` | 3605 | auth<br>requireRole(HOST, SALES_EXECUTIVE, TALLY_CALLER, SALES_ADMIN) | — | salesLog.findMany | — | — | 500 | — | 1 | pages/SalesDashboard.jsx, store/salesStore.js |
| `GET /sales-logs/full` | 3623 | auth<br>requireRole(HOST, SALES_ADMIN) | — | salesLog.findMany | — | — | 500 | — | 1 | pages/SalesDashboard.jsx |
| `GET /sales-entries` | 3640 | auth<br>requireRole(HOST, SALES_EXECUTIVE, TALLY_CALLER, SALES_ADMIN) | q: startDate, endDate | $queryRaw, parseDateRange(), salesEntriesQuery() | — | — | 400, 500 | — |  | components/AddOrderModal.jsx, store/orderStore.js, store/salesStore.js |
| `GET /sales-entries/search` | 3652 | auth | q: q | salesEntry.findMany | — | — | 400, 403, 500 | — | 1 | components/AddOrderModal.jsx, store/orderStore.js |
| `GET /sales-entries/:id` | 3694 | auth<br>requireRole(HOST, SALES_EXECUTIVE, TALLY_CALLER, SALES_ADMIN) | p: id | salesEntry.findUnique | — | — | 404, 500 | — | 1 | components/AddOrderModal.jsx, store/orderStore.js, store/salesStore.js |
| `POST /sales-entries` | 3712 | auth<br>requireRole(HOST, SALES_EXECUTIVE, TALLY_CALLER, SALES_ADMIN) | b: firmName, gstNo, contactPerson1Name, contactPerson1Number, contactPerson2Name, contactPerson2Number, accountContactName, accountContactNumber, address, landmark, area, city, pincode, email, whatsappNumber | salesEntry.create | — | sales_entry_created | 201, 400, 500 | — | 1 | components/AddOrderModal.jsx, store/orderStore.js, store/salesStore.js |
| `POST /sales-entries/:id/visit` | 3756 | auth<br>requireRole(HOST, SALES_EXECUTIVE, TALLY_CALLER, SALES_ADMIN) | p: id<br>b: remark, latitude, longitude, locationAccuracy | salesEntry.findUnique, salesLog.create | — | sales_log_created | 201, 404, 500 | — | 1 | components/AddOrderModal.jsx, store/orderStore.js, store/salesStore.js |
| `POST /sales-entries/:id/call` | 3784 | auth<br>requireRole(HOST, SALES_EXECUTIVE, TALLY_CALLER, SALES_ADMIN) | p: id<br>b: callType, remark | salesEntry.findUnique, salesLog.create | — | sales_log_created | 201, 400, 404, 500 | — | 1 | components/AddOrderModal.jsx, store/orderStore.js, store/salesStore.js |
| `PUT /sales-entries/:id` | 3814 | auth<br>requireRole(HOST, SALES_ADMIN) | p: id<br>b: firmName, gstNo, contactPerson1Name, contactPerson1Number, contactPerson2Name, contactPerson2Number, accountContactName, accountContactNumber, address, landmark, area, city, pincode, email, whatsappNumber | salesEntry.update, $queryRaw | — | sales_entry_updated | 400, 500 | — | 1 | components/AddOrderModal.jsx, store/orderStore.js, store/salesStore.js |

### Brands and locations (11)
| Method + path | Line | Guard | Request (params / query / body) | Database | Writes | Emits | HTTP codes | Side effects | Leaks | Frontend callers |
|---|---|---|---|---|---|---|---|---|---|---|
| `GET /brands` | 3865 | auth | — | brand.findMany | — | — | 500 | — | 1 | components/AddOrderModal.jsx, store/brandStore.js |
| `POST /brands` | 3874 | auth<br>requireRole(HOST) | b: name, secretPassword | user.findUnique, brand.findFirst, brand.update, brand.create | — | brand_created | 201, 400, 401, 500 | bcrypt | 1 | components/AddOrderModal.jsx, store/brandStore.js |
| `PUT /brands/:id` | 3899 | auth<br>requireRole(HOST) | p: id<br>b: name, secretPassword | user.findUnique, brand.update | — | brand_updated | 400, 401, 500 | bcrypt | 1 | components/AddOrderModal.jsx, store/brandStore.js |
| `DELETE /brands/:id` | 3919 | auth<br>requireRole(HOST) | p: id<br>b: secretPassword | user.findUnique, brand.findUnique, user.findMany, brand.update, user.updateMany | — | brand_deleted, force_logout (revokeSockets) | 400, 401, 404, 500 | bcrypt | 1 | components/AddOrderModal.jsx, store/brandStore.js |
| `GET /brands/:brandName/products` | 3950 | auth | p: brandName | brandProduct.findMany | — | — | 400, 500 | — | 1 | components/AddOrderModal.jsx, store/brandStore.js |
| `POST /brands/:brandName/products` | 3965 | auth<br>requireRole(HOST) | p: brandName<br>b: products, mode | brand.findFirst, brandProduct.deleteMany, brandProduct.createMany, serializable transaction | — | — | 400, 404, 500 | — |  | components/AddOrderModal.jsx, store/brandStore.js |
| `DELETE /brands/:brandName/products` | 3999 | auth<br>requireRole(HOST) | p: brandName | brandProduct.deleteMany | — | — | 400, 500 | — | 1 | components/AddOrderModal.jsx, store/brandStore.js |
| `GET /locations` | 4014 | auth | — | location.findMany | — | — | 500 | — | 1 | store/locationStore.js |
| `POST /locations` | 4023 | auth<br>requireRole(HOST) | b: name, secretPassword | user.findUnique, location.findFirst, location.update, location.create | — | location_created | 201, 400, 401, 500 | bcrypt | 1 | store/locationStore.js |
| `PUT /locations/:id` | 4048 | auth<br>requireRole(HOST) | p: id<br>b: name, secretPassword | user.findUnique, location.update | — | location_updated | 400, 401, 500 | bcrypt | 1 | store/locationStore.js |
| `DELETE /locations/:id` | 4068 | auth<br>requireRole(HOST) | p: id<br>b: secretPassword | user.findUnique, location.findUnique, location.update, order.findMany, order.update | — | order_updated, location_deleted | 400, 401, 404, 500 | bcrypt | 1 | store/locationStore.js |

### Orders (8)
| Method + path | Line | Guard | Request (params / query / body) | Database | Writes | Emits | HTTP codes | Side effects | Leaks | Frontend callers |
|---|---|---|---|---|---|---|---|---|---|---|
| `GET /orders` | 4114 | auth<br>inline: ORDER_PAGE_ROLES; orderScope | q: status, startDate, endDate | order.findMany, parseDateRange() | — | — | 400, 403, 500 | — | 1 | store/orderStore.js |
| `POST /orders` | 4150 | auth<br>inline: ORDER_PAGE_ROLES; ORDER_ACTION_ROLES; role === COMPANY_BASED_ACCESS | b: salesEntryId, orderRemark, calledBy, dispatchFrom, brandName | brand.findFirst, salesEntry.findUnique, order.create | status=PENDING | order_created | 201, 400, 403, 404, 500 | — | 1 | store/orderStore.js |
| `PUT /orders/:id` | 4198 | auth<br>requireRole(HOST) | p: id<br>b: orderRemark, calledBy, brandName, dispatchFrom | order.findUnique, brand.findFirst, order.update, serializable transaction | — | order_updated | 400, 409, 500 | — | 1 | store/orderStore.js |
| `POST /orders/:id/hold` | 4238 | auth<br>inline: ORDER_ACTION_ROLES | p: id<br>b: remark | order.findUnique, orderHold.create, order.update, serializable transaction | status=ON_HOLD | order_updated | 400, 403, 409, 500 | — | 1 | store/orderStore.js |
| `POST /orders/:id/bill` | 4281 | auth<br>inline: ORDER_ACTION_ROLES | p: id<br>b: billingRemark | order.findUnique, order.update, serializable transaction | status=BILLED | order_updated | 400, 403, 409, 500 | — | 1 | store/orderStore.js |
| `POST /orders/:id/complete` | 4321 | auth<br>inline: ORDER_ACTION_ROLES | p: id<br>b: completionRemark | order.findUnique, order.update, serializable transaction | status=COMPLETED | order_updated | 400, 403, 409, 500 | — | 1 | store/orderStore.js |
| `POST /orders/:id/cancel` | 4361 | auth<br>inline: ORDER_PAGE_ROLES; canCancelOrder | p: id | order.findUnique, order.update, serializable transaction | status=CANCELLED | order_updated | 400, 403, 409, 500 | — | 1 | store/orderStore.js |
| `POST /orders/:id/revert` | 4397 | auth<br>requireRole(HOST)<br>inline: verifyHostCredential; assertHostCredentialUnchanged | p: id<br>b: secretPassword, targetStatus, remark | order.findUnique, orderHold.create, order.update, serializable transaction | — | order_updated | 400, 409, 500 | — | 1 | store/orderStore.js |

## Response shapes (staging, role HOST)
Key names and value types only. `?` = key missing on some items; `[ ... ]` = array of. Status codes are what staging returned at capture time.

| Endpoint | Status | Shape |
|---|---|---|
| `POST /auth/login` | 200 | `{"token":"string","user":{"brandName":"null","createdAt":"datetime","email":"string","id":"number","phone":"string","role":"string","username":"string"}}` |
| `GET /live` | 200 | `{"status":"string"}` |
| `GET /health` | 200 | `{"latency":"string","message":"string","status":"string","timestamp":"datetime"}` |
| `GET /auth/rate-limit-status` | 200 | `{"isLocked":"boolean","remainingAttempts":"number"}` |
| `GET /auth/me` | 200 | `{"brandName":"null","createdAt":"datetime","email":"string","id":"number","phone":"string","role":"string","username":"string"}` |
| `GET /users` | 200 | `[{"brandName":"null\|string","createdAt":"datetime","email":"string","id":"number","phone":"string","role":"string","username":"string"}]` |
| `GET /calls` | 200 | `[{"address":"string","assignedAt":"datetime\|null","assignedBy":"string\|null","assignedTo":"string\|null","callCount":"number","category":"string","completedAt":"datetime","completedBy":"string","createdAt":"datetime","createdBy":"string","customerId":"number","customerName":"string","dcCompletedAt":"null","dcCompletedBy":"null","dcRemark":"string\|null","dcRequired":"boolean","dcStatus":"string\|null","email":"string","engineerRemark":"string\|null","id":"number","lastCalledAt":"datetime","phone":"string","problem":"string","remark":"string\|null","status":"string","visitedAt":"null\|datetime","visitedBy":"null\|string","visitedRemark":"null\|string"}]` |
| `GET /calls/dc` | 200 | `[{"address":"string","assignedAt":"null\|datetime","assignedBy":"null\|string","assignedTo":"null\|string","callCount":"number","category":"string","completedAt":"datetime","completedBy":"string","createdAt":"datetime","createdBy":"string","customerId":"number","customerName":"string","dcCompletedAt":"null","dcCompletedBy":"null","dcRemark":"string\|null","dcRequired":"boolean","dcStatus":"string","email":"string","engineerRemark":"null\|string","id":"number","lastCalledAt":"datetime","phone":"string","problem":"string","remark":"string","status":"string","visitedAt":"datetime\|null","visitedBy":"string\|null","visitedRemark":"string\|null"}]` |
| `GET /customers/:id/history` | — | not captured (needs a path parameter) |
| `GET /customers` | 200 | `[{"address":"string","carryInServices":"number","createdAt":"datetime","email":"string","id":"number","lastActivityDate":"datetime","lastCallDate":"datetime","lastServiceDate":"datetime","name":"string","outsideCalls":"number","phone":"string","totalInteractions":"number"}]` |
| `GET /customers/phone/:phone` | — | not captured (needs a path parameter) |
| `GET /carry-in-customers/phone/:phone` | — | not captured (needs a path parameter) |
| `GET /customers/analytics` | 200 | `[{"address":"string","carryInServices":"number","createdAt":"datetime","email":"string","id":"number","lastActivityDate":"datetime","lastCallDate":"datetime","lastServiceDate":"datetime","name":"string","outsideCalls":"number","phone":"string","totalInteractions":"number"}]` |
| `GET /customers/directory` | 200 | `[{"address":"string","carryInServices":"number","createdAt":"datetime","email":"string","id":"number","lastActivityDate":"datetime","name":"string","outsideCalls":"number","phone":"string","totalInteractions":"number"}]` |
| `GET /analytics/engineers` | 200 | `[{"avgResolutionTime":"number","completed":"number","completionRate":"number","name":"string","pending":"number","totalAssigned":"number"}]` |
| `GET /analytics/deletion-history` | 200 | `[{"callCount":"number","deletedAt":"datetime","deletedBy":"number","deletedByName":"string","id":"number"}]` |
| `GET /analytics/service-deletion-history` | 200 | `[{"deletedAt":"datetime","deletedBy":"number","deletedByName":"string","id":"number","serviceCount":"number"}]` |
| `GET /notifications` | 200 | `["<empty>"]` |
| `GET /notifications/unread-count` | 200 | `{"count":"number"}` |
| `GET /cities` | 200 | `[{"createdAt":"datetime","id":"number","isActive":"boolean","name":"string","updatedAt":"datetime"}]` |
| `GET /cities/protected` | 200 | `[{"createdAt":"datetime","id":"number","isActive":"boolean","name":"string","updatedAt":"datetime"}]` |
| `GET /areas` | 200 | `[{"city":"[object Object]","cityId":"number","createdAt":"datetime","id":"number","isActive":"boolean","name":"string","updatedAt":"datetime"}]` |
| `GET /areas/protected` | 200 | `[{"city":"[object Object]","cityId":"number","createdAt":"datetime","id":"number","isActive":"boolean","name":"string","updatedAt":"datetime"}]` |
| `GET /categories` | 200 | `[{"createdAt":"datetime","id":"number","isActive":"boolean","name":"string","updatedAt":"datetime"}]` |
| `GET /categories/protected` | 200 | `[{"createdAt":"datetime","id":"number","isActive":"boolean","name":"string","updatedAt":"datetime"}]` |
| `GET /service-categories` | 200 | `[{"createdAt":"datetime","id":"number","isActive":"boolean","name":"string","updatedAt":"datetime"}]` |
| `GET /service-categories/protected` | 200 | `[{"createdAt":"datetime","id":"number","isActive":"boolean","name":"string","updatedAt":"datetime"}]` |
| `GET /carry-in-services` | 200 | `[{"address":"string","category":"string","checkRemark":"string\|null","checkedAt":"datetime\|null","checkedBy":"string\|null","completeRemark":"null\|string","completedAt":"null\|datetime","completedBy":"null\|string","createdAt":"datetime","createdBy":"string","customerId":"number","customerName":"string","deliverRemark":"null\|string","deliveredAt":"null\|datetime","deliveredBy":"null\|string","email":"string","id":"number","phone":"string","repairingAt":"null\|datetime","repairingBy":"null\|string","repairingRemark":"null\|string","serviceDescription":"string","status":"string","warrantyAt":"datetime\|null","warrantyBy":"string\|null","warrantyRemark":"string\|null"}]` |
| `GET /sales-logs` | 200 | `[{"id":"number","logType":"string","loggedAt":"datetime","loggedBy":"string","salesEntryId":"number"}]` |
| `GET /sales-logs/full` | 200 | `[{"callType":"null\|string","id":"number","latitude":"number\|null","locationAccuracy":"number\|null","logType":"string","loggedAt":"datetime","loggedBy":"string","loggedById":"number","longitude":"number\|null","remark":"string","salesEntry":"[object Object]","salesEntryId":"number"}]` |
| `GET /sales-entries` | 200 | `[{"accountContactName":"string","accountContactNumber":"string","address":"string","area":"string","callCount":"number","city":"string","contactPerson1Name":"string","contactPerson1Number":"string","contactPerson2Name":"string\|null","contactPerson2Number":"string\|null","createdAt":"datetime","createdBy":"string","createdById":"number","delayCount":"number","delayedBy":"<empty>\|string","email":"string","firmName":"string","gstNo":"string","id":"number","landmark":"string","lastActivityDate":"null\|datetime","lastCallDate":"null\|datetime","lastLogType":"string\|null","lastLoggedAt":"datetime\|null","lastVisitDate":"datetime\|null","pincode":"string","reminderDate":"null\|datetime","updatedAt":"date …(truncated; full shape in JSON)` |
| `GET /sales-entries/search` | 400 | `{"errorKeys":["error"]}` |
| `GET /sales-entries/:id` | 200 | `{"accountContactName":"string","accountContactNumber":"string","address":"string","area":"string","city":"string","contactPerson1Name":"string","contactPerson1Number":"string","contactPerson2Name":"string","contactPerson2Number":"string","createdAt":"datetime","createdBy":"string","createdById":"number","delayCount":"number","delayedBy":["<empty>"],"email":"string","firmName":"string","gstNo":"string","id":"number","landmark":"string","lastActivityDate":"null","logs":[{"callType":"null","id":"number","latitude":"number","locationAccuracy":"number","logType":"string","loggedAt":"datetime","loggedBy":"string","loggedById":"number","longitude":"number","remark":"string","salesEntryId":"number"} …(truncated; full shape in JSON)` |
| `GET /brands` | 200 | `[{"createdAt":"datetime","id":"number","isActive":"boolean","name":"string","updatedAt":"datetime"}]` |
| `GET /brands/:brandName/products` | 200 | `[{"code":"string","configuration":"string","id":"number"}]` |
| `GET /locations` | 200 | `[{"createdAt":"datetime","id":"number","isActive":"boolean","name":"string","updatedAt":"datetime"}]` |
| `GET /orders` | 200 | `[{"billedAt":"null\|datetime","billedBy":"null\|string","billingRemark":"null\|string","brandName":"string","calledBy":"null\|string","cancelledAt":"null","cancelledBy":"null","completedAt":"null","completedBy":"null","completionRemark":"null","createdAt":"datetime","createdBy":"string","createdById":"number","dispatchFrom":"string","holds":"<empty>\|[object Object]","id":"number","orderRemark":"string","revertRemark":"null","salesEntry":"[object Object]","salesEntryId":"number","status":"string"}]` |

## Business operations (status transitions written by routes)
- `DELETE /users/:id` → status=PENDING (emits call_updated, user_deleted_broadcast, force_logout (revokeSockets))
- `POST /calls/:id/complete` → status=COMPLETED (emits call_completed)
- `POST /calls/:id/visited` → status=VISITED (emits call_visited)
- `POST /calls/:id/complete-dc` → dcStatus=COMPLETED (emits dc_completed)
- `POST /calls/bulk-delete` → status=COMPLETED, dcStatus=COMPLETED (emits calls_bulk_deleted)
- `POST /carry-in-services/:id/complete` → status=COMPLETED_NOT_COLLECTED (emits service_updated)
- `POST /carry-in-services/:id/deliver` → status=COMPLETED_AND_COLLECTED (emits service_updated)
- `POST /carry-in-services/bulk-delete` → status=COMPLETED_AND_COLLECTED (emits services_bulk_deleted)
- `POST /share/:linkId/submit` → status=PENDING (emits call_created)
- `POST /orders` → status=PENDING (emits order_created)
- `POST /orders/:id/hold` → status=ON_HOLD (emits order_updated)
- `POST /orders/:id/bill` → status=BILLED (emits order_updated)
- `POST /orders/:id/complete` → status=COMPLETED (emits order_updated)
- `POST /orders/:id/cancel` → status=CANCELLED (emits order_updated)

Confirmed workflows and their rules: [../data-model.md](../data-model.md). Runtime behaviour (jobs, tokens, limiter): [../runtime-behavior.md](../runtime-behavior.md) — note that document predates commit `90a0224` in places (session re-validation, socket authentication, order scoping are now implemented as described above).

## Known contract quirks to preserve or fix deliberately (not silently)
- Raw SQL in `services/reportQueries.ts` and `PUT /sales-entries/:id` uses unqualified table names (depends on `search_path`; see environments.md).
- 68 places return raw error text (`String(err)` / `details`), security finding S7.
- `/sales-entries/search` returns 400 without its query parameter (expected).
- `city_*`/`area_*` events have no frontend listener; `user_deleted` listener is dead.

## Equivalence checklist for the MVC audit
1. Every route above exists with the same method and path (or a documented, approved change).
2. Same guards: middleware, role lists, inline/ownership checks, rate-limit actions, secret re-verification.
3. Same request fields accepted and the same validation status codes.
4. Same database operations and transactions (or an approved, equivalent rewrite), same status values written.
5. Same Socket.IO events, payload shapes and per-event delivery rules.
6. Same scheduled jobs and intervals.
7. Same response shapes on staging (re-run `response-shapes.cjs` and diff).
8. Typecheck, unit tests and the performance suite (within ±10% of run 3) pass.
