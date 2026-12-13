# Data model and workflows

Source of truth: `backend/prisma/schema.prisma` (PostgreSQL, hosted on Neon according to code comments). This file explains how the models relate and how records move through their statuses. For field-level detail, read the schema.

## Key modelling conventions (read before changing data code)

- **Statuses are plain `String` columns, not enums.** The allowed values exist only in route handlers in `backend/src/index.ts`.
- **Users are referenced by username string, not by foreign key**, on most operational records: `Call.assignedTo/createdBy/assignedBy/completedBy/visitedBy/dcCompletedBy`, all the `CarryInService.*By` fields, and `Notification.userId` (which holds a username despite its name). Newer models (`SalesEntry`, `SalesLog`, `Order`, `OrderHold`) have both a `*By` username string and an optional `*ById` FK.
  - `PUT /users/:id` can change a username and **does not** update these string references, so a renamed engineer's existing calls lose their assignment.
- **Customer data is denormalized.** `Call` and `CarryInService` copy `customerName/phone/email/address` and also hold an optional `customerId`. `Customer.phone` is unique and is the upsert key. Activity counters (`outsideCalls`, `carryInServices`, `totalInteractions`, `last*Date`) are kept up to date by the route handlers, not computed.
- **Soft delete:** `City`, `Area`, `Category`, `ServiceCategory`, `Brand` and `Location` have `isActive`. Calls and services are hard-deleted (bulk delete), and an audit count is written to `DeletionHistory` / `ServiceDeletionHistory`. Only the newest 30 history rows are kept.
- `Order.brandName`, `User.brandName` and `BrandProduct.brandName` are string links to `Brand.name`, not FKs.

## Entities by domain

| Domain | Models | Notes |
|---|---|---|
| Identity | `User`, `AuthAttempt`, (`OtpToken`) | `User.role` is a string. `secretPassword` is a second bcrypt hash used to confirm destructive actions. `AuthAttempt` backs the progressive rate limiter. `OtpToken` is **not used** anywhere in the code (OTPs are kept in an in-memory `Map`). |
| Field service | `Call`, `Customer`, `Notification` | `Notification` rows older than 24h are deleted hourly. |
| Workshop service | `CarryInService` | Walk-in repairs. |
| Lookups | `City` → `Area` (cascade), `Category` (call categories), `ServiceCategory` (carry-in categories), `Brand`, `BrandProduct`, `Location` (order dispatch locations) | |
| Sales/CRM | `SalesEntry` (B2B firm, unique `gstNo`), `SalesLog` (VISIT/CALL activity, optional GPS) | `delayCount`, `delayedBy` and `reminderDate` exist in the schema, but the backend never reads or writes them. Only the frontend Excel export references them. |
| Orders | `Order` → `SalesEntry`, `OrderHold` (hold history) | |
| Public access | `PublicAccessToken` | 1-hour token issued to anonymous sales-form visitors. |
| Audit | `DeletionHistory`, `ServiceDeletionHistory` | FK to `User` with `onDelete: Cascade`, so deleting a user also deletes their audit rows. |

## Status workflows (as implemented)

**Call** (`Call.status`)
```
PENDING ──assign──▶ ASSIGNED ──visited (remark req.)──▶ VISITED
   │                   │                                  │
   └───────────────────┴──────────complete────────────────┴──▶ COMPLETED
                                                     (optional dcRequired → dcStatus PENDING ──complete-dc──▶ COMPLETED)
```
- A call is created as `ASSIGNED` if `assignedTo` is given, otherwise `PENDING`.
- Complete and visited are allowed for the assignee, HOST or ADMIN.
- Duplicate detection: `POST /calls/check-duplicate` matches phone + category among PENDING/ASSIGNED/VISITED calls. `PUT /calls/:id/increment` bumps `callCount` and notifies the creator, the assignee and all HOST/ADMIN users.
- Bulk delete is allowed only for `COMPLETED` calls whose DC is either not required or `COMPLETED`.
- Deleting a user resets **every** call assigned to them (including COMPLETED ones) to `PENDING` and clears the assignee.

**Carry-in service** (`CarryInService.status`)
```
PENDING ──complete──▶ COMPLETED_NOT_COLLECTED ──deliver──▶ COMPLETED_AND_COLLECTED
```
While a service is `PENDING`, `check` (HOST/ADMIN/ENGINEER), `warranty` and `repairing` record sub-states without changing `status`. Warranty and repairing are mutually exclusive: setting one clears the other.

**Order** (`Order.status`)
```
PENDING ──hold──▶ ON_HOLD ──bill──▶ BILLED ──complete──▶ COMPLETED
   └──────────bill──────────────────▲   │
                       BILLED ──hold──▶ ON_HOLD
any non-final ──cancel──▶ CANCELLED ──revert (HOST + secret)──▶ PENDING | ON_HOLD | BILLED
```
- `hold` is allowed from any status except CANCELLED/COMPLETED. `bill` is allowed from any status except CANCELLED/COMPLETED/BILLED. `complete` requires BILLED.
- There is no endpoint that moves ON_HOLD back to PENDING. Each hold appends an `OrderHold` row with its remark.

**Sales entry**: has no status. Activity is the `SalesLog` timeline: `logType` is `VISIT` (with optional lat/long/accuracy) or `CALL` (`callType` is `RECEIVED` or `OUTGOING`).
