<div align="center">

![CallFlow — Service, sales, and operations in one connected workspace](.github/assets/callflow-banner.svg)

# Work moves. CallFlow keeps it connected.

**A CRM for the work between the first customer call and the final completed order.**

Field service · Workshop repairs · Customer relationships · Sales activity · Order operations

[Explore the platform](#explore-the-platform) · [See the architecture](#how-it-connects) · [Run locally](#run-locally) · [Quality checks](#quality-checks)

![React 19](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-Backend-3178C6?style=flat-square&logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Prisma 6](https://img.shields.io/badge/Prisma-6-2D3748?style=flat-square&logo=prisma&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-Live_updates-010101?style=flat-square&logo=socketdotio&logoColor=white)

</div>

---

## One workspace. The whole operation.

Customer work crosses teams: a call becomes an engineer assignment, a workshop repair waits for collection, and a sales conversation becomes an order. CallFlow brings these workflows into a shared application with role-based access, live updates, and customer history.

<table>
<tr>
<td width="33%" valign="top">

### 01 · Coordinate service

Track incoming calls, assign engineers, manage carry-in repairs, and follow work through completion and collection.

</td>
<td width="33%" valign="top">

### 02 · Keep sales moving

Maintain business contacts, record visits and calls, and move orders through holds, billing, and completion.

</td>
<td width="33%" valign="top">

### 03 · Stay in sync

Share updates through Socket.IO, review engineer analytics, and enable queued WhatsApp alerts when configured.

</td>
</tr>
</table>

## Explore the platform

| Workspace | What you can do |
| :--- | :--- |
| **Service calls** | Create and search calls, assign engineers, track status, and manage completed work. |
| **Carry-in service** | Follow workshop repairs from pending work to completion and customer collection. |
| **Customer directory** | Find customers and review their service history. |
| **Sales activity** | Manage firm profiles, log visits and calls, and track follow-up activity. |
| **Orders** | Manage order details, holds, billing, completion, cancellation, and permitted reversals. |
| **Team administration** | Manage users and access to workflows through application roles. |
| **Catalog and locations** | Maintain brands, products, categories, cities, areas, and locations. |
| **Analytics and exports** | Review engineer activity and export supported business views to spreadsheets. |
| **Shared intake** | Collect service or sales information through controlled public links. |

<details>
<summary><strong>↗ Explore service and repair workflows</strong></summary>

Service calls support engineer assignment and completion tracking. Carry-in work has its own lifecycle, including completed repairs awaiting collection. Customer history connects past interactions to the next service request.

Role checks and record visibility shape which actions each signed-in user can perform.

</details>

<details>
<summary><strong>↗ Explore sales and order workflows</strong></summary>

Sales records represent business contacts and their visit or call activity. Orders add a separate operational lifecycle for pending work, holds, billing, completion, and cancellation. Server-side policies validate transitions and actor permissions.

</details>

<details>
<summary><strong>↗ Explore notifications and integrations</strong></summary>

- **Socket.IO:** updates connected clients as business records change.
- **Email:** supports account verification and operational email workflows through Nodemailer.
- **WhatsApp:** optional outbound template messages for engineer assignments and supported deletion activity. Setup requires Meta credentials, approved templates, and the queue table.

WhatsApp alerts use a persistent queue with retries for explicit transient failures. Provider acceptance is recorded; delivery and read receipts are not tracked.

</details>

## How it connects

```mermaid
flowchart LR
    Team[Service and sales teams] --> UI[React workspace]
    Intake[Shared customer intake] --> UI
    UI -->|HTTP requests| API[Express API]
    API --> Access[Authentication and role policies]
    Access --> Work[Controllers and services]
    Work --> Data[(PostgreSQL via Prisma)]
    Work --> Events[Socket.IO events]
    Events --> UI
    Work --> Mail[Email integration]
    Work --> Queue[WhatsApp queue]
    Queue --> Meta[Meta Cloud API]
```

| Layer | Technologies |
| :--- | :--- |
| **Interface** | React 19, Vite 7, Tailwind CSS, React Router, GSAP |
| **Client state** | Zustand, Axios, Socket.IO client |
| **API** | Node.js, Express 4, TypeScript, ESM |
| **Persistence** | PostgreSQL, Prisma 6 |
| **Integrations** | Socket.IO, Nodemailer, optional WhatsApp Cloud API |
| **Spreadsheets** | ExcelJS and SheetJS |

The backend separates HTTP routing, controllers, business services, repositories, policies, and integrations. The frontend uses deferred page loading and shared request utilities to support a responsive workspace.

## Run locally

Use **Node.js 22**, npm, and a **dedicated development PostgreSQL database**. The frontend and backend are independent npm projects; run their commands from the relevant directory.

### 1. Install dependencies

```sh
cd backend
npm ci
cd ../frontend
npm ci
cd ..
```

### 2. Configure your environment

Copy each example to `.env` in the same directory:

| Example | Local file | Main settings |
| :--- | :--- | :--- |
| [`backend/.env.example`](backend/.env.example) | `backend/.env` | `DATABASE_URL`, `JWT_SECRET`, `FRONTEND_ORIGIN`, email and admin configuration |
| [`frontend/.env.example`](frontend/.env.example) | `frontend/.env` | `VITE_API_URL` |

The default API port is **4000**; the Vite development interface normally uses **5173**. Set `FRONTEND_ORIGIN` and `VITE_API_URL` to match your local addresses. Keep credentials in the ignored local environment files.

### 3. Prepare the development database

For a **new, disposable development database**, synchronize the current Prisma schema:

```sh
cd backend
npm run db:push
npx prisma generate
```

For an existing database, review its schema and applied migration history before making changes. The repository's historical migration chain needs reconciliation before it can provision an empty database using `db:deploy`.

Provision a HOST account through your approved setup process. The `seed-host` script is available for a development database; set its `SEED_HOST_*` environment values explicitly before running it.

### 4. Start both applications

**Terminal A — API**

```sh
cd backend
npm run dev
```

**Terminal B — interface**

```sh
cd frontend
npm run dev
```

Open the address printed by Vite. The backend health endpoint is `http://localhost:4000/health` when using the default port. Backend startup also starts scheduled maintenance, so use your development database throughout local setup.

<details>
<summary><strong>Optional: configure WhatsApp alerts</strong></summary>

Keep `WHATSAPP_ENABLED=false` during initial setup. Configure the account, sender, token, template language, and website URL using the backend environment example. Confirm that the queue table exists and both templates have Meta approval before enabling the worker.

From `backend/`, these commands inspect access and submit template definitions:

```sh
npm run whatsapp:check
npm run whatsapp:templates
```

The second command creates template submissions in the configured Meta account. Template definitions live in [`backend/whatsapp/templates.json`](backend/whatsapp/templates.json).

</details>

## Quality checks

| Check | Command from repository root |
| :--- | :--- |
| Backend source and test types | `npm --prefix backend run typecheck` |
| Backend automated tests | `npm --prefix backend test` |
| Meta error redaction tests | `npm --prefix backend run test:meta-errors` |
| Frontend automated tests | `npm --prefix frontend test` |
| Frontend production build | `npm --prefix frontend run build` |
| Backend production build | `npm --prefix backend run build` |

Backend tests cover HTTP contracts, authorization, business workflows, transaction behavior, pagination, and WhatsApp queuing. Database integration suites require their explicit test configuration; the regular test command skips those suites by default.

<details>
<summary><strong>Repository map</strong></summary>

```text
CallFlow/
├── README.md                 GitHub showcase and getting started
├── .github/assets/           Showcase graphics
├── backend/
│   ├── prisma/               Data model and migration SQL
│   ├── src/
│   │   ├── controllers/      HTTP request handlers
│   │   ├── services/         Business operations
│   │   ├── repositories/     Database helpers and queries
│   │   ├── policies/         Authorization rules
│   │   ├── integrations/     Email and WhatsApp
│   │   ├── routes/           Route registration
│   │   └── sockets/          Live events
│   ├── scripts/              Maintenance and setup tools
│   └── tests/                Automated backend checks
├── frontend/
│   ├── src/pages/            Workflow screens
│   ├── src/components/       Shared interface components
│   ├── src/store/            Client state
│   └── tests/                Client checks and browser harnesses
└── docs/
    ├── MDS/                  Local Markdown archive (ignored)
    └── mvc-migration/        Versioned regression test fixtures
```

Internal Markdown notes are organized under `docs/MDS` in the working copy. The root README is the public entry point; those internal documents are excluded by the repository's ignore rules.

</details>

---

<div align="center">

**CallFlow** · A connected workspace for service, sales, and the people who keep work moving.

[Back to top ↑](#work-moves-callflow-keeps-it-connected)

</div>
