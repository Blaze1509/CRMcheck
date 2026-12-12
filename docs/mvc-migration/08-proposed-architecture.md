# Proposed architecture

Retain Node/TypeScript ESM, Express 4, Prisma 6/PostgreSQL, Socket.IO and Nodemailer. JSON is the HTTP view; the separate frontend is outside this backend restructuring. Use a modular monolith with routes, controllers and services; introduce repository functions only where query/transaction reuse or test isolation warrants them. No new framework, DI container, queue, microservices or generic repository hierarchy is required for MVC.

```text
backend/
  src/
    server.ts                   # bootstrap, listen and lifecycle
    app.ts                      # Express factory and ordered registrations
    config/{env,database,cors}.ts
    routes/{health,auth,users,calls,customers,notifications,reference,services,share,sales,orders}.routes.ts
    controllers/                # corresponding HTTP adapters
    services/                   # domain workflows and transaction owners
      auth/{sessions,tokens,otp,rateLimit}.ts
      {calls,customers,carryIn,sales,orders,reference}.service.ts
    repositories/               # explicit Prisma queries; accept tx where needed
    models/                     # domain types only when they add value
    policies/authorization.ts   # pure role/ownership/brand decisions
    middleware/{authenticate,requireRole,publicAccess,errorHandler,notFound,cacheControl}.ts
    validators/{queryFilters,auth,calls,services,sales,orders}.ts
    sockets/{index,sessions,publisher,events}.ts
    integrations/email.ts
    jobs/{keepAlive,otpCleanup,shareCleanup,notificationCleanup,publicTokenCleanup}.ts
    errors/{HttpError,InputError}.ts
    constants/                  # current role/status/event literals
    utils/text.ts
  prisma/schema.prisma          # authoritative persistence model, no duplicate ORM models
  prisma/migrations/            # reconcile in an independently reviewed DB workstream
  database/                     # retained historical repair scripts
  scripts/                      # operational tools; never run at HTTP startup
  tests/{unit,integration,contract,sockets,e2e,performance}/
```

Routes own URL/method and middleware order only. Controllers extract the current input, call a use case, preserve status/body/header/error shapes, and adapt returned values. Services enforce workflow rules and own transaction boundaries. Repositories execute Prisma/parameterized SQL with explicitly passed transaction clients; they do not emit sockets or send HTTP responses. Prisma schema remains the persistence model. Validators encode current validation before any separately approved strengthening. Policies centralize current permissions without widening or narrowing access. Middleware owns request cross-cutting behavior; preserve no-store/CORS/error/404 order. Configuration reads environment once and constructs adapters; avoid secret values in logs. Socket adapters reuse session/policy logic but keep transport payloads stable. Jobs explicitly register/dispose timers with injected clients. Email adapter retains current templates and failure behavior initially.

Each unit receives only dependencies it needs, passed through small constructors/factories or function arguments. Services may call other services/pure policies; repositories and policies must not import controllers/app/server. app.ts must be importable without listening, DB cleanup or live SMTP access. Achieving that is a future implementation step requiring approval. Preserve the currently installed major versions and ESM .js import paths.

The mapping in 09 and baseline.json assigns every file/FN/API/OP a proposed destination. Module path names for small reference resources may be consolidated during implementation with explicit mappings; no count equality requirement. DB schema fixes, security policy changes, pagination, response reshaping, durable OTP/outbox and distributed scheduling are separate changes requiring their own characterization and intentional-difference review.

