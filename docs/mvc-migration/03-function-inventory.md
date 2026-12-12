# Function inventory

All concrete function declarations, arrow functions, methods, constructors and anonymous callbacks in runtime, scripts and tests; declaration-only signatures are excluded. Each has a unique source-position ID and content-hashed file baseline. Inferred returns are recorded as expressions rather than fabricated type contracts. Calls are direct lexical evidence, not complete runtime reachability. No function is declared unused solely because lexical calls are absent. Exact implementations are available in the frozen source hashes and API snapshots; expressions below cover supporting flows.

## FN-ab12845ee16a: addGujaratCities

- [backend/scripts/add-gujarat-cities.js:34](../../backend/scripts/add-gujarat-cities.js#L34); operational; FunctionDeclaration; parent: top-level.
- Responsibility: Upsert predefined Gujarat city names, classify creation/existence by timestamps, count outcomes and disconnect.
- Inputs: none; return type: inferred; return expressions below.
- Destination: scripts/add-gujarat-cities.js. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/scripts/add-gujarat-cities.js:84; imported references: none.
- Dependencies/calls: console.log, prisma.city.upsert, cityName.trim, result.createdAt.getTime, result.updatedAt.getTime, console.error, prisma.city.count, prisma.$disconnect.
- DB: DB-219584bde874, DB-f4b5c737af50, DB-a2000867bafd; errors: ERR-31859ab1ba4b, ERR-722d37a16764, ERR-702c54871fc0.
- Branches: 53: wasCreated.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-2248dbfdb6a5: <anonymous>

- [backend/scripts/add-gujarat-cities.js:85](../../backend/scripts/add-gujarat-cities.js#L85); operational; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/scripts/add-gujarat-cities.js:85; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: scripts/add-gujarat-cities.js. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: console.log, process.exit.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
```ts
process.exit(0)
```

## FN-24cb1ed09c5e: <anonymous>

- [backend/scripts/add-gujarat-cities.js:89](../../backend/scripts/add-gujarat-cities.js#L89); operational; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/scripts/add-gujarat-cities.js:89; exact body and registration context recorded
- Inputs: error; return type: inferred; return expressions below.
- Destination: scripts/add-gujarat-cities.js. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: console.error, process.exit.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
```ts
process.exit(1)
```

## FN-0a68a84395f5: <anonymous>

- [backend/scripts/auditDatabase.mjs:5](../../backend/scripts/auditDatabase.mjs#L5); operational; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/scripts/auditDatabase.mjs:5; exact body and registration context recorded
- Inputs: tx; return type: inferred; return expressions below.
- Destination: scripts/auditDatabase.mjs. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: tx.$executeRaw, tx.$queryRaw.
- DB: DB-caa7cdb44030, DB-779be5cf0d68, DB-9bbc1d430190, DB-665eb3a85fae, DB-c7381869ecee, DB-1e48525d53da, DB-e29e68a7c8d1; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 11: historyTable[0]?.name.
- Returns:
```ts
{ tables, indexes, columns, migrations, passwordHealth }
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-0444c1b20c7a: <anonymous>

- [backend/scripts/auditDatabase.mjs:17](../../backend/scripts/auditDatabase.mjs#L17); operational; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/scripts/auditDatabase.mjs:17; exact body and registration context recorded
- Inputs: t; return type: inferred; return expressions below.
- Destination: scripts/auditDatabase.mjs. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-96515444fed6: <anonymous>

- [backend/scripts/checkMigrationHistory.mjs:7](../../backend/scripts/checkMigrationHistory.mjs#L7); operational; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/scripts/checkMigrationHistory.mjs:7; exact body and registration context recorded
- Inputs: a; b; return type: inferred; return expressions below.
- Destination: scripts/checkMigrationHistory.mjs. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: a.name.localeCompare.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-514c1bb28520: <anonymous>

- [backend/scripts/checkMigrationHistory.mjs:29](../../backend/scripts/checkMigrationHistory.mjs#L29); operational; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/scripts/checkMigrationHistory.mjs:29; exact body and registration context recorded
- Inputs: i; return type: inferred; return expressions below.
- Destination: scripts/checkMigrationHistory.mjs. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-e7f79e8e0ba6: migrateCitiesAndAreas

- [backend/scripts/migrate-cities-areas.js:5](../../backend/scripts/migrate-cities-areas.js#L5); operational; FunctionDeclaration; parent: top-level.
- Responsibility: Read SalesEntry city/area strings, upsert normalized references, deduplicate area/city keys and add default cities if none remain.
- Inputs: none; return type: inferred; return expressions below.
- Destination: scripts/migrate-cities-areas.js. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/scripts/migrate-cities-areas.js:115; imported references: none.
- Dependencies/calls: console.log, prisma.salesEntry.findMany, entry.city.trim, prisma.city.upsert, cityMap.set, console.error, allSalesEntries.filter, entry.area.trim, processedAreas.has, cityMap.get, prisma.area.upsert, processedAreas.add, prisma.city.count, prisma.city.create, prisma.area.count, prisma.$disconnect.
- DB: DB-5622e9b9c7d9, DB-5e4ba7e05a81, DB-78bd721538b7, DB-593cbbcd4619, DB-dfe852b928bb, DB-58ccfeb2dd69, DB-eb785d22ee15, DB-576700dd2886, DB-ecdb868572d5; errors: ERR-f021d71f0cae, ERR-ed110f171efe, ERR-3908e9d5ec4b, ERR-9031e6096e55, ERR-05b98c46c4d0.
- Branches: 20: entry.city && entry.city.trim(); 50: entry.area && entry.area.trim() && entry.city && entry.city.trim(); 52: !processedAreas.has(areaKey); 54: cityId; 81: cityCount === 0.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-c108215e4896: <anonymous>

- [backend/scripts/migrate-cities-areas.js:41](../../backend/scripts/migrate-cities-areas.js#L41); operational; ArrowFunction; parent: FN-e7f79e8e0ba6.
- Responsibility: Callback within migrateCitiesAndAreas; exact calls, returns, conditions and registration recorded
- Inputs: entry; return type: inferred; return expressions below.
- Destination: scripts/migrate-cities-areas.js. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: entry.area.trim, entry.city.trim.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-70799b0faa73: <anonymous>

- [backend/scripts/migrate-cities-areas.js:116](../../backend/scripts/migrate-cities-areas.js#L116); operational; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/scripts/migrate-cities-areas.js:116; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: scripts/migrate-cities-areas.js. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: console.log, process.exit.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
```ts
process.exit(0)
```

## FN-5cb2bdf78127: <anonymous>

- [backend/scripts/migrate-cities-areas.js:120](../../backend/scripts/migrate-cities-areas.js#L120); operational; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/scripts/migrate-cities-areas.js:120; exact body and registration context recorded
- Inputs: error; return type: inferred; return expressions below.
- Destination: scripts/migrate-cities-areas.js. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: console.error, process.exit.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
```ts
process.exit(1)
```

## FN-4b53bada6cdf: main

- [backend/scripts/seedHost.js:5](../../backend/scripts/seedHost.js#L5); operational; FunctionDeclaration; parent: top-level.
- Responsibility: Seed a HOST if username absent, bcrypt-hash both credentials and print account/credential details; operational only.
- Inputs: none; return type: inferred; return expressions below.
- Destination: scripts/seedHost.js. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/scripts/seedHost.js:47; imported references: none.
- Dependencies/calls: prisma.user.findUnique, console.log, bcrypt.hash, prisma.user.create.
- DB: DB-af5b6b00fa2a, DB-a11286a3c992; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 17: existingUser.
- Returns:
```ts
void
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-ecd2a124dc93: <anonymous>

- [backend/scripts/seedHost.js:48](../../backend/scripts/seedHost.js#L48); operational; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/scripts/seedHost.js:48; exact body and registration context recorded
- Inputs: e; return type: inferred; return expressions below.
- Destination: scripts/seedHost.js. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: console.error, process.exit.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
```ts
process.exit(1)
```

## FN-f4bbc9ca6090: <anonymous>

- [backend/scripts/seedHost.js:52](../../backend/scripts/seedHost.js#L52); operational; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/scripts/seedHost.js:52; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: scripts/seedHost.js. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.$disconnect.
- DB: DB-4a35f5c5d080; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-59ea818928f4: withRetry

- [backend/src/index.ts:72](../../backend/src/index.ts#L72); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Retry legacy DB connect/read operations up to maxRetries on selected connection/time-out errors; increasing two-second waits; rethrow other/final errors.
- Inputs: operation: () => Promise<T>; maxRetries = 3; return type: Promise<T>.
- Destination: src/config/databaseRetry.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/index.ts:105, backend/src/index.ts:468, backend/src/index.ts:472, backend/src/index.ts:492, backend/src/index.ts:544; imported references: none.
- Dependencies/calls: operation, ['P1001', 'P1017', 'P1002'].includes, error.message.includes, console.log.
- DB: none directly; inspect dependencies; errors: ERR-eb25a811d5ff, ERR-78acf2e3e465, ERR-5c42a48a0b50, ERR-07dec0dddccd.
- Branches: 77: i === maxRetries - 1; 80: ['P1001', 'P1017', 'P1002'].includes(error.code) || error.message.includes('timeout') || error.message.includes('connection') || error.message.includes('closed').
- Returns:
```ts
await operation()
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-bc137fd19e0b: <anonymous>

- [backend/src/index.ts:82](../../backend/src/index.ts#L82); runtime; ArrowFunction; parent: FN-59ea818928f4.
- Responsibility: Callback within withRetry; exact calls, returns, conditions and registration recorded
- Inputs: resolve; return type: inferred; return expressions below.
- Destination: src/config/databaseRetry.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: setTimeout.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-7c10d3234255: startKeepAlive

- [backend/src/index.ts:94](../../backend/src/index.ts#L94); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Parse configurable interval, skip when disabled, prevent overlapping SELECT 1 pings, unref timer and log outcomes.
- Inputs: none; return type: inferred; return expressions below.
- Destination: src/jobs/keepAlive.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/index.ts:479; imported references: none.
- Dependencies/calls: parseKeepAliveInterval, console.log, setInterval, keepAliveInterval.unref.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 96: interval === 0.
- Returns:
```ts
void
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-1a4223ba0dbb: <anonymous>

- [backend/src/index.ts:101](../../backend/src/index.ts#L101); runtime; ArrowFunction; parent: FN-7c10d3234255.
- Responsibility: Callback within startKeepAlive; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: src/jobs/keepAlive.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: withRetry, console.log, console.error.
- DB: none directly; inspect dependencies; errors: ERR-c4a9371e796c.
- Branches: 102: pending.
- Returns:
```ts
void
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-dfa2f1e174ed: <anonymous>

- [backend/src/index.ts:105](../../backend/src/index.ts#L105); runtime; ArrowFunction; parent: FN-1a4223ba0dbb.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: src/jobs/keepAlive.ts (owned callback) (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.$queryRaw.
- DB: DB-21a79c642dd0; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-2fb80ac271d5: <anonymous>

- [backend/src/index.ts:195](../../backend/src/index.ts#L195); runtime; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/src/index.ts:195; exact body and registration context recorded
- Inputs: _req: Request; res: Response; next: NextFunction; return type: inferred; return expressions below.
- Destination: src/server.ts + src/app.ts + module routes/controllers/services (see API/function records). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.setHeader, next.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-d25cb84a8616: <anonymous>

- [backend/src/index.ts:201](../../backend/src/index.ts#L201); runtime; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/src/index.ts:201; exact body and registration context recorded
- Inputs: origin; callback; return type: inferred; return expressions below.
- Destination: src/server.ts + src/app.ts + module routes/controllers/services (see API/function records). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: callback, allowedOrigins.includes, localhostPattern.test, console.warn.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 203: !origin; 206: allowedOrigins.includes(origin); 209: process.env.NODE_ENV !== 'production'; 211: localhostPattern.test(origin).
- Returns:
```ts
callback(null, true)
```
```ts
callback(null, true)
```
```ts
callback(null, true)
```
```ts
callback(new Error('Not allowed by CORS'))
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-baa4e353e56e: cleanExpiredOTPs

- [backend/src/index.ts:237](../../backend/src/index.ts#L237); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Remove expired entries from process-local OTP cache.
- Inputs: none; return type: inferred; return expressions below.
- Destination: src/jobs/otpCleanup.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/index.ts:408; imported references: none.
- Dependencies/calls: Date.now, otpCache.entries, otpCache.delete.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 240: data.expiresAt < now.
- Returns:
No explicit return; falls through or throws.
- Side effects:
```ts
otpCache.delete(key)
```

## FN-09b18ecf574b: cleanExpiredUsedTokens

- [backend/src/index.ts:247](../../backend/src/index.ts#L247); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Clear the entire replay set when it exceeds 1000; does not implement per-token expiry.
- Inputs: none; return type: inferred; return expressions below.
- Destination: src/jobs/shareCleanup.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/index.ts:409; imported references: none.
- Dependencies/calls: usedShareTokens.clear.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 250: usedShareTokens.size > 1000.
- Returns:
No explicit return; falls through or throws.
- Side effects:
```ts
usedShareTokens.clear()
```

## FN-265d986843de: generateOTP

- [backend/src/index.ts:274](../../backend/src/index.ts#L274); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Generate a six-digit numeric recovery code using Math.random.
- Inputs: none; return type: string.
- Destination: src/services/auth/otp.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/index.ts:781, backend/src/index.ts:962; imported references: none.
- Dependencies/calls: Math.floor(100000 + Math.random() * 900000).toString, Math.floor, Math.random.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
```ts
Math.floor(100000 + Math.random() * 900000).toString()
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-d1ffc3deed73: sendOTPEmail

- [backend/src/index.ts:279](../../backend/src/index.ts#L279); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Send HTML HOST secret-reset OTP mail using the shared Gmail transporter; return boolean on success/failure.
- Inputs: email: string; otp: string; return type: Promise<boolean>.
- Destination: src/integrations/email.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/index.ts:979; imported references: none.
- Dependencies/calls: emailTransporter.sendMail, console.error.
- DB: none directly; inspect dependencies; errors: ERR-fafeb5259134.
- Branches: none.
- Returns:
```ts
true
```
```ts
false
```
- Side effects:
```ts
emailTransporter.sendMail(mailOptions)
```

## FN-0ad9e1e782ad: sendDeletionNotificationEmail

- [backend/src/index.ts:309](../../backend/src/index.ts#L309); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Send completed-call deletion notice to HOST email list; swallow mail failure after logging.
- Inputs: hostEmails: string[]; deletedByName: string; deletedAt: Date; callCount: number; return type: Promise<void>.
- Destination: src/integrations/email.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/index.ts:2017; imported references: none.
- Dependencies/calls: hostEmails.join, deletedAt.toLocaleDateString, deletedAt.toLocaleTimeString, emailTransporter.sendMail, console.error.
- DB: none directly; inspect dependencies; errors: ERR-9ca382f7e843.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
```ts
emailTransporter.sendMail(mailOptions)
```

## FN-30b29de7a0a1: sendServiceDeletionNotificationEmail

- [backend/src/index.ts:346](../../backend/src/index.ts#L346); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Send delivered-service deletion notice to HOST email list; swallow mail failure after logging.
- Inputs: hostEmails: string[]; deletedByName: string; deletedAt: Date; serviceCount: number; return type: Promise<void>.
- Destination: src/integrations/email.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/index.ts:2944; imported references: none.
- Dependencies/calls: hostEmails.join, deletedAt.toLocaleDateString, deletedAt.toLocaleTimeString, emailTransporter.sendMail, console.error.
- DB: none directly; inspect dependencies; errors: ERR-7aef5e487d90.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
```ts
emailTransporter.sendMail(mailOptions)
```

## FN-084ce460d4c4: capitalize

- [backend/src/index.ts:382](../../backend/src/index.ts#L382); runtime; ArrowFunction; parent: top-level.
- Responsibility: Trim text, uppercase first character and lowercase remaining characters.
- Inputs: s: string; return type: inferred; return expressions below.
- Destination: src/utils/text.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/index.ts:3737, backend/src/index.ts:3738, backend/src/index.ts:3830, backend/src/index.ts:3831, backend/src/index.ts:3883, backend/src/index.ts:3909, backend/src/index.ts:4032, backend/src/index.ts:4058; imported references: none.
- Dependencies/calls: s.trim, s.trim().charAt(0).toUpperCase, s.trim().charAt, s.trim().slice(1).toLowerCase, s.trim().slice.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 382: s.trim().
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-c5c57c0ce16b: signToken

- [backend/src/index.ts:384](../../backend/src/index.ts#L384); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Issue seven-day JWT with configured signing secret.
- Inputs: payload: object; return type: inferred; return expressions below.
- Destination: src/services/auth/tokens.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/index.ts:584, backend/src/index.ts:697; imported references: none.
- Dependencies/calls: jwt.sign.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
```ts
jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-939b428dd9ad: cleanupOldNotifications

- [backend/src/index.ts:389](../../backend/src/index.ts#L389); runtime; ArrowFunction; parent: top-level.
- Responsibility: Delete persisted notifications older than 24 hours; log and swallow cleanup errors.
- Inputs: none; return type: inferred; return expressions below.
- Destination: src/jobs/notificationCleanup.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/index.ts:407, backend/src/index.ts:476; imported references: none.
- Dependencies/calls: Date.now, prisma.notification.deleteMany, console.log, console.error.
- DB: DB-e5ef9b55b715; errors: ERR-2f8e48750cfa.
- Branches: 397: result.count > 0.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-83ba3cbf4301: <anonymous>

- [backend/src/index.ts:406](../../backend/src/index.ts#L406); runtime; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/src/index.ts:406; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: src/server.ts + src/app.ts + module routes/controllers/services (see API/function records). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: cleanupOldNotifications, cleanExpiredOTPs, cleanExpiredUsedTokens.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-3846866d823c: emitToAll

- [backend/src/index.ts:415](../../backend/src/index.ts#L415); runtime; ArrowFunction; parent: top-level.
- Responsibility: Iterate connected sockets, apply event/record policy, emit allowed payloads or scoped removal hints.
- Inputs: event: string; data: any; return type: inferred; return expressions below.
- Destination: src/sockets/publisher.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/index.ts:1197, backend/src/index.ts:1278, backend/src/index.ts:1308, backend/src/index.ts:1311, backend/src/index.ts:1380, backend/src/index.ts:1433, backend/src/index.ts:1473, backend/src/index.ts:1518, backend/src/index.ts:1572, backend/src/index.ts:1630, backend/src/index.ts:1688, backend/src/index.ts:1737, backend/src/index.ts:1868, backend/src/index.ts:2008, backend/src/index.ts:2202, backend/src/index.ts:2212, backend/src/index.ts:2233, backend/src/index.ts:2258, backend/src/index.ts:2340, backend/src/index.ts:2354, backend/src/index.ts:2379, backend/src/index.ts:2398, backend/src/index.ts:2452, backend/src/index.ts:2462, backend/src/index.ts:2483, backend/src/index.ts:2507, backend/src/index.ts:2551, backend/src/index.ts:2575, backend/src/index.ts:2594, backend/src/index.ts:2638, backend/src/index.ts:2685, backend/src/index.ts:2721, backend/src/index.ts:2757, backend/src/index.ts:2811, backend/src/index.ts:2831, backend/src/index.ts:2849, backend/src/index.ts:2935, backend/src/index.ts:3329, backend/src/index.ts:3361, backend/src/index.ts:3463, backend/src/index.ts:3526, backend/src/index.ts:3585, backend/src/index.ts:3746, backend/src/index.ts:3776, backend/src/index.ts:3806, backend/src/index.ts:3853, backend/src/index.ts:3888, backend/src/index.ts:3892, backend/src/index.ts:3911, backend/src/index.ts:3943, backend/src/index.ts:4037, backend/src/index.ts:4041, backend/src/index.ts:4060, backend/src/index.ts:4099, backend/src/index.ts:4102, backend/src/index.ts:4191, backend/src/index.ts:4229, backend/src/index.ts:4272, backend/src/index.ts:4312, backend/src/index.ts:4352, backend/src/index.ts:4388, backend/src/index.ts:4447; imported references: none.
- Dependencies/calls: io.sockets.sockets.values, canReceiveEvent, socket.emit, event.startsWith, ['COMPANY_BASED_ACCESS', 'SALES_EXECUTIVE', 'COMPANY_PAYROLL'].includes.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 417: socket.data.user && canReceiveEvent(socket.data.user, event, data); 419: socket.data.user?.role === 'ENGINEER' && event.startsWith('call_') && data.id; 421: event.startsWith('order_') && data.id && ['COMPANY_BASED_ACCESS', 'SALES_EXECUTIVE', 'COMPANY_PAYROLL'].includes(socket.data.user?.role).
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-019c8c5de321: revokeSockets

- [backend/src/index.ts:426](../../backend/src/index.ts#L426); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Emit force_logout to a server-derived user room and forcibly disconnect those sockets.
- Inputs: userId: number; return type: inferred; return expressions below.
- Destination: src/sockets/sessions.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/index.ts:1276, backend/src/index.ts:1307, backend/src/index.ts:3941; imported references: none.
- Dependencies/calls: io.to(`user:${userId}`).emit, io.to, io.in(`user:${userId}`).disconnectSockets, io.in.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-1492fc02e77d: authMiddleware

- [backend/src/index.ts:430](../../backend/src/index.ts#L430); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Parse Bearer header; validate live account/session, attach identity and public profile; 401 invalid tokens or 503 transient auth unavailability.
- Inputs: req: Request; res: Response; next: NextFunction; return type: inferred; return expressions below.
- Destination: src/middleware/authenticate.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: auth?.startsWith, auth.split, res.status(401).json, res.status, authenticateSession, auth.slice, next, console.error, res.setHeader, res.status(503).json.
- DB: none directly; inspect dependencies; errors: ERR-ec9348d88333.
- Branches: 432: !auth?.startsWith('Bearer ') || auth.split(' ').length !== 2; 437: !user.
- Returns:
```ts
res.status(401).json({ error: 'Missing or invalid Authorization header' })
```
```ts
res.status(401).json({ error: 'Invalid token' })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-b627a0cf277a: <anonymous>

- [backend/src/index.ts:436](../../backend/src/index.ts#L436); runtime; ArrowFunction; parent: FN-1492fc02e77d.
- Responsibility: Callback within authMiddleware; exact calls, returns, conditions and registration recorded
- Inputs: profile; return type: inferred; return expressions below.
- Destination: src/middleware/authenticate.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-88bc56a84a4a: requireRole

- [backend/src/index.ts:448](../../backend/src/index.ts#L448); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Produce a middleware closure requiring authenticated user and membership in the supplied role array.
- Inputs: roles: string[]; return type: inferred; return expressions below.
- Destination: src/middleware/requireRole.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/index.ts:1147, backend/src/index.ts:1159, backend/src/index.ts:1207, backend/src/index.ts:1288, backend/src/index.ts:1388, backend/src/index.ts:1440, backend/src/index.ts:1580, backend/src/index.ts:1603, backend/src/index.ts:1795, backend/src/index.ts:1843, backend/src/index.ts:1882, backend/src/index.ts:1903, backend/src/index.ts:1916, backend/src/index.ts:1929, backend/src/index.ts:2180, backend/src/index.ts:2219, backend/src/index.ts:2243, backend/src/index.ts:2306, backend/src/index.ts:2361, backend/src/index.ts:2389, backend/src/index.ts:2430, backend/src/index.ts:2469, backend/src/index.ts:2493, backend/src/index.ts:2539, backend/src/index.ts:2561, backend/src/index.ts:2585, backend/src/index.ts:2645, backend/src/index.ts:3605, backend/src/index.ts:3623, backend/src/index.ts:3640, backend/src/index.ts:3694, backend/src/index.ts:3712, backend/src/index.ts:3756, backend/src/index.ts:3784, backend/src/index.ts:3814, backend/src/index.ts:3874, backend/src/index.ts:3899, backend/src/index.ts:3919, backend/src/index.ts:3965, backend/src/index.ts:3999, backend/src/index.ts:4023, backend/src/index.ts:4048, backend/src/index.ts:4068, backend/src/index.ts:4198, backend/src/index.ts:4397; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
```ts
(req: Request, res: Response, next: NextFunction) => {
        try {
            if (!req.user) return res.status(401).json({ error: 'Unauthenticated' });
            if (!roles.includes(req.user.role)) {
                return res.status(403).json({ error: 'Insufficient permissions' });
            }
            next();
        } catch (err: any) {
            console.error('Authorization error:', err);
            res.status(500).json({ error: 'Authorization failed' });
        }
    }
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-6adae7d54eb7: <anonymous>

- [backend/src/index.ts:449](../../backend/src/index.ts#L449); runtime; ArrowFunction; parent: FN-88bc56a84a4a.
- Responsibility: Callback within requireRole; exact calls, returns, conditions and registration recorded
- Inputs: req: Request; res: Response; next: NextFunction; return type: inferred; return expressions below.
- Destination: src/middleware/requireRole.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(401).json, res.status, roles.includes, res.status(403).json, next, console.error, res.status(500).json.
- DB: none directly; inspect dependencies; errors: ERR-2cb482732af9.
- Branches: 451: !req.user; 452: !roles.includes(req.user.role).
- Returns:
```ts
res.status(401).json({ error: 'Unauthenticated' })
```
```ts
res.status(403).json({ error: 'Insufficient permissions' })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-f7940d757178: initializeDatabase

- [backend/src/index.ts:466](../../backend/src/index.ts#L466); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Retry connection/user count, run notification cleanup and start conditional keep alive; propagate startup failure.
- Inputs: none; return type: inferred; return expressions below.
- Destination: src/config/database.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/index.ts:4498; imported references: none.
- Dependencies/calls: withRetry, console.log, cleanupOldNotifications, startKeepAlive, console.error.
- DB: none directly; inspect dependencies; errors: ERR-78a61f97b350, ERR-2d20997f071e.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-a9a2c9eb6a02: <anonymous>

- [backend/src/index.ts:468](../../backend/src/index.ts#L468); runtime; ArrowFunction; parent: FN-f7940d757178.
- Responsibility: Callback within initializeDatabase; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: src/config/database.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.$connect.
- DB: DB-72839a547691; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-40d05f56da82: <anonymous>

- [backend/src/index.ts:472](../../backend/src/index.ts#L472); runtime; ArrowFunction; parent: FN-f7940d757178.
- Responsibility: Callback within initializeDatabase; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: src/config/database.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.user.count.
- DB: DB-0cabcb6c8441; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-d59518fa54a5: GET /live

- [backend/src/index.ts:486](../../backend/src/index.ts#L486); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /live
- Inputs: _req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/live.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.json.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-6fe2f8b11cff: GET /health

- [backend/src/index.ts:489](../../backend/src/index.ts#L489); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /health
- Inputs: _req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/health.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: Date.now, withRetry, res.json, new Date().toISOString, console.error, res.status(500).json, res.status.
- DB: none directly; inspect dependencies; errors: ERR-c3c2a7a363a9.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-bca5cb725218: <anonymous>

- [backend/src/index.ts:492](../../backend/src/index.ts#L492); runtime; ArrowFunction; parent: FN-6fe2f8b11cff.
- Responsibility: Callback within GET /health; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: src/controllers/health.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.$queryRaw.
- DB: DB-e485bbb714d5; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-b1a22cb54dbe: GET /auth/rate-limit-status

- [backend/src/index.ts:513](../../backend/src/index.ts#L513); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /auth/rate-limit-status
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/auth.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: checkRateLimit, res.json.
- DB: none directly; inspect dependencies; errors: ERR-23db9e786306.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-286357046a7e: POST /auth/login

- [backend/src/index.ts:526](../../backend/src/index.ts#L526); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /auth/login
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/auth.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, checkRateLimit, res.status(429).json, withRetry, recordFailedAttempt, res.status(status).json, /^\$2[aby]\$\d{2}\$/.test, bcrypt.compare, console.error, resetRateLimit, credentialStamp, signToken, res.json, isTransientDatabaseConnectionError, res.setHeader, res.status(503).json, res.status(500).json.
- DB: none directly; inspect dependencies; errors: ERR-fd2351d33c4e, ERR-d5b8ed85437b.
- Branches: 528: !username || !password; 534: limitCheck.isLocked; 545: !user; 547: failResult.isLocked; 565: !ok; 567: failResult.isLocked; 581: user.role === 'COMPANY_BASED_ACCESS' && user.brandName; 600: isTransientDatabaseConnectionError(err).
- Returns:
```ts
res.status(400).json({ error: 'Username and password are required' })
```
```ts
res.status(429).json({
            error: limitCheck.message,
            isLocked: true,
            retryAfterSeconds: limitCheck.retryAfterSeconds,
            lockedUntil: limitCheck.lockedUntil
        })
```
```ts
res.status(status).json({
                error: failResult.message,
                remainingAttempts: failResult.remainingAttempts,
                isLocked: failResult.isLocked,
                retryAfterSeconds: failResult.retryAfterSeconds,
                lockedUntil: failResult.lockedUntil
            })
```
```ts
res.status(status).json({
                error: failResult.message,
                remainingAttempts: failResult.remainingAttempts,
                isLocked: failResult.isLocked,
                retryAfterSeconds: failResult.retryAfterSeconds,
                lockedUntil: failResult.lockedUntil
            })
```
```ts
res.status(503).json({ error: 'Database connection is temporarily unavailable. Please try again.', retryable: true })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-5690d9d39b67: <anonymous>

- [backend/src/index.ts:544](../../backend/src/index.ts#L544); runtime; ArrowFunction; parent: FN-286357046a7e.
- Responsibility: Callback within POST /auth/login; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: src/controllers/auth.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.user.findUnique.
- DB: DB-606b65cb2811; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-115abcbd2b41: GET /auth/me

- [backend/src/index.ts:608](../../backend/src/index.ts#L608); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /auth/me
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/auth.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(404).json, res.status, res.json.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 610: !req.accountProfile.
- Returns:
```ts
res.status(404).json({ error: 'User not found' })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-df99bab95833: POST /auth/verify-secret

- [backend/src/index.ts:614](../../backend/src/index.ts#L614); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /auth/verify-secret
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/auth.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, res.status(401).json, checkRateLimit, res.status(429).json, prisma.user.findUnique, res.status(404).json, bcrypt.compare, recordFailedAttempt, res.status(status).json, resetRateLimit, res.json, console.error, res.status(500).json.
- DB: DB-53a8d027be01; errors: ERR-5bc459112383.
- Branches: 618: !secretPassword; 622: !user?.id; 628: limitCheck.isLocked; 643: !dbUser; 648: !isValidSecret && dbUser.secretPassword !== secretPassword; 650: failResult.isLocked.
- Returns:
```ts
res.status(400).json({ error: 'Secret password is required' })
```
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(429).json({
            error: limitCheck.message,
            isLocked: true,
            retryAfterSeconds: limitCheck.retryAfterSeconds,
            lockedUntil: limitCheck.lockedUntil
        })
```
```ts
res.status(404).json({ error: 'User not found' })
```
```ts
res.status(status).json({
                error: failResult.message,
                remainingAttempts: failResult.remainingAttempts,
                isLocked: failResult.isLocked,
                retryAfterSeconds: failResult.retryAfterSeconds,
                lockedUntil: failResult.lockedUntil
            })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-19ef6abab59f: POST /auth/special-admin-login

- [backend/src/index.ts:671](../../backend/src/index.ts#L671); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /auth/special-admin-login
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/auth.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, checkRateLimit, res.status(429).json, res.status(503).json, resetRateLimit, signToken, credentialStamp, res.json, recordFailedAttempt, res.status(status).json.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 674: !username || !password; 679: limitCheck.isLocked; 690: !adminUsername || !adminPassword || adminPassword === 'REMOVED'; 694: username === adminUsername && password === adminPassword; 715: failResult.isLocked.
- Returns:
```ts
res.status(400).json({ error: 'Username and password are required' })
```
```ts
res.status(429).json({
            error: limitCheck.message,
            isLocked: true,
            retryAfterSeconds: limitCheck.retryAfterSeconds,
            lockedUntil: limitCheck.lockedUntil
        })
```
```ts
res.status(503).json({ error: 'Special administrator access is not configured' })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-bdbc4ba637aa: POST /auth/special-admin-verify-secret

- [backend/src/index.ts:726](../../backend/src/index.ts#L726); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /auth/special-admin-verify-secret
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/auth.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, checkRateLimit, res.status(429).json, resetRateLimit, res.json, recordFailedAttempt, res.status(status).json.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 729: !secret; 735: limitCheck.isLocked; 746: secret === adminSecret; 751: failResult.isLocked.
- Returns:
```ts
res.status(400).json({ error: 'Secret is required' })
```
```ts
res.status(429).json({
            error: limitCheck.message,
            isLocked: true,
            retryAfterSeconds: limitCheck.retryAfterSeconds,
            lockedUntil: limitCheck.lockedUntil
        })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-ec4bdafa0ad6: POST /auth/special-admin-request-otp

- [backend/src/index.ts:762](../../backend/src/index.ts#L762); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /auth/special-admin-request-otp
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/auth.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, res.status(401).json, generateOTP, crypto.randomBytes(32).toString, crypto.randomBytes, Date.now, otpCache.set, emailTransporter.sendMail, res.json, console.error, res.status(500).json.
- DB: none directly; inspect dependencies; errors: ERR-cc9f76dcafe2.
- Branches: 765: !email || !secret; 772: secret !== adminSecret; 776: email !== adminEmail.
- Returns:
```ts
res.status(400).json({ error: 'Email and secret are required' })
```
```ts
res.status(401).json({ error: 'Invalid secret' })
```
```ts
res.status(400).json({ error: 'Email does not match admin email' })
```
- Side effects:
```ts
otpCache.set(token, {
            email,
            otp,
            expiresAt,
            used: false,
            type: 'special_admin'
        })
```
```ts
emailTransporter.sendMail(mailOptions)
```

## FN-3ec4a481336a: POST /auth/special-admin-verify-otp

- [backend/src/index.ts:821](../../backend/src/index.ts#L821); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /auth/special-admin-verify-otp
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/auth.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, checkRateLimit, res.status(429).json, otpCache.get, Date.now, otpCache.delete, recordFailedAttempt, res.status(status).json, resetRateLimit, otpCache.set, res.json.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 824: !email || !otp || !token; 830: limitCheck.isLocked; 841: !otpData || otpData.type !== 'special_admin'; 845: otpData.expiresAt < Date.now(); 850: otpData.used; 854: otpData.email !== email || otpData.otp !== otp; 856: failResult.isLocked.
- Returns:
```ts
res.status(400).json({ error: 'Email, OTP, and token are required' })
```
```ts
res.status(429).json({
            error: limitCheck.message,
            isLocked: true,
            retryAfterSeconds: limitCheck.retryAfterSeconds,
            lockedUntil: limitCheck.lockedUntil
        })
```
```ts
res.status(400).json({ error: 'Invalid or expired OTP token' })
```
```ts
res.status(400).json({ error: 'OTP has expired' })
```
```ts
res.status(400).json({ error: 'OTP already used' })
```
```ts
res.status(status).json({
            error: failResult.message || 'Invalid OTP',
            remainingAttempts: failResult.remainingAttempts,
            isLocked: failResult.isLocked,
            retryAfterSeconds: failResult.retryAfterSeconds,
            lockedUntil: failResult.lockedUntil
        })
```
- Side effects:
```ts
otpCache.delete(token)
```
```ts
otpCache.set(token, otpData)
```

## FN-e4f5ee4ef116: POST /auth/special-admin-update-credentials

- [backend/src/index.ts:873](../../backend/src/index.ts#L873); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /auth/special-admin-update-credentials
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/auth.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, otpCache.get, Date.now, otpCache.delete, res.json.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 882: !email || !otp || !token; 886: !newUsername && !newPassword; 892: !otpData || otpData.type !== 'special_admin'; 896: otpData.expiresAt < Date.now(); 901: otpData.used; 905: !otpData.verified; 909: otpData.email !== email || otpData.otp !== otp; 921: newPassword.
- Returns:
```ts
res.status(400).json({ error: 'Email, OTP, and token are required' })
```
```ts
res.status(400).json({ error: 'At least one of username or password must be provided' })
```
```ts
res.status(400).json({ error: 'Invalid or expired OTP token' })
```
```ts
res.status(400).json({ error: 'OTP has expired' })
```
```ts
res.status(400).json({ error: 'OTP already used' })
```
```ts
res.status(400).json({ error: 'OTP not verified' })
```
```ts
res.status(400).json({ error: 'Invalid OTP' })
```
- Side effects:
```ts
otpCache.delete(token)
```
```ts
otpCache.delete(token)
```

## FN-08b9f7ccc9b3: POST /auth/forgot-password

- [backend/src/index.ts:926](../../backend/src/index.ts#L926); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /auth/forgot-password
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/auth.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, res.status(401).json, prisma.user.findUnique, res.status(404).json, console.log, res.status(403).json, generateOTP, crypto.randomBytes(32).toString, crypto.randomBytes, Date.now, otpCache.set, Promise.race, sendOTPEmail, res.json, console.error, res.status(500).json.
- DB: DB-7bd5ab751274; errors: ERR-4d0153a59732, ERR-87447b37b15d, ERR-5f96e77e698c.
- Branches: 930: !email; 934: !user?.id; 945: !dbUser; 953: dbUser.email !== email; 957: dbUser.role !== 'HOST'; 985: !emailSent.
- Returns:
```ts
res.status(400).json({ error: 'Email is required' })
```
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(404).json({ error: 'User not found' })
```
```ts
res.status(400).json({ error: `Email does not match your account. Your registered email is: ${dbUser.email}` })
```
```ts
res.status(403).json({ error: 'Only HOST users can reset secret password' })
```
- Side effects:
```ts
otpCache.set(token, {
            email,
            otp,
            expiresAt,
            used: false
        })
```

## FN-ebae7b1ce6a8: <anonymous>

- [backend/src/index.ts:980](../../backend/src/index.ts#L980); runtime; ArrowFunction; parent: FN-08b9f7ccc9b3.
- Responsibility: Callback within POST /auth/forgot-password; exact calls, returns, conditions and registration recorded
- Inputs: _; reject; return type: inferred; return expressions below.
- Destination: src/controllers/auth.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: setTimeout.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-4611cb195dbe: <anonymous>

- [backend/src/index.ts:981](../../backend/src/index.ts#L981); runtime; ArrowFunction; parent: FN-ebae7b1ce6a8.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: src/controllers/auth.controller.ts (owned callback) (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: reject.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-52b471319205: POST /auth/verify-otp

- [backend/src/index.ts:1007](../../backend/src/index.ts#L1007); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /auth/verify-otp
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/auth.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: console.log, token?.substring, res.status(400).json, res.status, res.status(401).json, prisma.user.findUnique, otpCache.get, Date.now, otpCache.delete, otpCache.set, res.json, console.error, res.status(500).json.
- DB: DB-da9327edb88a; errors: ERR-b890a6fd028a.
- Branches: 1013: !email || !otp || !token; 1017: !user; 1030: !dbUser || dbUser.email !== email; 1038: otpData; 1043: !otpData; 1047: otpData.expiresAt < Date.now(); 1052: otpData.used; 1056: otpData.email !== email || otpData.otp !== otp.
- Returns:
```ts
res.status(400).json({ error: 'Email, OTP, and token are required' })
```
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(400).json({ error: 'Invalid email' })
```
```ts
res.status(400).json({ error: 'Invalid or expired OTP token' })
```
```ts
res.status(400).json({ error: 'OTP has expired' })
```
```ts
res.status(400).json({ error: 'OTP already used' })
```
```ts
res.status(400).json({ error: 'Invalid OTP code' })
```
- Side effects:
```ts
otpCache.delete(token)
```
```ts
otpCache.set(token, otpData)
```

## FN-3f997dfe8be6: POST /auth/reset-password

- [backend/src/index.ts:1071](../../backend/src/index.ts#L1071); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /auth/reset-password
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/auth.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, res.status(401).json, prisma.user.findUnique, res.status(403).json, otpCache.get, Date.now, otpCache.delete, prisma.user.update, bcrypt.hash, res.json, res.status(500).json.
- DB: DB-5a7872dbf257, DB-9d29e4b0337a; errors: ERR-606ac359c7f8.
- Branches: 1080: !email || !otp || !token || !newPassword; 1084: newPassword.length < 6; 1088: !user; 1099: !dbUser || dbUser.email !== email; 1103: dbUser.role !== 'HOST'; 1110: !otpData; 1114: otpData.expiresAt < Date.now(); 1119: otpData.used; 1123: !otpData.verified; 1127: otpData.email !== email || otpData.otp !== otp.
- Returns:
```ts
res.status(400).json({ error: 'All fields are required' })
```
```ts
res.status(400).json({ error: 'Secret password must be at least 6 characters long' })
```
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(400).json({ error: 'Invalid email' })
```
```ts
res.status(403).json({ error: 'Only HOST users can reset secret password' })
```
```ts
res.status(400).json({ error: 'Invalid or expired OTP token' })
```
```ts
res.status(400).json({ error: 'OTP has expired' })
```
```ts
res.status(400).json({ error: 'OTP already used' })
```
```ts
res.status(400).json({ error: 'OTP not verified. Please verify OTP first.' })
```
```ts
res.status(400).json({ error: 'Invalid OTP' })
```
- Side effects:
```ts
otpCache.delete(token)
```
```ts
otpCache.delete(token)
```

## FN-8713d06943cb: GET /users

- [backend/src/index.ts:1147](../../backend/src/index.ts#L1147); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /users
- Inputs: _req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/users.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.user.findMany, res.json, res.status(500).json, res.status, String.
- DB: DB-7f12ade15254; errors: ERR-d73930b44bfe.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-0ed9faf6594e: POST /users

- [backend/src/index.ts:1159](../../backend/src/index.ts#L1159); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /users
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/users.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, ['HOST', 'ADMIN', 'ENGINEER', 'SALES_EXECUTIVE', 'ACCOUNTANT', 'COMPANY_PAYROLL', 'TALLY_CALLER', 'SALES_ADMIN', 'COMPANY_BASED_ACCESS'].includes, brandName.trim, prisma.brand.findFirst, bcrypt.hash, prisma.user.create, brandName!.trim, emitToAll, res.status(201).json, res.status(500).json, String.
- DB: DB-06ed821bf80c, DB-193abc5b820f; errors: ERR-99c28d49f5fb.
- Branches: 1162: !username || !password || !email || !phone || !role; 1166: !['HOST', 'ADMIN', 'ENGINEER', 'SALES_EXECUTIVE', 'ACCOUNTANT', 'COMPANY_PAYROLL', 'TALLY_CALLER', 'SALES_ADMIN', 'COMPANY_BASED_ACCESS'].includes(role); 1171: role === 'COMPANY_BASED_ACCESS'; 1172: !brandName || !brandName.trim(); 1176: !brand; 1184: role === 'COMPANY_BASED_ACCESS'; 1200: err.code === 'P2002'.
- Returns:
```ts
res.status(400).json({ error: "username, password, email, phone, and role are required" })
```
```ts
res.status(400).json({ error: "Invalid role" })
```
```ts
res.status(400).json({ error: 'brandName is required for COMPANY_BASED_ACCESS role' })
```
```ts
res.status(400).json({ error: 'Invalid or inactive brand name' })
```
```ts
res.status(400).json({ error: 'Username, email, or phone already exists' })
```
- Side effects:
```ts
emitToAll('user_created', userResponse)
```

## FN-1b2b501bb5a3: PUT /users/:id

- [backend/src/index.ts:1207](../../backend/src/index.ts#L1207); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: PUT /users/:id
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/users.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, prisma.user.findUnique, res.status(404).json, res.status, bcrypt.hash, ['HOST', 'ADMIN', 'ENGINEER', 'SALES_EXECUTIVE', 'ACCOUNTANT', 'COMPANY_PAYROLL', 'TALLY_CALLER', 'SALES_ADMIN', 'COMPANY_BASED_ACCESS'].includes, updateBrandName?.trim, res.status(400).json, prisma.brand.findFirst, updateBrandName.trim, prisma.user.update, revokeSockets, emitToAll, res.json, res.status(500).json, String.
- DB: DB-4490219a32f5, DB-4f0a62f9745a, DB-144cce60ade4, DB-cb4647a64846; errors: ERR-06ad49f5fad4.
- Branches: 1220: !currentUser; 1226: username && username !== currentUser.username; 1230: email && email !== currentUser.email; 1234: phone && phone !== currentUser.phone; 1238: password; 1243: role && ['HOST', 'ADMIN', 'ENGINEER', 'SALES_EXECUTIVE', 'ACCOUNTANT', 'COMPANY_PAYROLL', 'TALLY_CALLER', 'SALES_ADMIN', 'COMPANY_BASED_ACCESS'].includes(role); 1246: role === 'HOST' && currentUser.role !== 'HOST'; 1248: role !== 'HOST' && currentUser.role === 'HOST'; 1252: role === 'COMPANY_BASED_ACCESS'; 1254: !bn; 1256: !brand; 1261: updateBrandName !== undefined && currentUser.role === 'COMPANY_BASED_ACCESS'; 1263: !bn; 1265: !brand; 1281: err.code === 'P2002'.
- Returns:
```ts
res.status(404).json({ error: 'User not found' })
```
```ts
res.status(400).json({ error: 'brandName is required for COMPANY_BASED_ACCESS role' })
```
```ts
res.status(400).json({ error: 'Invalid or inactive brand name' })
```
```ts
res.status(400).json({ error: 'brandName is required for COMPANY_BASED_ACCESS role' })
```
```ts
res.status(400).json({ error: 'Invalid or inactive brand name' })
```
```ts
res.status(400).json({ error: 'Username, email, or phone already exists' })
```
- Side effects:
```ts
revokeSockets(userId)
```
```ts
emitToAll('user_updated', user)
```

## FN-4659452b31a1: DELETE /users/:id

- [backend/src/index.ts:1288](../../backend/src/index.ts#L1288); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: DELETE /users/:id
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/users.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: Number, Number.isSafeInteger, res.status(400).json, res.status, serializable, revokeSockets, emitToAll, res.json, res.status(error.status).json, res.status(409).json, console.error, res.status(500).json.
- DB: none directly; inspect dependencies; errors: ERR-51d5291c088d.
- Branches: 1290: !Number.isSafeInteger(userId) || userId < 1; 1314: error instanceof HttpError; 1315: error.code === 'P2003'.
- Returns:
```ts
res.status(400).json({ error: 'Invalid user ID' })
```
```ts
res.status(error.status).json({ error: error.message })
```
```ts
res.status(409).json({ error: 'This user has historical records and cannot be deleted' })
```
- Side effects:
```ts
revokeSockets(userId)
```
```ts
emitToAll('call_updated', {
            ...call, assignedTo: null, status: 'PENDING', assignedAt: null, assignedBy: null, engineerRemark: null
        })
```
```ts
emitToAll('user_deleted_broadcast', { id: userId, username: currentUser.username })
```

## FN-c00bdc702eff: <anonymous>

- [backend/src/index.ts:1292](../../backend/src/index.ts#L1292); runtime; ArrowFunction; parent: FN-4659452b31a1.
- Responsibility: Callback within DELETE /users/:id; exact calls, returns, conditions and registration recorded
- Inputs: tx; return type: inferred; return expressions below.
- Destination: src/controllers/users.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: tx.user.findUnique, tx.call.findMany, tx.call.updateMany, Promise.all, tx.deletionHistory.count, tx.serviceDeletionHistory.count, tx.user.delete.
- DB: DB-eef87d4c16c9, DB-304bc225ea14, DB-c794b8306a43, DB-61bd7b663308, DB-b3e48a119eab, DB-a6a19a99ea35; errors: ERR-220b3489d24c, ERR-95e1e41fb9d9.
- Branches: 1294: !currentUser; 1303: callAudit || serviceAudit.
- Returns:
```ts
{ currentUser, calls }
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-8e8d03863ed1: GET /calls

- [backend/src/index.ts:1322](../../backend/src/index.ts#L1322); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /calls
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/calls.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: Object.keys, prisma.call.findMany, res.json, res.status(500).json, res.status, String.
- DB: DB-a8b36765c6be; errors: ERR-64f6709209d0.
- Branches: 1328: userRole === 'ENGINEER'; 1338: Object.keys(whereClause).length > 0.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-89314a65657d: POST /calls

- [backend/src/index.ts:1347](../../backend/src/index.ts#L1347); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /calls
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/calls.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, createCallWithCustomer, emitToAll, res.status(201).json, res.status(500).json.
- DB: none directly; inspect dependencies; errors: ERR-072f469d95b9.
- Branches: 1360: !customerName || !phone || !address || !problem || !category; 1372: assignedTo; 1374: assignedTo; 1375: assignedTo.
- Returns:
```ts
res.status(400).json({ error: 'Customer name, phone, address, problem, and category are required' })
```
- Side effects:
```ts
emitToAll('call_created', call)
```

## FN-7515a5dca6aa: PUT /calls/:id

- [backend/src/index.ts:1388](../../backend/src/index.ts#L1388); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: PUT /calls/:id
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/calls.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, isNaN, res.status(400).json, res.status, prisma.call.findUnique, res.status(404).json, prisma.call.update, emitToAll, res.json, res.status(500).json.
- DB: DB-16f9de851ecd, DB-28f53a801b71; errors: ERR-ce4859347475.
- Branches: 1390: isNaN(callId); 1396: !existingCall; 1399: existingCall.status === 'COMPLETED'; 1421: assignedTo !== undefined && assignedTo; 1421: assignedTo === null || assignedTo === ''; 1424: assignedTo !== undefined.
- Returns:
```ts
res.status(400).json({ error: 'Invalid call ID' })
```
```ts
res.status(404).json({ error: 'Call not found' })
```
```ts
res.status(400).json({ error: 'Cannot edit completed calls' })
```
- Side effects:
```ts
emitToAll('call_updated', call)
```

## FN-c4fa6b41b009: POST /calls/:id/assign

- [backend/src/index.ts:1440](../../backend/src/index.ts#L1440); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /calls/:id/assign
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/calls.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, res.status(400).json, res.status, prisma.call.findUnique, res.status(404).json, prisma.call.update, emitToAll, res.json, res.status(500).json.
- DB: DB-e7bc964b1471, DB-6ac2b57976fa; errors: ERR-702a01e206e7.
- Branches: 1444: !assignee; 1451: !existingCall; 1455: existingCall.status === 'COMPLETED'; 1463: existingCall.status === 'VISITED'.
- Returns:
```ts
res.status(400).json({ error: 'Assignee is required' })
```
```ts
res.status(404).json({ error: 'Call not found' })
```
```ts
res.status(400).json({ error: 'Cannot assign a completed call' })
```
- Side effects:
```ts
emitToAll('call_assigned', call)
```

## FN-9188f2766478: POST /calls/:id/complete

- [backend/src/index.ts:1480](../../backend/src/index.ts#L1480); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /calls/:id/complete
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/calls.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, prisma.call.findUnique, res.status(404).json, res.status, ['HOST', 'ADMIN'].includes, res.status(403).json, prisma.call.update, emitToAll, res.json, res.status(500).json.
- DB: DB-bc61fee706be, DB-05f90700b89d; errors: ERR-517be948b069.
- Branches: 1492: !call; 1497: !canComplete; 1506: engineerRemark !== undefined; 1508: dcRequired === true; 1509: dcRequired === true.
- Returns:
```ts
res.status(404).json({ error: 'Call not found' })
```
```ts
res.status(403).json({ error: 'Cannot complete this call' })
```
- Side effects:
```ts
emitToAll('call_completed', updatedCall)
```

## FN-49693d374033: POST /calls/:id/visited

- [backend/src/index.ts:1525](../../backend/src/index.ts#L1525); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /calls/:id/visited
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/calls.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, visitedRemark.trim, res.status(400).json, res.status, prisma.call.findUnique, res.status(404).json, ['HOST', 'ADMIN'].includes, res.status(403).json, new Date().toLocaleString, prisma.call.update, emitToAll, res.json, res.status(500).json.
- DB: DB-da4a6e8a202e, DB-4766725805da; errors: ERR-74cc81e76605.
- Branches: 1530: !visitedRemark || !visitedRemark.trim(); 1536: !call; 1542: !canMarkVisited; 1557: call.visitedRemark.
- Returns:
```ts
res.status(400).json({ error: 'Visited remark is required' })
```
```ts
res.status(404).json({ error: 'Call not found' })
```
```ts
res.status(403).json({ error: 'Cannot mark this call as visited' })
```
- Side effects:
```ts
emitToAll('call_visited', updatedCall)
```

## FN-437b25862067: GET /calls/dc

- [backend/src/index.ts:1580](../../backend/src/index.ts#L1580); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /calls/dc
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/calls.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.call.findMany, res.json, res.status(500).json, res.status.
- DB: DB-d1a3fe3da982; errors: ERR-f62d16799527.
- Branches: 1586: status === 'pending'; 1588: status === 'completed'.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-05d5115bc627: POST /calls/:id/complete-dc

- [backend/src/index.ts:1603](../../backend/src/index.ts#L1603); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /calls/:id/complete-dc
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/calls.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, prisma.call.findUnique, res.status(404).json, res.status, res.status(400).json, prisma.call.update, emitToAll, res.json, res.status(500).json.
- DB: DB-86dd26008e81, DB-32bf943fb4b4; errors: ERR-ccbc5977fe98.
- Branches: 1609: !call; 1613: !call.dcRequired; 1617: call.dcStatus === 'COMPLETED'.
- Returns:
```ts
res.status(404).json({ error: 'Call not found' })
```
```ts
res.status(400).json({ error: 'This call does not require DC' })
```
```ts
res.status(400).json({ error: 'DC already completed' })
```
- Side effects:
```ts
emitToAll('dc_completed', updatedCall)
```

## FN-de222adff599: POST /calls/check-duplicate

- [backend/src/index.ts:1638](../../backend/src/index.ts#L1638); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /calls/check-duplicate
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/calls.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, prisma.call.findFirst, res.json, res.status(500).json, String.
- DB: DB-1364b8a59201; errors: ERR-387e46432e28.
- Branches: 1641: !phone || !category.
- Returns:
```ts
res.status(400).json({ error: 'Phone and category are required' })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-8f7d1aa16885: PUT /calls/:id/increment

- [backend/src/index.ts:1673](../../backend/src/index.ts#L1673); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: PUT /calls/:id/increment
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/calls.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: Number, Number.isSafeInteger, res.status(400).json, res.status, prisma.call.update, emitToAll, notificationUsers.add, prisma.user.findMany, admins.forEach, call.visitedRemark?.split, Array.from(notificationUsers).map, Array.from, prisma.notification.createMany, notifications.forEach, console.error, res.json, res.status(404).json, res.status(500).json, String.
- DB: DB-8670eda3c27d, DB-efccc6a7a729, DB-94e2dc258de3; errors: ERR-d3b6ea358650, ERR-10c09582cd3c.
- Branches: 1675: !Number.isSafeInteger(callId) || callId < 1; 1695: call.createdBy && call.createdBy !== user?.username; 1700: call.assignedTo && call.assignedTo !== user?.username; 1717: notificationUsers.size > 0; 1719: isVisitedCall; 1721: isVisitedCall; 1722: isVisitedCall; 1746: err.code === 'P2025'.
- Returns:
```ts
res.status(400).json({ error: 'Invalid call ID' })
```
```ts
res.status(404).json({ error: 'Call not found' })
```
- Side effects:
```ts
emitToAll('call_updated', updatedCall)
```

## FN-602774feae39: <anonymous>

- [backend/src/index.ts:1710](../../backend/src/index.ts#L1710); runtime; ArrowFunction; parent: FN-8f7d1aa16885.
- Responsibility: Callback within PUT /calls/:id/increment; exact calls, returns, conditions and registration recorded
- Inputs: admin; return type: inferred; return expressions below.
- Destination: src/controllers/calls.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: notificationUsers.add.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 1711: admin.username !== user?.username.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-fedc47712322: <anonymous>

- [backend/src/index.ts:1726](../../backend/src/index.ts#L1726); runtime; ArrowFunction; parent: FN-8f7d1aa16885.
- Responsibility: Callback within PUT /calls/:id/increment; exact calls, returns, conditions and registration recorded
- Inputs: userId; return type: inferred; return expressions below.
- Destination: src/controllers/calls.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-b65ca5946c9d: <anonymous>

- [backend/src/index.ts:1736](../../backend/src/index.ts#L1736); runtime; ArrowFunction; parent: FN-8f7d1aa16885.
- Responsibility: Callback within PUT /calls/:id/increment; exact calls, returns, conditions and registration recorded
- Inputs: notification; return type: inferred; return expressions below.
- Destination: src/controllers/calls.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: emitToAll.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
```ts
emitToAll('notification_created', notification)
```

## FN-42c7cef94c82: GET /customers/:id/history

- [backend/src/index.ts:1752](../../backend/src/index.ts#L1752); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /customers/:id/history
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/customers.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.json, customerHistory, res.status(error.status).json, res.status, console.error, res.status(500).json.
- DB: none directly; inspect dependencies; errors: ERR-5efbadb4a6e1.
- Branches: 1756: error instanceof HttpError.
- Returns:
```ts
res.status(error.status).json({ error: error.message })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-a20d222638ee: GET /customers

- [backend/src/index.ts:1762](../../backend/src/index.ts#L1762); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /customers
- Inputs: _req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/customers.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.customer.findMany, res.json, res.status(500).json, res.status, String.
- DB: DB-92e8e389c3f5; errors: ERR-f468fc4b8304.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-38abd84ccb98: GET /customers/phone/:phone

- [backend/src/index.ts:1771](../../backend/src/index.ts#L1771); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /customers/phone/:phone
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/customers.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, prisma.customer.findUnique, res.status(404).json, res.json, res.status(500).json, String.
- DB: DB-e78d8ed93e7c; errors: ERR-8a56861dbeaf.
- Branches: 1773: !phone; 1776: !customer.
- Returns:
```ts
res.status(400).json({ error: 'phone is required' })
```
```ts
res.status(404).json({ error: 'Not found' })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-3451b88e14a6: GET /carry-in-customers/phone/:phone

- [backend/src/index.ts:1783](../../backend/src/index.ts#L1783); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /carry-in-customers/phone/:phone
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/carry-in-customers.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, prisma.customer.findUnique, res.status(404).json, res.json, res.status(500).json, String.
- DB: DB-6164005143c2; errors: ERR-ed839cb33bda.
- Branches: 1785: !phone; 1788: !customer.
- Returns:
```ts
res.status(400).json({ error: 'phone is required' })
```
```ts
res.status(404).json({ error: 'Not found' })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-71aceb680856: GET /customers/analytics

- [backend/src/index.ts:1795](../../backend/src/index.ts#L1795); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /customers/analytics
- Inputs: _req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/customers.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.customer.findMany, res.json, res.status(500).json, res.status, String.
- DB: DB-a33a02816797; errors: ERR-afc801f0cd0a.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-fbd27e792368: GET /customers/directory

- [backend/src/index.ts:1820](../../backend/src/index.ts#L1820); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /customers/directory
- Inputs: _req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/customers.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.customer.findMany, res.json, res.status(500).json, res.status, String.
- DB: DB-b996023223c9; errors: ERR-a5df6e8278ba.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-6bf09e5896df: PUT /customers/:id

- [backend/src/index.ts:1843](../../backend/src/index.ts#L1843); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: PUT /customers/:id
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/customers.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, isNaN, res.status(400).json, res.status, prisma.customer.update, emitToAll, res.json, res.status(404).json, res.status(500).json, String.
- DB: DB-ce47c4bde6a4; errors: ERR-2a70b0c41f98.
- Branches: 1852: isNaN(customerId); 1858: name !== undefined; 1859: phone !== undefined; 1860: email !== undefined; 1861: address !== undefined; 1871: err.code === 'P2002'; 1874: err.code === 'P2025'.
- Returns:
```ts
res.status(400).json({ error: 'Invalid customer ID' })
```
```ts
res.status(400).json({ error: 'Phone number already exists' })
```
```ts
res.status(404).json({ error: 'Customer not found' })
```
- Side effects:
```ts
emitToAll('customer_updated', customer)
```

## FN-b88cc86a0fed: GET /analytics/engineers

- [backend/src/index.ts:1882](../../backend/src/index.ts#L1882); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /analytics/engineers
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/analytics.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: /^\d+$/.test, Number, Date.now, prisma.$queryRaw, engineerAnalyticsQuery, res.json, rows.map, res.status(400).json, res.status, console.error, res.status(500).json.
- DB: DB-4705c6126f7b; errors: ERR-5c8c5219f0c1, ERR-41c8063d3237.
- Branches: 1886: days !== undefined && days !== 'all'; 1887: typeof days !== 'string' || !/^\d+$/.test(days) || Number(days) < 1 || Number(days) > 36500; 1896: error instanceof InputError.
- Returns:
```ts
res.status(400).json({ error: error.message })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-dd29a891ca7a: <anonymous>

- [backend/src/index.ts:1893](../../backend/src/index.ts#L1893); runtime; ArrowFunction; parent: FN-b88cc86a0fed.
- Responsibility: Callback within GET /analytics/engineers; exact calls, returns, conditions and registration recorded
- Inputs: row; return type: inferred; return expressions below.
- Destination: src/controllers/analytics.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: Math.round.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 1894: row.totalAssigned.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-7cb6a6304a4b: GET /analytics/deletion-history

- [backend/src/index.ts:1903](../../backend/src/index.ts#L1903); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /analytics/deletion-history
- Inputs: _req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/analytics.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.deletionHistory.findMany, res.json, res.status(500).json, res.status, String.
- DB: DB-5f8c5506b0a5; errors: ERR-dd8daaa59a5c.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-5eb7de07b17f: GET /analytics/service-deletion-history

- [backend/src/index.ts:1916](../../backend/src/index.ts#L1916); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /analytics/service-deletion-history
- Inputs: _req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/analytics.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.serviceDeletionHistory.findMany, res.json, res.status(500).json, res.status, String.
- DB: DB-ca0b84cf9c44; errors: ERR-eadf571dae34.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-6b122ff6feab: POST /calls/bulk-delete

- [backend/src/index.ts:1929](../../backend/src/index.ts#L1929); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /calls/bulk-delete
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/calls.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: Array.isArray, res.status(400).json, res.status, prisma.user.findUnique, res.status(404).json, bcrypt.compare, res.status(401).json, prisma.call.findMany, prisma.$transaction, prisma.call.deleteMany, callsToDelete.map, prisma.deletionHistory.create, prisma.user.findMany, prisma.notification.createMany, otherHosts.map, emitToAll, sendDeletionNotificationEmail, res.json, console.error, res.status(500).json.
- DB: DB-6ae3e9721a32, DB-2df8387d2ccd, DB-1d9aba386f5a, DB-954d0dbfc19e, DB-1b59515c767c, DB-7026a5eaffe5, DB-e1fc178c5048; errors: ERR-8c484fc86585.
- Branches: 1933: !callIds || !Array.isArray(callIds) || callIds.length === 0; 1937: !secretPassword; 1948: !dbUser; 1953: !isValidSecret; 1969: callsToDelete.length === 0; 1997: otherHosts.length > 0.
- Returns:
```ts
res.status(400).json({ error: 'Call IDs are required' })
```
```ts
res.status(400).json({ error: 'Secret password is required' })
```
```ts
res.status(404).json({ error: 'User not found' })
```
```ts
res.status(401).json({ error: 'Invalid secret password' })
```
```ts
res.status(400).json({ error: 'Some selected calls require DC completion and cannot be deleted' })
```
- Side effects:
```ts
emitToAll('calls_bulk_deleted', {
                deletedBy: user!.username,
                deletedAt: new Date(),
                count: callsToDelete.length,
                deletedIds: callsToDelete.map(c => c.id)
            })
```

## FN-64110441d31e: <anonymous>

- [backend/src/index.ts:1976](../../backend/src/index.ts#L1976); runtime; ArrowFunction; parent: FN-6b122ff6feab.
- Responsibility: Callback within POST /calls/bulk-delete; exact calls, returns, conditions and registration recorded
- Inputs: c; return type: inferred; return expressions below.
- Destination: src/controllers/calls.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-ef983c80e282: <anonymous>

- [backend/src/index.ts:1999](../../backend/src/index.ts#L1999); runtime; ArrowFunction; parent: FN-6b122ff6feab.
- Responsibility: Callback within POST /calls/bulk-delete; exact calls, returns, conditions and registration recorded
- Inputs: host; return type: inferred; return expressions below.
- Destination: src/controllers/calls.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-a0d55e6e96b9: <anonymous>

- [backend/src/index.ts:2012](../../backend/src/index.ts#L2012); runtime; ArrowFunction; parent: FN-6b122ff6feab.
- Responsibility: Callback within POST /calls/bulk-delete; exact calls, returns, conditions and registration recorded
- Inputs: c; return type: inferred; return expressions below.
- Destination: src/controllers/calls.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-cb03a478d451: <anonymous>

- [backend/src/index.ts:2016](../../backend/src/index.ts#L2016); runtime; ArrowFunction; parent: FN-6b122ff6feab.
- Responsibility: Callback within POST /calls/bulk-delete; exact calls, returns, conditions and registration recorded
- Inputs: h; return type: inferred; return expressions below.
- Destination: src/controllers/calls.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-8d07678837be: GET /notifications

- [backend/src/index.ts:2037](../../backend/src/index.ts#L2037); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /notifications
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/notifications.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(401).json, res.status, prisma.notification.findMany, res.json, console.error, res.status(500).json.
- DB: DB-0e0cb744f604; errors: ERR-e059af8b3a47.
- Branches: 2038: !req.user?.username.
- Returns:
```ts
res.status(401).json({ error: 'User not authenticated' })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-abeb2d6f8670: GET /notifications/unread-count

- [backend/src/index.ts:2055](../../backend/src/index.ts#L2055); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /notifications/unread-count
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/notifications.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(401).json, res.status, prisma.notification.count, res.json, console.error, res.status(500).json.
- DB: DB-6fc99bb186f6; errors: ERR-6c20b813f853.
- Branches: 2056: !req.user?.username.
- Returns:
```ts
res.status(401).json({ error: 'User not authenticated' })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-906aca87d838: PUT /notifications/:id/read

- [backend/src/index.ts:2074](../../backend/src/index.ts#L2074); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: PUT /notifications/:id/read
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/notifications.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, res.status(401).json, res.status, isNaN, res.status(400).json, prisma.notification.update, res.json, console.error, res.status(500).json.
- DB: DB-0d46e2d0a6fd; errors: ERR-9e3b60b06dec.
- Branches: 2077: !req.user?.username; 2081: isNaN(notificationId).
- Returns:
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(400).json({ error: 'Invalid notification ID' })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-6e387b47c7ad: DELETE /notifications/:id

- [backend/src/index.ts:2100](../../backend/src/index.ts#L2100); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: DELETE /notifications/:id
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/notifications.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, res.status(401).json, res.status, isNaN, res.status(400).json, prisma.notification.delete, res.json, console.error, res.status(500).json.
- DB: DB-f13898a11a7e; errors: ERR-6f72a8c7b98c.
- Branches: 2103: !req.user?.username; 2107: isNaN(notificationId).
- Returns:
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(400).json({ error: 'Invalid notification ID' })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-66eb3e538404: POST /notifications/bulk-delete

- [backend/src/index.ts:2126](../../backend/src/index.ts#L2126); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /notifications/bulk-delete
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/notifications.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(401).json, res.status, Array.isArray, res.status(400).json, prisma.notification.deleteMany, res.json, console.error, res.status(500).json.
- DB: DB-7dfb968af745; errors: ERR-11239aaadc6b.
- Branches: 2129: !req.user?.username; 2133: !notificationIds || !Array.isArray(notificationIds) || notificationIds.length === 0; 2137: notificationIds.length > 100.
- Returns:
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(400).json({ error: 'Invalid or empty notification IDs array' })
```
```ts
res.status(400).json({ error: 'Cannot delete more than 100 notifications at once' })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-4d1613ff361d: GET /cities

- [backend/src/index.ts:2156](../../backend/src/index.ts#L2156); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /cities
- Inputs: _req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/cities.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.city.findMany, res.json, res.status(500).json, res.status, String.
- DB: DB-0a2e7a53a140; errors: ERR-c872c3c2afe2.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-b79817bea368: GET /cities/protected

- [backend/src/index.ts:2168](../../backend/src/index.ts#L2168); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /cities/protected
- Inputs: _req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/cities.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.city.findMany, res.json, res.status(500).json, res.status, String.
- DB: DB-037c3bf2e912; errors: ERR-6710e20a972d.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-4a12c716958d: POST /cities

- [backend/src/index.ts:2180](../../backend/src/index.ts#L2180); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /cities
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/cities.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: name.trim, res.status(400).json, res.status, prisma.city.findUnique, prisma.city.update, emitToAll, res.status(201).json, prisma.city.create, res.status(500).json, String.
- DB: DB-60c04cb96063, DB-69edf85ea070, DB-0e4f352890c4; errors: ERR-60e773695dae.
- Branches: 2183: !name || !name.trim(); 2193: existingCity; 2194: existingCity.isActive.
- Returns:
```ts
res.status(400).json({ error: 'City name is required' })
```
```ts
res.status(400).json({ error: 'City already exists' })
```
```ts
res.status(201).json(city)
```
- Side effects:
```ts
emitToAll('city_created', city)
```
```ts
emitToAll('city_created', city)
```

## FN-88afd7e4c4c0: PUT /cities/:id

- [backend/src/index.ts:2219](../../backend/src/index.ts#L2219); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: PUT /cities/:id
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/cities.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, name.trim, res.status(400).json, res.status, prisma.city.update, emitToAll, res.json, res.status(500).json, String.
- DB: DB-f788fae20b26; errors: ERR-d2d21d5719eb.
- Branches: 2223: !name || !name.trim(); 2236: err.code === 'P2002'.
- Returns:
```ts
res.status(400).json({ error: 'City name is required' })
```
```ts
res.status(400).json({ error: 'City already exists' })
```
- Side effects:
```ts
emitToAll('city_updated', city)
```

## FN-1c003103ae87: DELETE /cities/:id

- [backend/src/index.ts:2243](../../backend/src/index.ts#L2243); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: DELETE /cities/:id
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/cities.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, prisma.city.update, prisma.area.updateMany, emitToAll, res.json, res.status(500).json, res.status, String.
- DB: DB-f87f846129bc, DB-38fbb51c6439; errors: ERR-60324d770c6a.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
```ts
emitToAll('city_deleted', { id: cityId })
```

## FN-fce6fbc081dc: GET /areas

- [backend/src/index.ts:2266](../../backend/src/index.ts#L2266); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /areas
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/areas.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, prisma.area.findMany, res.json, res.status(500).json, res.status, String.
- DB: DB-05b41b34cf56; errors: ERR-414308361ec9.
- Branches: 2271: cityId.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-712684e387e6: GET /areas/protected

- [backend/src/index.ts:2286](../../backend/src/index.ts#L2286); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /areas/protected
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/areas.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, prisma.area.findMany, res.json, res.status(500).json, res.status, String.
- DB: DB-cce27fa0616c; errors: ERR-7d8c7855367a.
- Branches: 2291: cityId.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-46c9c4587147: POST /areas

- [backend/src/index.ts:2306](../../backend/src/index.ts#L2306); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /areas
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/areas.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: name.trim, res.status(400).json, res.status, prisma.city.findUnique, prisma.area.findUnique, prisma.area.update, emitToAll, res.status(201).json, prisma.area.create, res.status(500).json, String.
- DB: DB-09e89a7d2a69, DB-29a8d2218af8, DB-a4b9014a3dcf, DB-725e66edb7d8; errors: ERR-27686009378f.
- Branches: 2309: !name || !name.trim() || !cityId; 2316: !city || !city.isActive; 2330: existingArea; 2331: existingArea.isActive.
- Returns:
```ts
res.status(400).json({ error: 'Area name and city are required' })
```
```ts
res.status(400).json({ error: 'Invalid city selected' })
```
```ts
res.status(400).json({ error: 'Area already exists in this city' })
```
```ts
res.status(201).json(area)
```
- Side effects:
```ts
emitToAll('area_created', area)
```
```ts
emitToAll('area_created', area)
```

## FN-24a5ac720b80: PUT /areas/:id

- [backend/src/index.ts:2361](../../backend/src/index.ts#L2361); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: PUT /areas/:id
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/areas.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, name.trim, res.status(400).json, res.status, prisma.area.update, emitToAll, res.json, res.status(500).json, String.
- DB: DB-363ce2ceacb4; errors: ERR-4767fb0adda5.
- Branches: 2365: !name || !name.trim() || !cityId; 2382: err.code === 'P2002'.
- Returns:
```ts
res.status(400).json({ error: 'Area name and city are required' })
```
```ts
res.status(400).json({ error: 'Area already exists in this city' })
```
- Side effects:
```ts
emitToAll('area_updated', area)
```

## FN-5685b6566614: DELETE /areas/:id

- [backend/src/index.ts:2389](../../backend/src/index.ts#L2389); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: DELETE /areas/:id
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/areas.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, prisma.area.update, emitToAll, res.json, res.status(500).json, res.status, String.
- DB: DB-6fb9670af179; errors: ERR-1087a9c684a9.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
```ts
emitToAll('area_deleted', { id: areaId })
```

## FN-5c85d7347319: GET /categories

- [backend/src/index.ts:2406](../../backend/src/index.ts#L2406); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /categories
- Inputs: _req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/categories.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.category.findMany, res.json, res.status(500).json, res.status, String.
- DB: DB-20293251e04a; errors: ERR-e4eedea3df33.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-778a0277d061: GET /categories/protected

- [backend/src/index.ts:2418](../../backend/src/index.ts#L2418); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /categories/protected
- Inputs: _req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/categories.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.category.findMany, res.json, res.status(500).json, res.status, String.
- DB: DB-14c0e176589b; errors: ERR-761e260d11cf.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-bab7f28f4ae1: POST /categories

- [backend/src/index.ts:2430](../../backend/src/index.ts#L2430); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /categories
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/categories.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: name.trim, res.status(400).json, res.status, prisma.category.findUnique, prisma.category.update, emitToAll, res.status(201).json, prisma.category.create, res.status(500).json, String.
- DB: DB-787d1af34925, DB-691ef2029e6f, DB-abe78db0f8b2; errors: ERR-c4e08882c946.
- Branches: 2433: !name || !name.trim(); 2443: existingCategory; 2444: existingCategory.isActive.
- Returns:
```ts
res.status(400).json({ error: 'Category name is required' })
```
```ts
res.status(400).json({ error: 'Category already exists' })
```
```ts
res.status(201).json(category)
```
- Side effects:
```ts
emitToAll('category_created', category)
```
```ts
emitToAll('category_created', category)
```

## FN-33191b0148fa: PUT /categories/:id

- [backend/src/index.ts:2469](../../backend/src/index.ts#L2469); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: PUT /categories/:id
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/categories.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, name.trim, res.status(400).json, res.status, prisma.category.update, emitToAll, res.json, res.status(500).json, String.
- DB: DB-28f76ecbf63d; errors: ERR-0b4e5ea22817.
- Branches: 2473: !name || !name.trim(); 2486: err.code === 'P2002'.
- Returns:
```ts
res.status(400).json({ error: 'Category name is required' })
```
```ts
res.status(400).json({ error: 'Category already exists' })
```
- Side effects:
```ts
emitToAll('category_updated', category)
```

## FN-88aa55b7a77b: DELETE /categories/:id

- [backend/src/index.ts:2493](../../backend/src/index.ts#L2493); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: DELETE /categories/:id
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/categories.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, res.status(403).json, res.status, prisma.category.update, emitToAll, res.json, res.status(500).json, String.
- DB: DB-8c884dac38be; errors: ERR-3b7035b07687.
- Branches: 2497: !req.headers['x-requested-with'].
- Returns:
```ts
res.status(403).json({ error: 'CSRF protection: X-Requested-With header required' })
```
- Side effects:
```ts
emitToAll('category_deleted', { id: categoryId })
```

## FN-6fedbfcea8a9: GET /service-categories

- [backend/src/index.ts:2515](../../backend/src/index.ts#L2515); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /service-categories
- Inputs: _req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/service-categories.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.serviceCategory.findMany, res.json, res.status(500).json, res.status, String.
- DB: DB-0a58fbf15b7b; errors: ERR-a227256cba1c.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-6f4e1f4d0fbf: GET /service-categories/protected

- [backend/src/index.ts:2527](../../backend/src/index.ts#L2527); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /service-categories/protected
- Inputs: _req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/service-categories.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.serviceCategory.findMany, res.json, res.status(500).json, res.status, String.
- DB: DB-0d5a22a2ec2a; errors: ERR-6429adc09687.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-22d5190c61fe: POST /service-categories

- [backend/src/index.ts:2539](../../backend/src/index.ts#L2539); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /service-categories
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/service-categories.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: name.trim, res.status(400).json, res.status, prisma.serviceCategory.create, emitToAll, res.status(201).json, res.status(500).json, String.
- DB: DB-33963f505dde; errors: ERR-0f2feaad5683.
- Branches: 2542: !name || !name.trim(); 2554: err.code === 'P2002'.
- Returns:
```ts
res.status(400).json({ error: 'Service category name is required' })
```
```ts
res.status(400).json({ error: 'Service category already exists' })
```
- Side effects:
```ts
emitToAll('service_category_created', category)
```

## FN-86aeb98e705e: PUT /service-categories/:id

- [backend/src/index.ts:2561](../../backend/src/index.ts#L2561); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: PUT /service-categories/:id
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/service-categories.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, name.trim, res.status(400).json, res.status, prisma.serviceCategory.update, emitToAll, res.json, res.status(500).json, String.
- DB: DB-887988546cfb; errors: ERR-1d12d57e18ac.
- Branches: 2565: !name || !name.trim(); 2578: err.code === 'P2002'.
- Returns:
```ts
res.status(400).json({ error: 'Service category name is required' })
```
```ts
res.status(400).json({ error: 'Service category already exists' })
```
- Side effects:
```ts
emitToAll('service_category_updated', category)
```

## FN-952168a720a7: DELETE /service-categories/:id

- [backend/src/index.ts:2585](../../backend/src/index.ts#L2585); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: DELETE /service-categories/:id
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/service-categories.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, prisma.serviceCategory.update, emitToAll, res.json, res.status(500).json, res.status, String.
- DB: DB-f84bd184a79e; errors: ERR-7dae78ed8fe0.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
```ts
emitToAll('service_category_deleted', { id: categoryId })
```

## FN-05c661e392b9: GET /carry-in-services

- [backend/src/index.ts:2602](../../backend/src/index.ts#L2602); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /carry-in-services
- Inputs: _req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/carry-in-services.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.carryInService.findMany, res.json, res.status(500).json, res.status, String.
- DB: DB-1d6cddb85ed1; errors: ERR-7c09cb47df7b.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-a326454d0abc: POST /carry-in-services

- [backend/src/index.ts:2613](../../backend/src/index.ts#L2613); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /carry-in-services
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/carry-in-services.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, createServiceWithCustomer, emitToAll, res.status(201).json, res.status(500).json, String.
- DB: none directly; inspect dependencies; errors: ERR-a6ba90d4a269.
- Branches: 2623: !customerName || !phone || !address || !category.
- Returns:
```ts
res.status(400).json({ error: 'Customer name, phone, address, and category are required' })
```
- Side effects:
```ts
emitToAll('service_created', service)
```

## FN-9259df7c1d03: PUT /carry-in-services/:id

- [backend/src/index.ts:2645](../../backend/src/index.ts#L2645); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: PUT /carry-in-services/:id
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/carry-in-services.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, isNaN, res.status(400).json, res.status, prisma.carryInService.findUnique, res.status(404).json, prisma.carryInService.update, emitToAll, res.json, res.status(500).json.
- DB: DB-fba3ee0edd6c, DB-002a216cf80d; errors: ERR-bf4bc8f6b9ca.
- Branches: 2647: isNaN(serviceId); 2653: !existingService; 2656: existingService.status !== 'PENDING'; 2669: !customerName || !phone || !address || !category.
- Returns:
```ts
res.status(400).json({ error: 'Invalid service ID' })
```
```ts
res.status(404).json({ error: 'Service not found' })
```
```ts
res.status(400).json({ error: 'Cannot edit completed services' })
```
```ts
res.status(400).json({ error: 'Customer name, phone, address, and category are required' })
```
- Side effects:
```ts
emitToAll('service_updated', service)
```

## FN-a5b4507832c4: POST /carry-in-services/:id/complete

- [backend/src/index.ts:2692](../../backend/src/index.ts#L2692); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /carry-in-services/:id/complete
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/carry-in-services.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, res.status(401).json, res.status, prisma.carryInService.findUnique, res.status(404).json, res.status(400).json, prisma.carryInService.update, emitToAll, res.json, res.status(500).json, String.
- DB: DB-96fed6537409, DB-d443f399574d; errors: ERR-09a72afc4fe9.
- Branches: 2696: !req.user?.username; 2703: !existingService; 2707: existingService.status !== 'PENDING'.
- Returns:
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(404).json({ error: 'Service not found' })
```
```ts
res.status(400).json({ error: 'Service must be in PENDING status to complete' })
```
- Side effects:
```ts
emitToAll('service_updated', service)
```

## FN-fdde18240b45: POST /carry-in-services/:id/deliver

- [backend/src/index.ts:2728](../../backend/src/index.ts#L2728); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /carry-in-services/:id/deliver
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/carry-in-services.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, res.status(401).json, res.status, prisma.carryInService.findUnique, res.status(404).json, res.status(400).json, prisma.carryInService.update, emitToAll, res.json, res.status(500).json, String.
- DB: DB-4341381fabc5, DB-6a0ef1cf4f24; errors: ERR-04d680d8c44f.
- Branches: 2732: !req.user?.username; 2739: !existingService; 2743: existingService.status !== 'COMPLETED_NOT_COLLECTED'.
- Returns:
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(404).json({ error: 'Service not found' })
```
```ts
res.status(400).json({ error: 'Service must be completed before delivery' })
```
- Side effects:
```ts
emitToAll('service_updated', service)
```

## FN-bc1f4ff52afb: POST /carry-in-services/:id/check

- [backend/src/index.ts:2764](../../backend/src/index.ts#L2764); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /carry-in-services/:id/check
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/carry-in-services.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, res.status(401).json, res.status, ['HOST', 'ADMIN', 'ENGINEER'].includes, res.status(403).json, checkRemark.trim, res.status(400).json, prisma.carryInService.findUnique, res.status(404).json, new Date().toLocaleString, prisma.carryInService.update, emitToAll, res.json, res.status(500).json, String.
- DB: DB-a1d2477a6d3b, DB-6b6405d76ec0; errors: ERR-7fa38ece9271.
- Branches: 2768: !req.user?.username; 2772: !['HOST', 'ADMIN', 'ENGINEER'].includes(req.user.role); 2776: !checkRemark || !checkRemark.trim(); 2782: !existingService; 2786: existingService.status !== 'PENDING'; 2798: existingService.checkRemark.
- Returns:
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(403).json({ error: 'Insufficient permissions' })
```
```ts
res.status(400).json({ error: 'Check remark is required' })
```
```ts
res.status(404).json({ error: 'Service not found' })
```
```ts
res.status(400).json({ error: 'Can only check services in PENDING status' })
```
- Side effects:
```ts
emitToAll('service_updated', service)
```

## FN-340126c96dda: POST /carry-in-services/:id/warranty

- [backend/src/index.ts:2818](../../backend/src/index.ts#L2818); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /carry-in-services/:id/warranty
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/carry-in-services.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, res.status(401).json, res.status, warrantyRemark.trim, res.status(400).json, prisma.carryInService.findUnique, res.status(404).json, prisma.carryInService.update, emitToAll, res.json, res.status(500).json, String.
- DB: DB-a6405cda0e70, DB-36b4f660be49; errors: ERR-a8669c1799aa.
- Branches: 2821: !req.user?.username; 2822: !warrantyRemark || !warrantyRemark.trim(); 2825: !existingService; 2826: existingService.status !== 'PENDING'.
- Returns:
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(400).json({ error: 'Warranty remark is required' })
```
```ts
res.status(404).json({ error: 'Service not found' })
```
```ts
res.status(400).json({ error: 'Can only mark PENDING services as warranty' })
```
- Side effects:
```ts
emitToAll('service_updated', service)
```

## FN-4d9dff138a52: POST /carry-in-services/:id/repairing

- [backend/src/index.ts:2836](../../backend/src/index.ts#L2836); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /carry-in-services/:id/repairing
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/carry-in-services.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, res.status(401).json, res.status, repairingRemark.trim, res.status(400).json, prisma.carryInService.findUnique, res.status(404).json, prisma.carryInService.update, emitToAll, res.json, res.status(500).json, String.
- DB: DB-007f7d1b8513, DB-e1e13b39b4d1; errors: ERR-7a4eb4899f9b.
- Branches: 2839: !req.user?.username; 2840: !repairingRemark || !repairingRemark.trim(); 2843: !existingService; 2844: existingService.status !== 'PENDING'.
- Returns:
```ts
res.status(401).json({ error: 'User not authenticated' })
```
```ts
res.status(400).json({ error: 'Repairing remark is required' })
```
```ts
res.status(404).json({ error: 'Service not found' })
```
```ts
res.status(400).json({ error: 'Can only mark PENDING services as repairing' })
```
- Side effects:
```ts
emitToAll('service_updated', service)
```

## FN-6d344b9d1761: POST /carry-in-services/bulk-delete

- [backend/src/index.ts:2855](../../backend/src/index.ts#L2855); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /carry-in-services/bulk-delete
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/carry-in-services.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: Array.isArray, res.status(400).json, res.status, res.status(403).json, prisma.user.findUnique, res.status(404).json, bcrypt.compare, res.status(401).json, prisma.carryInService.findMany, prisma.$transaction, prisma.carryInService.deleteMany, servicesToDelete.map, prisma.serviceDeletionHistory.create, prisma.user.findMany, prisma.notification.createMany, otherHosts.map, emitToAll, sendServiceDeletionNotificationEmail, res.json, console.error, res.status(500).json.
- DB: DB-c60e4737a694, DB-2225c1265218, DB-797f9a118a09, DB-664c3397109d, DB-e758d658e831, DB-cb70a5b6eaae, DB-e62608220a33; errors: ERR-481f332805a8.
- Branches: 2859: !serviceIds || !Array.isArray(serviceIds) || serviceIds.length === 0; 2863: !secretPassword; 2868: user?.role !== 'HOST'; 2879: !dbUser; 2884: !isValidSecret; 2896: servicesToDelete.length === 0; 2924: otherHosts.length > 0.
- Returns:
```ts
res.status(400).json({ error: 'Service IDs are required' })
```
```ts
res.status(400).json({ error: 'Secret password is required' })
```
```ts
res.status(403).json({ error: 'Only HOST users can delete services' })
```
```ts
res.status(404).json({ error: 'User not found' })
```
```ts
res.status(401).json({ error: 'Invalid secret password' })
```
```ts
res.status(400).json({ error: 'No delivered services found to delete' })
```
- Side effects:
```ts
emitToAll('services_bulk_deleted', {
                deletedBy: user!.username,
                deletedAt: new Date(),
                count: servicesToDelete.length,
                serviceIds: servicesToDelete.map(s => s.id)
            })
```

## FN-d48332c0488f: <anonymous>

- [backend/src/index.ts:2903](../../backend/src/index.ts#L2903); runtime; ArrowFunction; parent: FN-6d344b9d1761.
- Responsibility: Callback within POST /carry-in-services/bulk-delete; exact calls, returns, conditions and registration recorded
- Inputs: s; return type: inferred; return expressions below.
- Destination: src/controllers/carry-in-services.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-f57bef3b4959: <anonymous>

- [backend/src/index.ts:2926](../../backend/src/index.ts#L2926); runtime; ArrowFunction; parent: FN-6d344b9d1761.
- Responsibility: Callback within POST /carry-in-services/bulk-delete; exact calls, returns, conditions and registration recorded
- Inputs: host; return type: inferred; return expressions below.
- Destination: src/controllers/carry-in-services.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-400f1d0e6cb9: <anonymous>

- [backend/src/index.ts:2939](../../backend/src/index.ts#L2939); runtime; ArrowFunction; parent: FN-6d344b9d1761.
- Responsibility: Callback within POST /carry-in-services/bulk-delete; exact calls, returns, conditions and registration recorded
- Inputs: s; return type: inferred; return expressions below.
- Destination: src/controllers/carry-in-services.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-7b5dda273ae8: <anonymous>

- [backend/src/index.ts:2943](../../backend/src/index.ts#L2943); runtime; ArrowFunction; parent: FN-6d344b9d1761.
- Responsibility: Callback within POST /carry-in-services/bulk-delete; exact calls, returns, conditions and registration recorded
- Inputs: h; return type: inferred; return expressions below.
- Destination: src/controllers/carry-in-services.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-77a949035f73: validatePublicAccess

- [backend/src/index.ts:2964](../../backend/src/index.ts#L2964); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Read query/cookie token and require an unused unexpired database token record before calling next.
- Inputs: req: Request; res: Response; next: NextFunction; return type: inferred; return expressions below.
- Destination: src/middleware/publicAccess.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(401).json, res.status, prisma.publicAccessToken.findFirst({
        where: {
            token,
            expiresAt: { gt: new Date() },
            used: false
        }
    }).then(tokenRecord => {
        if (!tokenRecord) {
            return res.status(401).json({ error: 'Invalid or expired access token' });
        }
        next();
    }).catch, prisma.publicAccessToken.findFirst({
        where: {
            token,
            expiresAt: { gt: new Date() },
            used: false
        }
    }).then, prisma.publicAccessToken.findFirst.
- DB: DB-934dd9bdf310; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 2967: !token.
- Returns:
```ts
res.status(401).json({ error: 'Access token required' })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-53f32ca7474f: <anonymous>

- [backend/src/index.ts:2978](../../backend/src/index.ts#L2978); runtime; ArrowFunction; parent: FN-77a949035f73.
- Responsibility: Callback within validatePublicAccess; exact calls, returns, conditions and registration recorded
- Inputs: tokenRecord; return type: inferred; return expressions below.
- Destination: src/middleware/publicAccess.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(401).json, res.status, next.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 2979: !tokenRecord.
- Returns:
```ts
res.status(401).json({ error: 'Invalid or expired access token' })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-b12f8e04c004: <anonymous>

- [backend/src/index.ts:2983](../../backend/src/index.ts#L2983); runtime; ArrowFunction; parent: FN-77a949035f73.
- Responsibility: Callback within validatePublicAccess; exact calls, returns, conditions and registration recorded
- Inputs: err; return type: inferred; return expressions below.
- Destination: src/middleware/publicAccess.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: console.error, res.status(500).json, res.status.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-31787a868e33: GET /api/public/cities

- [backend/src/index.ts:2990](../../backend/src/index.ts#L2990); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /api/public/cities
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/api.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.city.findMany, res.json, res.status(500).json, res.status.
- DB: DB-1d498ea65a47; errors: ERR-4e7342da25c2.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-ee834ae20b80: GET /api/public/areas

- [backend/src/index.ts:3004](../../backend/src/index.ts#L3004); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /api/public/areas
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/api.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, prisma.area.findMany, areas.map, res.json, res.status(500).json, res.status.
- DB: DB-c1307566e6dd; errors: ERR-b48b5050b9a2.
- Branches: 3009: cityId.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-4aefefd5e6ae: <anonymous>

- [backend/src/index.ts:3019](../../backend/src/index.ts#L3019); runtime; ArrowFunction; parent: FN-ee834ae20b80.
- Responsibility: Callback within GET /api/public/areas; exact calls, returns, conditions and registration recorded
- Inputs: area; return type: inferred; return expressions below.
- Destination: src/controllers/api.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-1911409159b4: POST /api/public/create-access-token

- [backend/src/index.ts:3027](../../backend/src/index.ts#L3027); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /api/public/create-access-token
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/api.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: crypto.randomBytes(32).toString, crypto.randomBytes, Date.now, prisma.publicAccessToken.create, res.cookie, res.json, res.status(500).json, res.status.
- DB: DB-20ae1f09005a; errors: ERR-9317851910ff.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
```ts
res.cookie('publicAccessToken', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 60 * 60 * 1000 // 1 hour
        })
```

## FN-180edd8aa20f: <anonymous>

- [backend/src/index.ts:3054](../../backend/src/index.ts#L3054); runtime; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/src/index.ts:3054; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: src/server.ts + src/app.ts + module routes/controllers/services (see API/function records). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.publicAccessToken.deleteMany, console.log, console.error.
- DB: DB-570b234919d3; errors: ERR-b7afe037153e.
- Branches: 3064: result.count > 0.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-4e43586e2e30: POST /share/create-link

- [backend/src/index.ts:3071](../../backend/src/index.ts#L3071); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /share/create-link
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/share.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: jwt.sign, crypto.randomUUID, Date.now, Math.floor, res.json, new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString, console.error, res.status(500).json, res.status.
- DB: none directly; inspect dependencies; errors: ERR-57770349bdb1.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-7d8655a3a631: POST /share/create-service-link

- [backend/src/index.ts:3099](../../backend/src/index.ts#L3099); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /share/create-service-link
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/share.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: jwt.sign, crypto.randomUUID, Date.now, Math.floor, res.json, new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString, console.error, res.status(500).json, res.status.
- DB: none directly; inspect dependencies; errors: ERR-a18147676c9e.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-a48316e50259: POST /share/create-sales-link

- [backend/src/index.ts:3126](../../backend/src/index.ts#L3126); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /share/create-sales-link
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/share.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: jwt.sign, crypto.randomUUID, Date.now, Math.floor, res.json, new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString, console.error, res.status(500).json, res.status.
- DB: none directly; inspect dependencies; errors: ERR-6d5d1f82658f.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-4c3800349018: GET /share/:linkId

- [backend/src/index.ts:3154](../../backend/src/index.ts#L3154); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /share/:linkId
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/share.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, usedShareTokens.has, res.status(404).json, jwt.verify, res.json, new Date(decoded.createdAt).toISOString, new Date(decoded.exp * 1000).toISOString, console.error, res.status(500).json.
- DB: none directly; inspect dependencies; errors: ERR-a9210511d363.
- Branches: 3157: !linkId; 3163: usedShareTokens.has(linkId); 3170: decoded.type !== 'share-link'; 3181: err.name === 'TokenExpiredError'; 3184: err.name === 'JsonWebTokenError'.
- Returns:
```ts
res.status(400).json({ error: 'Link ID is required' })
```
```ts
res.status(404).json({ error: 'Share link has already been used' })
```
```ts
res.status(404).json({ error: 'Invalid share link' })
```
```ts
res.status(404).json({ error: 'Share link has expired' })
```
```ts
res.status(404).json({ error: 'Invalid share link' })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-6b9bba5da781: GET /share/sales/:linkId

- [backend/src/index.ts:3192](../../backend/src/index.ts#L3192); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /share/sales/:linkId
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/share.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, usedShareTokens.has, res.status(404).json, jwt.verify, crypto.randomBytes(32).toString, crypto.randomBytes, Date.now, prisma.publicAccessToken.create, res.cookie, res.json, new Date(decoded.createdAt).toISOString, new Date(decoded.exp * 1000).toISOString, expiresAt.toISOString, console.error, res.status(500).json.
- DB: DB-542d872e625f; errors: ERR-84a656f21ed5.
- Branches: 3195: !linkId; 3201: usedShareTokens.has(linkId); 3208: decoded.type !== 'sales-share-link'; 3240: err.name === 'TokenExpiredError'; 3243: err.name === 'JsonWebTokenError'.
- Returns:
```ts
res.status(400).json({ error: 'Link ID is required' })
```
```ts
res.status(404).json({ error: 'Share link has already been used' })
```
```ts
res.status(404).json({ error: 'Invalid sales share link' })
```
```ts
res.status(404).json({ error: 'Share link has expired' })
```
```ts
res.status(404).json({ error: 'Invalid share link' })
```
- Side effects:
```ts
res.cookie('publicAccessToken', publicToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 60 * 60 * 1000 // 1 hour
        })
```

## FN-aea43d960d85: POST /share/sales/:linkId/submit

- [backend/src/index.ts:3251](../../backend/src/index.ts#L3251); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /share/sales/:linkId/submit
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/share.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, gstRegex.test, usedShareTokens.has, res.status(404).json, jwt.verify, prisma.publicAccessToken.updateMany, res.clearCookie, prisma.user.findFirst, res.status(500).json, prisma.salesEntry.create, gstNo.toUpperCase, usedShareTokens.add, emitToAll, res.status(201).json, console.error.
- DB: DB-57730c9f69aa, DB-778c66ce4514, DB-d63075193f18, DB-840e88f23cb1, DB-e2ea0422c46c; errors: ERR-9211ad273898.
- Branches: 3255: !linkId; 3259: !firmName || !gstNo || !contactPerson1Name || !contactPerson1Number || !address || !area || !city || !pincode; 3264: !gstRegex.test(gstNo); 3270: usedShareTokens.has(linkId); 3277: decoded.type !== 'sales-share-link'; 3283: publicToken; 3297: !hostUser; 3302: !anyUser; 3369: err.name === 'TokenExpiredError'; 3372: err.name === 'JsonWebTokenError'; 3375: err.code === 'P2002'.
- Returns:
```ts
res.status(400).json({ error: 'Link ID is required' })
```
```ts
res.status(400).json({ error: 'Required fields missing (area is required)' })
```
```ts
res.status(400).json({ error: 'Invalid GST number format' })
```
```ts
res.status(404).json({ error: 'Share link has already been used' })
```
```ts
res.status(404).json({ error: 'Invalid sales share link' })
```
```ts
res.status(500).json({ error: 'No users found in system' })
```
```ts
res.status(201).json({ 
                success: true, 
                entry,
                message: 'Sales entry submitted successfully' 
            })
```
```ts
res.status(404).json({ error: 'Share link has expired' })
```
```ts
res.status(404).json({ error: 'Invalid share link' })
```
```ts
res.status(400).json({ error: 'GST number is already present' })
```
- Side effects:
```ts
usedShareTokens.add(linkId)
```
```ts
emitToAll('sales_entry_created', entry)
```
```ts
usedShareTokens.add(linkId)
```
```ts
emitToAll('sales_entry_created', entry)
```

## FN-a20956d61a71: GET /share-service/:linkId

- [backend/src/index.ts:3383](../../backend/src/index.ts#L3383); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /share-service/:linkId
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/share-service.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, usedShareTokens.has, res.status(404).json, jwt.verify, res.json, new Date(decoded.createdAt).toISOString, new Date(decoded.exp * 1000).toISOString, res.status(500).json.
- DB: none directly; inspect dependencies; errors: ERR-612dc12b7a64.
- Branches: 3386: !linkId; 3391: usedShareTokens.has(linkId); 3397: decoded.type !== 'service-share-link'; 3408: err.name === 'TokenExpiredError'; 3411: err.name === 'JsonWebTokenError'.
- Returns:
```ts
res.status(400).json({ error: 'Link ID is required' })
```
```ts
res.status(404).json({ error: 'Share link has already been used' })
```
```ts
res.status(404).json({ error: 'Invalid service share link' })
```
```ts
res.status(404).json({ error: 'Share link has expired' })
```
```ts
res.status(404).json({ error: 'Invalid share link' })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-fd5b89b4c0a1: POST /share/:linkId/submit

- [backend/src/index.ts:3418](../../backend/src/index.ts#L3418); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /share/:linkId/submit
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/share.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, usedShareTokens.has, res.status(404).json, jwt.verify, createCallWithCustomer, usedShareTokens.add, emitToAll, res.status(201).json, console.error, res.status(500).json.
- DB: none directly; inspect dependencies; errors: ERR-2a80346597ce.
- Branches: 3429: !linkId; 3433: !customerName || !phone || !address || !problem || !category; 3439: usedShareTokens.has(linkId); 3446: decoded.type !== 'share-link'; 3471: err.name === 'TokenExpiredError'; 3474: err.name === 'JsonWebTokenError'.
- Returns:
```ts
res.status(400).json({ error: 'Link ID is required' })
```
```ts
res.status(400).json({ error: 'Customer name, phone, address, problem, and category are required' })
```
```ts
res.status(404).json({ error: 'Share link has already been used' })
```
```ts
res.status(404).json({ error: 'Invalid share link' })
```
```ts
res.status(404).json({ error: 'Share link has expired' })
```
```ts
res.status(404).json({ error: 'Invalid share link' })
```
- Side effects:
```ts
usedShareTokens.add(linkId)
```
```ts
emitToAll('call_created', call)
```

## FN-a4c02f59a82d: POST /share/:linkId/submit-service

- [backend/src/index.ts:3482](../../backend/src/index.ts#L3482); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /share/:linkId/submit-service
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/share.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, usedShareTokens.has, res.status(404).json, jwt.verify, createServiceWithCustomer, usedShareTokens.add, emitToAll, res.status(201).json, console.error, res.status(500).json.
- DB: none directly; inspect dependencies; errors: ERR-a798df4b752f.
- Branches: 3493: !linkId; 3497: !customerName || !phone || !address || !category; 3503: usedShareTokens.has(linkId); 3510: decoded.type !== 'share-link'; 3534: err.name === 'TokenExpiredError'; 3537: err.name === 'JsonWebTokenError'.
- Returns:
```ts
res.status(400).json({ error: 'Link ID is required' })
```
```ts
res.status(400).json({ error: 'Customer name, phone, address, and category are required' })
```
```ts
res.status(404).json({ error: 'Share link has already been used' })
```
```ts
res.status(404).json({ error: 'Invalid share link' })
```
```ts
res.status(404).json({ error: 'Share link has expired' })
```
```ts
res.status(404).json({ error: 'Invalid share link' })
```
- Side effects:
```ts
usedShareTokens.add(linkId)
```
```ts
emitToAll('service_created', service)
```

## FN-858cc90f24eb: POST /share-service/:linkId/submit

- [backend/src/index.ts:3544](../../backend/src/index.ts#L3544); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /share-service/:linkId/submit
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/share-service.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, usedShareTokens.has, res.status(404).json, jwt.verify, createServiceWithCustomer, usedShareTokens.add, emitToAll, res.status(201).json, console.error, res.status(500).json.
- DB: none directly; inspect dependencies; errors: ERR-2497cf5404f7.
- Branches: 3555: !linkId; 3559: !customerName || !phone || !address || !category; 3564: usedShareTokens.has(linkId); 3570: decoded.type !== 'service-share-link'; 3593: err.name === 'TokenExpiredError'; 3596: err.name === 'JsonWebTokenError'.
- Returns:
```ts
res.status(400).json({ error: 'Link ID is required' })
```
```ts
res.status(400).json({ error: 'Customer name, phone, address, and category are required' })
```
```ts
res.status(404).json({ error: 'Share link has already been used' })
```
```ts
res.status(404).json({ error: 'Invalid service share link' })
```
```ts
res.status(404).json({ error: 'Share link has expired' })
```
```ts
res.status(404).json({ error: 'Invalid share link' })
```
- Side effects:
```ts
usedShareTokens.add(linkId)
```
```ts
emitToAll('service_created', service)
```

## FN-56d4143791f7: GET /sales-logs

- [backend/src/index.ts:3605](../../backend/src/index.ts#L3605); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /sales-logs
- Inputs: _req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/sales-logs.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.salesLog.findMany, res.json, res.status(500).json, res.status, String.
- DB: DB-7031742d345e; errors: ERR-0658debab75d.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-fb672bbf50d9: GET /sales-logs/full

- [backend/src/index.ts:3623](../../backend/src/index.ts#L3623); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /sales-logs/full
- Inputs: _req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/sales-logs.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.salesLog.findMany, res.json, res.status(500).json, res.status, String.
- DB: DB-e16934745b6c; errors: ERR-b7fdca42d97c.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-3480ebbffad2: GET /sales-entries

- [backend/src/index.ts:3640](../../backend/src/index.ts#L3640); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /sales-entries
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/sales-entries.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseDateRange, prisma.$queryRaw, salesEntriesQuery, res.json, res.status(400).json, res.status, console.error, res.status(500).json.
- DB: DB-67c8f789e52a; errors: ERR-da7d49f11364.
- Branches: 3646: error instanceof InputError.
- Returns:
```ts
res.status(400).json({ error: error.message })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-79fc9b961211: GET /sales-entries/search

- [backend/src/index.ts:3652](../../backend/src/index.ts#L3652); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /sales-entries/search
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/sales-entries.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: allowedRoles.includes, res.status(403).json, res.status, q.trim, res.status(400).json, prisma.salesEntry.findMany, res.json, res.status(500).json, String.
- DB: DB-758dfeb42fa1; errors: ERR-c4618a0dc846.
- Branches: 3655: !req.user || !allowedRoles.includes(req.user.role); 3658: !q || !q.trim().
- Returns:
```ts
res.status(403).json({ error: 'Insufficient permissions' })
```
```ts
res.status(400).json({ error: 'Search query is required' })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-8da73a3d4631: GET /sales-entries/:id

- [backend/src/index.ts:3694](../../backend/src/index.ts#L3694); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /sales-entries/:id
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/sales-entries.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, prisma.salesEntry.findUnique, res.status(404).json, res.status, res.json, res.status(500).json, String.
- DB: DB-c996e540d904; errors: ERR-e6f2d516687e.
- Branches: 3705: !entry.
- Returns:
```ts
res.status(404).json({ error: 'Entry not found' })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-e4bf60989db7: POST /sales-entries

- [backend/src/index.ts:3712](../../backend/src/index.ts#L3712); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /sales-entries
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/sales-entries.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, gstRegex.test, prisma.salesEntry.create, gstNo.toUpperCase, capitalize, emitToAll, res.status(201).json, res.status(500).json, String.
- DB: DB-a7dca67ec1a2; errors: ERR-268516f7d9ca.
- Branches: 3715: !firmName || !gstNo || !contactPerson1Name || !contactPerson1Number || !address || !city || !pincode; 3720: !gstRegex.test(gstNo); 3737: area; 3749: err.code === 'P2002'.
- Returns:
```ts
res.status(400).json({ error: 'Required fields missing' })
```
```ts
res.status(400).json({ error: 'Invalid GST number format' })
```
```ts
res.status(400).json({ error: 'GST number is already present' })
```
- Side effects:
```ts
emitToAll('sales_entry_created', entry)
```

## FN-1a3f875c56dd: POST /sales-entries/:id/visit

- [backend/src/index.ts:3756](../../backend/src/index.ts#L3756); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /sales-entries/:id/visit
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/sales-entries.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, prisma.salesEntry.findUnique, res.status(404).json, res.status, prisma.salesLog.create, emitToAll, res.status(201).json, console.error, res.status(500).json, String.
- DB: DB-cba504b8a880, DB-115b693eede7; errors: ERR-830dd6ddd98c.
- Branches: 3762: !entry.
- Returns:
```ts
res.status(404).json({ error: 'Entry not found' })
```
- Side effects:
```ts
emitToAll('sales_log_created', { salesEntryId: entryId, log })
```

## FN-cd02d6002f47: POST /sales-entries/:id/call

- [backend/src/index.ts:3784](../../backend/src/index.ts#L3784); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /sales-entries/:id/call
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/sales-entries.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, ['RECEIVED', 'OUTGOING'].includes, res.status(400).json, res.status, prisma.salesEntry.findUnique, res.status(404).json, prisma.salesLog.create, emitToAll, res.status(201).json, console.error, res.status(500).json, String.
- DB: DB-73c2652b9f24, DB-8fb6a4214fb9; errors: ERR-0e396108ff24.
- Branches: 3788: !callType || !['RECEIVED', 'OUTGOING'].includes(callType); 3794: !entry.
- Returns:
```ts
res.status(400).json({ error: 'Valid call type required (RECEIVED or OUTGOING)' })
```
```ts
res.status(404).json({ error: 'Entry not found' })
```
- Side effects:
```ts
emitToAll('sales_log_created', { salesEntryId: entryId, log })
```

## FN-5a40ae2fbcc7: PUT /sales-entries/:id

- [backend/src/index.ts:3814](../../backend/src/index.ts#L3814); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: PUT /sales-entries/:id
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/sales-entries.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, gstNo.toUpperCase, capitalize, prisma.salesEntry.update, prisma.$queryRaw, emitToAll, res.json, res.status(400).json, res.status, res.status(500).json, String.
- DB: DB-660ddecf9804, DB-2258d4ecd9cc; errors: ERR-f9b768014a0c.
- Branches: 3820: firmName; 3821: gstNo; 3822: contactPerson1Name; 3823: contactPerson1Number; 3824: contactPerson2Name !== undefined; 3825: contactPerson2Number !== undefined; 3826: accountContactName !== undefined; 3827: accountContactNumber !== undefined; 3828: address; 3829: landmark !== undefined; 3830: area !== undefined; 3830: area; 3831: city; 3832: pincode; 3833: email !== undefined; 3834: whatsappNumber !== undefined; 3856: err.code === 'P2002'.
- Returns:
```ts
res.status(400).json({ error: 'GST number is already present' })
```
- Side effects:
```ts
emitToAll('sales_entry_updated', entryWithCounts)
```

## FN-7f7461a3e565: GET /brands

- [backend/src/index.ts:3865](../../backend/src/index.ts#L3865); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /brands
- Inputs: _req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/brands.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.brand.findMany, res.json, res.status(500).json, res.status, String.
- DB: DB-313a6ae52901; errors: ERR-56a7ac050a51.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-3b06c4434a96: POST /brands

- [backend/src/index.ts:3874](../../backend/src/index.ts#L3874); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /brands
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/brands.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: name.trim, res.status(400).json, res.status, prisma.user.findUnique, bcrypt.compare, res.status(401).json, capitalize, prisma.brand.findFirst, prisma.brand.update, emitToAll, res.status(201).json, prisma.brand.create, res.status(500).json, String.
- DB: DB-d9269a54ef1d, DB-1b46954d466e, DB-d203ffb0bf97, DB-54cc01ea006b; errors: ERR-e1c3cd9eee91.
- Branches: 3876: !name || !name.trim(); 3877: !sp; 3880: !dbUser || !await bcrypt.compare(sp, dbUser.secretPassword); 3885: existing; 3886: existing.isActive.
- Returns:
```ts
res.status(400).json({ error: 'Brand name is required' })
```
```ts
res.status(400).json({ error: 'Secret password is required' })
```
```ts
res.status(401).json({ error: 'Invalid secret password' })
```
```ts
res.status(400).json({ error: 'Brand already exists' })
```
```ts
res.status(201).json(brand)
```
- Side effects:
```ts
emitToAll('brand_created', brand)
```
```ts
emitToAll('brand_created', brand)
```

## FN-ba7d31ba8fbb: PUT /brands/:id

- [backend/src/index.ts:3899](../../backend/src/index.ts#L3899); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: PUT /brands/:id
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/brands.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, name.trim, res.status(400).json, res.status, prisma.user.findUnique, bcrypt.compare, res.status(401).json, capitalize, prisma.brand.update, emitToAll, res.json, res.status(500).json, String.
- DB: DB-70799c8db9a5, DB-b578efc3a6b2; errors: ERR-a928c5c27009.
- Branches: 3902: !name || !name.trim(); 3903: !sp; 3906: !dbUser || !await bcrypt.compare(sp, dbUser.secretPassword); 3914: err.code === 'P2002'.
- Returns:
```ts
res.status(400).json({ error: 'Brand name is required' })
```
```ts
res.status(400).json({ error: 'Secret password is required' })
```
```ts
res.status(401).json({ error: 'Invalid secret password' })
```
```ts
res.status(400).json({ error: 'Brand already exists' })
```
- Side effects:
```ts
emitToAll('brand_updated', brand)
```

## FN-de9fcf262627: DELETE /brands/:id

- [backend/src/index.ts:3919](../../backend/src/index.ts#L3919); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: DELETE /brands/:id
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/brands.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, res.status(400).json, res.status, prisma.user.findUnique, bcrypt.compare, res.status(401).json, prisma.brand.findUnique, res.status(404).json, prisma.user.findMany, prisma.brand.update, prisma.user.updateMany, io.sockets.sockets.values, revokeSockets, emitToAll, res.json, res.status(500).json, String.
- DB: DB-321fb5004adb, DB-865786e1b86e, DB-c847a300a041, DB-d59f6519083d, DB-aecffbbfb242; errors: ERR-938870b4f477.
- Branches: 3922: !sp; 3925: !dbUser || !await bcrypt.compare(sp, dbUser.secretPassword); 3929: !brand; 3941: socket.data.user?.brandName === brand.name.
- Returns:
```ts
res.status(400).json({ error: 'Secret password is required' })
```
```ts
res.status(401).json({ error: 'Invalid secret password' })
```
```ts
res.status(404).json({ error: 'Brand not found' })
```
- Side effects:
```ts
revokeSockets(socket.data.user.id)
```
```ts
emitToAll('brand_deleted', { id: brandId })
```

## FN-1fc79bdbbea1: GET /brands/:brandName/products

- [backend/src/index.ts:3950](../../backend/src/index.ts#L3950); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /brands/:brandName/products
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/brands.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, prisma.brandProduct.findMany, res.json, res.status(500).json, String.
- DB: DB-ba8fb4cf1205; errors: ERR-c068eb34de8f.
- Branches: 3952: !brandName.
- Returns:
```ts
res.status(400).json({ error: 'Brand name is required' })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-1af2e7b819b5: POST /brands/:brandName/products

- [backend/src/index.ts:3965](../../backend/src/index.ts#L3965); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /brands/:brandName/products
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/brands.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: Array.isArray, ['replace', 'merge'].includes, res.status(400).json, res.status, product.code.trim, product.configuration.trim, codes.has, codes.add, data.push, serializable, res.status(404).json, res.json, console.error, res.status(500).json.
- DB: none directly; inspect dependencies; errors: ERR-b6b983f128f3.
- Branches: 3968: !brandName || !Array.isArray(products) || !products.length || products.length > 10000 || !['replace', 'merge'].includes(mode); 3974: !product || typeof product.code !== 'string' || !product.code.trim() || product.code.trim().length > 100 ||
            typeof product.configuration !== 'string' || !product.configuration.trim() || product.configuration.trim().length > 500; 3979: codes.has(code); 3991: count === null.
- Returns:
```ts
res.status(400).json({ error: 'A brand, 1-10000 products and replace or merge mode are required' })
```
```ts
res.status(400).json({ error: 'Each product needs a code (1-100 characters) and configuration (1-500 characters)' })
```
```ts
res.status(400).json({ error: `Duplicate product code: ${code}` })
```
```ts
res.status(404).json({ error: 'Brand not found' })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-ca41bda15f45: <anonymous>

- [backend/src/index.ts:3984](../../backend/src/index.ts#L3984); runtime; ArrowFunction; parent: FN-1af2e7b819b5.
- Responsibility: Callback within POST /brands/:brandName/products; exact calls, returns, conditions and registration recorded
- Inputs: tx; return type: inferred; return expressions below.
- Destination: src/controllers/brands.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: tx.brand.findFirst, tx.brandProduct.deleteMany, tx.brandProduct.createMany.
- DB: DB-574e55847fe5, DB-e76138e3a64b, DB-1a8615404934; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 3986: !brand; 3987: mode === 'replace'.
- Returns:
```ts
null
```
```ts
result.count
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-e22721843c7a: DELETE /brands/:brandName/products

- [backend/src/index.ts:3999](../../backend/src/index.ts#L3999); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: DELETE /brands/:brandName/products
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/brands.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(400).json, res.status, prisma.brandProduct.deleteMany, res.json, res.status(500).json, String.
- DB: DB-b99f355b0e48; errors: ERR-12de9e94b502.
- Branches: 4001: !brandName.
- Returns:
```ts
res.status(400).json({ error: 'Brand name is required' })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-475d36195027: GET /locations

- [backend/src/index.ts:4014](../../backend/src/index.ts#L4014); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /locations
- Inputs: _req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/locations.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.location.findMany, res.json, res.status(500).json, res.status, String.
- DB: DB-77d7a34c8023; errors: ERR-a2e8ef414289.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-8f082b2b1ab8: POST /locations

- [backend/src/index.ts:4023](../../backend/src/index.ts#L4023); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /locations
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/locations.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: name.trim, res.status(400).json, res.status, prisma.user.findUnique, bcrypt.compare, res.status(401).json, capitalize, prisma.location.findFirst, prisma.location.update, emitToAll, res.status(201).json, prisma.location.create, res.status(500).json, String.
- DB: DB-dd796a4647d8, DB-2bf0d14cde73, DB-9a7f83fbbfbc, DB-2a56e9467498; errors: ERR-e0a505834064.
- Branches: 4025: !name || !name.trim(); 4026: !sp; 4029: !dbUser || !await bcrypt.compare(sp, dbUser.secretPassword); 4034: existing; 4035: existing.isActive.
- Returns:
```ts
res.status(400).json({ error: 'Location name is required' })
```
```ts
res.status(400).json({ error: 'Secret password is required' })
```
```ts
res.status(401).json({ error: 'Invalid secret password' })
```
```ts
res.status(400).json({ error: 'Location already exists' })
```
```ts
res.status(201).json(location)
```
- Side effects:
```ts
emitToAll('location_created', location)
```
```ts
emitToAll('location_created', location)
```

## FN-1ca6ddf11eea: PUT /locations/:id

- [backend/src/index.ts:4048](../../backend/src/index.ts#L4048); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: PUT /locations/:id
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/locations.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, name.trim, res.status(400).json, res.status, prisma.user.findUnique, bcrypt.compare, res.status(401).json, capitalize, prisma.location.update, emitToAll, res.json, res.status(500).json, String.
- DB: DB-18793a6986f1, DB-d0c5087d5763; errors: ERR-d41b74e88573.
- Branches: 4051: !name || !name.trim(); 4052: !sp; 4055: !dbUser || !await bcrypt.compare(sp, dbUser.secretPassword); 4063: err.code === 'P2002'.
- Returns:
```ts
res.status(400).json({ error: 'Location name is required' })
```
```ts
res.status(400).json({ error: 'Secret password is required' })
```
```ts
res.status(401).json({ error: 'Invalid secret password' })
```
```ts
res.status(400).json({ error: 'Location already exists' })
```
- Side effects:
```ts
emitToAll('location_updated', location)
```

## FN-01077a8d1fb1: DELETE /locations/:id

- [backend/src/index.ts:4068](../../backend/src/index.ts#L4068); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: DELETE /locations/:id
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/locations.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseInt, res.status(400).json, res.status, prisma.user.findUnique, bcrypt.compare, res.status(401).json, prisma.location.findUnique, res.status(404).json, prisma.location.update, prisma.order.findMany, (order.dispatchFrom || '').split(',').filter(l => l.trim() !== location.name).join, (order.dispatchFrom || '').split(',').filter, (order.dispatchFrom || '').split, prisma.order.update, emitToAll, res.json, res.status(500).json, String.
- DB: DB-1f57dbcc9828, DB-ac8e6c26ed7f, DB-c9319b8abc0f, DB-f68b1ef9d39e, DB-63569191595f; errors: ERR-7f4d11d261fb.
- Branches: 4071: !sp; 4074: !dbUser || !await bcrypt.compare(sp, dbUser.secretPassword); 4078: !location.
- Returns:
```ts
res.status(400).json({ error: 'Secret password is required' })
```
```ts
res.status(401).json({ error: 'Invalid secret password' })
```
```ts
res.status(404).json({ error: 'Location not found' })
```
- Side effects:
```ts
emitToAll('order_updated', updatedOrder)
```
```ts
emitToAll('location_deleted', { id: locationId })
```

## FN-82a1e38476c3: <anonymous>

- [backend/src/index.ts:4090](../../backend/src/index.ts#L4090); runtime; ArrowFunction; parent: FN-01077a8d1fb1.
- Responsibility: Callback within DELETE /locations/:id; exact calls, returns, conditions and registration recorded
- Inputs: l; return type: inferred; return expressions below.
- Destination: src/controllers/locations.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: l.trim.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-0c0ae7f017a1: GET /orders

- [backend/src/index.ts:4114](../../backend/src/index.ts#L4114); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: GET /orders
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/orders.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: ORDER_PAGE_ROLES.includes, res.status(403).json, res.status, orderScope, parseDateRange, ['PENDING', 'ON_HOLD', 'BILLED', 'COMPLETED', 'CANCELLED'].includes, prisma.order.findMany, res.json, res.status(400).json, res.status(500).json, String.
- DB: DB-3a21fa7f959e; errors: ERR-a4f355a80f4c, ERR-3e5558972b17.
- Branches: 4115: !req.user || !ORDER_PAGE_ROLES.includes(req.user.role); 4121: status && status !== 'ALL'; 4122: !['PENDING', 'ON_HOLD', 'BILLED', 'COMPLETED', 'CANCELLED'].includes(status); 4145: err instanceof InputError.
- Returns:
```ts
res.status(403).json({ error: 'Insufficient permissions' })
```
```ts
res.status(400).json({ error: err.message })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-a09d3c4c5547: POST /orders

- [backend/src/index.ts:4150](../../backend/src/index.ts#L4150); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /orders
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/orders.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: ORDER_PAGE_ROLES.includes, res.status(403).json, res.status, orderRemark.trim, dispatchFrom.trim, res.status(400).json, orderBrandName.trim, prisma.brand.findFirst, prisma.salesEntry.findUnique, Number, res.status(404).json, prisma.order.create, ORDER_ACTION_ROLES.includes, orderBrandName!.trim, emitToAll, res.status(201).json, res.status(500).json, String.
- DB: DB-5e543c6d18a2, DB-44bfe33f5f99, DB-3e834bee2864; errors: ERR-6546cf23233f.
- Branches: 4151: !req.user || !ORDER_PAGE_ROLES.includes(req.user.role) || req.user.role === 'COMPANY_BASED_ACCESS'; 4161: !salesEntryId || !orderRemark || !orderRemark.trim() || !dispatchFrom || !dispatchFrom.trim(); 4164: !orderBrandName || !orderBrandName.trim(); 4168: !brandExists; 4171: !entry; 4177: ORDER_ACTION_ROLES.includes(req.user.role).
- Returns:
```ts
res.status(403).json({ error: 'Insufficient permissions' })
```
```ts
res.status(400).json({ error: 'salesEntryId, orderRemark and dispatchFrom are required' })
```
```ts
res.status(400).json({ error: 'brandName is required' })
```
```ts
res.status(400).json({ error: 'Invalid or inactive brand' })
```
```ts
res.status(404).json({ error: 'Sales entry not found' })
```
- Side effects:
```ts
emitToAll('order_created', order)
```

## FN-8ff3181318ed: PUT /orders/:id

- [backend/src/index.ts:4198](../../backend/src/index.ts#L4198); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: PUT /orders/:id
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/orders.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: Number, Number.isSafeInteger, res.status(400).json, res.status, serializable, emitToAll, res.json, res.status(err.status).json, res.status(409).json, res.status(500).json, String.
- DB: none directly; inspect dependencies; errors: ERR-02524b8bddb2.
- Branches: 4200: !Number.isSafeInteger(orderId) || orderId < 1; 4232: err instanceof HttpError; 4233: err.code === 'P2034'.
- Returns:
```ts
res.status(400).json({ error: 'Invalid order ID' })
```
```ts
res.status(err.status).json({ error: err.message })
```
```ts
res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' })
```
- Side effects:
```ts
emitToAll('order_updated', updated)
```

## FN-ef40237511a3: <anonymous>

- [backend/src/index.ts:4208](../../backend/src/index.ts#L4208); runtime; ArrowFunction; parent: FN-8ff3181318ed.
- Responsibility: Callback within PUT /orders/:id; exact calls, returns, conditions and registration recorded
- Inputs: tx; return type: inferred; return expressions below.
- Destination: src/controllers/orders.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: tx.order.findUnique, tx.brand.findFirst, brandName.trim, tx.order.update, orderRemark.trim.
- DB: DB-a2e31d776100, DB-70d8e26912a2, DB-2065b8757cc3; errors: ERR-ac85aa8ce7bc, ERR-1ae5f8d368fa.
- Branches: 4210: !order; 4211: brandName; 4213: !brandExists.
- Returns:
```ts
tx.order.update({
                where: { id: orderId },
                data: {
                    ...(orderRemark !== undefined && { orderRemark: orderRemark.trim() }),
                    ...(calledBy !== undefined && { calledBy: calledBy || null }),
                    ...(brandName !== undefined && { brandName: brandName.trim() }),
                    ...(dispatchFrom !== undefined && { dispatchFrom: dispatchFrom || null }),
                },
                include: {
                    salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                    holds: { orderBy: { heldAt: 'asc' } }
                }
            })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-b5dfe69cf7fd: POST /orders/:id/hold

- [backend/src/index.ts:4238](../../backend/src/index.ts#L4238); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /orders/:id/hold
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/orders.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: ORDER_ACTION_ROLES.includes, res.status(403).json, res.status, Number, Number.isSafeInteger, res.status(400).json, remark.trim, serializable, emitToAll, res.json, res.status(err.status).json, res.status(409).json, res.status(500).json, String.
- DB: none directly; inspect dependencies; errors: ERR-17e0e86570b0.
- Branches: 4239: !req.user || !ORDER_ACTION_ROLES.includes(req.user.role); 4243: !Number.isSafeInteger(orderId) || orderId < 1; 4245: !remark || !remark.trim(); 4275: err instanceof HttpError; 4276: err.code === 'P2034'.
- Returns:
```ts
res.status(403).json({ error: 'Insufficient permissions' })
```
```ts
res.status(400).json({ error: 'Invalid order ID' })
```
```ts
res.status(400).json({ error: 'Hold remark is required' })
```
```ts
res.status(err.status).json({ error: err.message })
```
```ts
res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' })
```
- Side effects:
```ts
emitToAll('order_updated', updated)
```

## FN-fcb861102e72: <anonymous>

- [backend/src/index.ts:4249](../../backend/src/index.ts#L4249); runtime; ArrowFunction; parent: FN-b5dfe69cf7fd.
- Responsibility: Callback within POST /orders/:id/hold; exact calls, returns, conditions and registration recorded
- Inputs: tx; return type: inferred; return expressions below.
- Destination: src/controllers/orders.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: tx.order.findUnique, ['CANCELLED', 'COMPLETED'].includes, order.status.toLowerCase, tx.orderHold.create, remark.trim, tx.order.update.
- DB: DB-3f69870b1c6a, DB-5b3efff07ee1, DB-16882fd6954b; errors: ERR-b47a89a4967b, ERR-892c6268dfd5.
- Branches: 4251: !order; 4252: ['CANCELLED', 'COMPLETED'].includes(order.status).
- Returns:
```ts
tx.order.update({
                where: { id: orderId },
                data: { status: 'ON_HOLD' },
                include: {
                    salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                    holds: { orderBy: { heldAt: 'asc' } }
                }
            })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-0fb5e46c632e: POST /orders/:id/bill

- [backend/src/index.ts:4281](../../backend/src/index.ts#L4281); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /orders/:id/bill
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/orders.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: ORDER_ACTION_ROLES.includes, res.status(403).json, res.status, Number, Number.isSafeInteger, res.status(400).json, billingRemark.trim, serializable, emitToAll, res.json, res.status(err.status).json, res.status(409).json, res.status(500).json, String.
- DB: none directly; inspect dependencies; errors: ERR-a664922679c5.
- Branches: 4282: !req.user || !ORDER_ACTION_ROLES.includes(req.user.role); 4286: !Number.isSafeInteger(orderId) || orderId < 1; 4288: !billingRemark || !billingRemark.trim(); 4315: err instanceof HttpError; 4316: err.code === 'P2034'.
- Returns:
```ts
res.status(403).json({ error: 'Insufficient permissions' })
```
```ts
res.status(400).json({ error: 'Invalid order ID' })
```
```ts
res.status(400).json({ error: 'Billing remark is required' })
```
```ts
res.status(err.status).json({ error: err.message })
```
```ts
res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' })
```
- Side effects:
```ts
emitToAll('order_updated', updated)
```

## FN-d073969d2774: <anonymous>

- [backend/src/index.ts:4292](../../backend/src/index.ts#L4292); runtime; ArrowFunction; parent: FN-0fb5e46c632e.
- Responsibility: Callback within POST /orders/:id/bill; exact calls, returns, conditions and registration recorded
- Inputs: tx; return type: inferred; return expressions below.
- Destination: src/controllers/orders.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: tx.order.findUnique, ['CANCELLED', 'COMPLETED', 'BILLED'].includes, order.status.toLowerCase, tx.order.update, billingRemark.trim.
- DB: DB-35df146aa87e, DB-c3be8de7f15a; errors: ERR-90078c83908a, ERR-5a69adc7fc27.
- Branches: 4294: !order; 4295: ['CANCELLED', 'COMPLETED', 'BILLED'].includes(order.status).
- Returns:
```ts
tx.order.update({
                where: { id: orderId },
                data: {
                    status: 'BILLED',
                    billingRemark: billingRemark.trim(),
                    billedBy: req.user!.username,
                    billedAt: new Date()
                },
                include: {
                    salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                    holds: { orderBy: { heldAt: 'asc' } }
                }
            })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-8e0424d40cff: POST /orders/:id/complete

- [backend/src/index.ts:4321](../../backend/src/index.ts#L4321); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /orders/:id/complete
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/orders.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: ORDER_ACTION_ROLES.includes, res.status(403).json, res.status, Number, Number.isSafeInteger, res.status(400).json, completionRemark.trim, serializable, emitToAll, res.json, res.status(err.status).json, res.status(409).json, res.status(500).json, String.
- DB: none directly; inspect dependencies; errors: ERR-51e7c922a520.
- Branches: 4322: !req.user || !ORDER_ACTION_ROLES.includes(req.user.role); 4326: !Number.isSafeInteger(orderId) || orderId < 1; 4328: !completionRemark || !completionRemark.trim(); 4355: err instanceof HttpError; 4356: err.code === 'P2034'.
- Returns:
```ts
res.status(403).json({ error: 'Insufficient permissions' })
```
```ts
res.status(400).json({ error: 'Invalid order ID' })
```
```ts
res.status(400).json({ error: 'Completion remark is required' })
```
```ts
res.status(err.status).json({ error: err.message })
```
```ts
res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' })
```
- Side effects:
```ts
emitToAll('order_updated', updated)
```

## FN-317fb12ae896: <anonymous>

- [backend/src/index.ts:4332](../../backend/src/index.ts#L4332); runtime; ArrowFunction; parent: FN-8e0424d40cff.
- Responsibility: Callback within POST /orders/:id/complete; exact calls, returns, conditions and registration recorded
- Inputs: tx; return type: inferred; return expressions below.
- Destination: src/controllers/orders.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: tx.order.findUnique, tx.order.update, completionRemark.trim.
- DB: DB-6cc4449bd5e4, DB-00110fbec2f4; errors: ERR-b5e16a73c16f, ERR-7f106c20c8a1.
- Branches: 4334: !order; 4335: order.status !== 'BILLED'.
- Returns:
```ts
tx.order.update({
                where: { id: orderId },
                data: {
                    status: 'COMPLETED',
                    completionRemark: completionRemark.trim(),
                    completedBy: req.user!.username,
                    completedAt: new Date()
                },
                include: {
                    salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                    holds: { orderBy: { heldAt: 'asc' } }
                }
            })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-487fba95b94b: POST /orders/:id/cancel

- [backend/src/index.ts:4361](../../backend/src/index.ts#L4361); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /orders/:id/cancel
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/orders.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: ORDER_PAGE_ROLES.includes, res.status(403).json, res.status, Number, Number.isSafeInteger, res.status(400).json, serializable, emitToAll, res.json, res.status(err.status).json, res.status(409).json, res.status(500).json, String.
- DB: none directly; inspect dependencies; errors: ERR-b6a24e15a7e5.
- Branches: 4362: !req.user || !ORDER_PAGE_ROLES.includes(req.user.role); 4366: !Number.isSafeInteger(orderId) || orderId < 1; 4391: err instanceof HttpError; 4392: err.code === 'P2034'.
- Returns:
```ts
res.status(403).json({ error: 'Insufficient permissions' })
```
```ts
res.status(400).json({ error: 'Invalid order ID' })
```
```ts
res.status(err.status).json({ error: err.message })
```
```ts
res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' })
```
- Side effects:
```ts
emitToAll('order_updated', updated)
```

## FN-97f24826d487: <anonymous>

- [backend/src/index.ts:4368](../../backend/src/index.ts#L4368); runtime; ArrowFunction; parent: FN-487fba95b94b.
- Responsibility: Callback within POST /orders/:id/cancel; exact calls, returns, conditions and registration recorded
- Inputs: tx; return type: inferred; return expressions below.
- Destination: src/controllers/orders.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: tx.order.findUnique, canCancelOrder, ['CANCELLED', 'COMPLETED'].includes, order.status.toLowerCase, tx.order.update.
- DB: DB-4ff69942157e, DB-079575687756; errors: ERR-ab9e58295b6a, ERR-7d321a77c8f4, ERR-6f4c7b42ff83.
- Branches: 4370: !order; 4371: !canCancelOrder(req.user!, order); 4372: ['CANCELLED', 'COMPLETED'].includes(order.status).
- Returns:
```ts
tx.order.update({
                where: { id: orderId },
                data: {
                    status: 'CANCELLED',
                    cancelledBy: req.user!.username,
                    cancelledAt: new Date()
                },
                include: {
                    salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                    holds: { orderBy: { heldAt: 'asc' } }
                }
            })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-a56c58dd3970: POST /orders/:id/revert

- [backend/src/index.ts:4397](../../backend/src/index.ts#L4397); runtime; ArrowFunction; parent: top-level.
- Responsibility: HTTP controller: POST /orders/:id/revert
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/controllers/orders.controller.ts. Usage: No direct lexical call found; may be exported, registered callback, or unused.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: Number, Number.isSafeInteger, res.status(400).json, res.status, ['ON_HOLD', 'BILLED', 'PENDING'].includes, verifyHostCredential, serializable, emitToAll, res.json, res.status(err.status).json, res.status(409).json, res.status(500).json, String.
- DB: none directly; inspect dependencies; errors: ERR-597ed3117cb4.
- Branches: 4399: !Number.isSafeInteger(orderId) || orderId < 1; 4401: !secretPassword || !targetStatus; 4404: !['ON_HOLD', 'BILLED', 'PENDING'].includes(targetStatus); 4450: err instanceof HttpError; 4451: err.code === 'P2034'.
- Returns:
```ts
res.status(400).json({ error: 'Invalid order ID' })
```
```ts
res.status(400).json({ error: 'secretPassword and targetStatus are required' })
```
```ts
res.status(400).json({ error: 'targetStatus must be ON_HOLD, BILLED, or PENDING' })
```
```ts
res.status(err.status).json({ error: err.message })
```
```ts
res.status(409).json({ error: 'Order changed concurrently. Refresh and try again.' })
```
- Side effects:
```ts
emitToAll('order_updated', updated)
```

## FN-651795d60d71: <anonymous>

- [backend/src/index.ts:4409](../../backend/src/index.ts#L4409); runtime; ArrowFunction; parent: FN-a56c58dd3970.
- Responsibility: Callback within POST /orders/:id/revert; exact calls, returns, conditions and registration recorded
- Inputs: tx; return type: inferred; return expressions below.
- Destination: src/controllers/orders.controller.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: assertHostCredentialUnchanged, tx.order.findUnique, tx.orderHold.create, remark.trim, tx.order.update.
- DB: DB-e47f9b3e754b, DB-d38c57a6e5fa, DB-6f04d8452293; errors: ERR-1c45adbc8019, ERR-d963a06d5ab7.
- Branches: 4412: !order; 4413: order.status !== 'CANCELLED'; 4422: targetStatus === 'ON_HOLD' && remark; 4432: targetStatus === 'BILLED' && remark.
- Returns:
```ts
tx.order.update({
                where: { id: orderId },
                data: updateData,
                include: {
                    salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                    holds: { orderBy: { heldAt: 'asc' } }
                }
            })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-796a5eb0a21d: <anonymous>

- [backend/src/index.ts:4457](../../backend/src/index.ts#L4457); runtime; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/src/index.ts:4457; exact body and registration context recorded
- Inputs: socket; next; return type: inferred; return expressions below.
- Destination: src/server.ts + src/app.ts + module routes/controllers/services (see API/function records). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: next, authenticateSession, jwt.decode.
- DB: none directly; inspect dependencies; errors: ERR-cacbf4d29af3.
- Branches: 4460: typeof token !== 'string'; 4462: !user.
- Returns:
```ts
next(new Error('Authentication required'))
```
```ts
next(new Error('Invalid token'))
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-1efabdf7671d: <anonymous>

- [backend/src/index.ts:4468](../../backend/src/index.ts#L4468); runtime; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/src/index.ts:4468; exact body and registration context recorded
- Inputs: socket; return type: inferred; return expressions below.
- Destination: src/server.ts + src/app.ts + module routes/controllers/services (see API/function records). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: socket.join, setTimeout, Math.max, Date.now, timer.unref, socket.on.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-2b8ebe8301fb: <anonymous>

- [backend/src/index.ts:4470](../../backend/src/index.ts#L4470); runtime; ArrowFunction; parent: FN-1efabdf7671d.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: src/server.ts + src/app.ts + module routes/controllers/services (see API/function records) (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: socket.emit, socket.disconnect.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-1076938f985f: <anonymous>

- [backend/src/index.ts:4475](../../backend/src/index.ts#L4475); runtime; ArrowFunction; parent: FN-1efabdf7671d.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: src/server.ts + src/app.ts + module routes/controllers/services (see API/function records) (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: clearTimeout.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-c97864b0fb61: <anonymous>

- [backend/src/index.ts:4479](../../backend/src/index.ts#L4479); runtime; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/src/index.ts:4479; exact body and registration context recorded
- Inputs: err: Error; req: Request; res: Response; next: NextFunction; return type: inferred; return expressions below.
- Destination: src/server.ts + src/app.ts + module routes/controllers/services (see API/function records). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: console.error, res.status(500).json, res.status.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 4483: process.env.NODE_ENV === 'production'.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-0de9d33e0f20: <anonymous>

- [backend/src/index.ts:4491](../../backend/src/index.ts#L4491); runtime; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/src/index.ts:4491; exact body and registration context recorded
- Inputs: req: Request; res: Response; return type: inferred; return expressions below.
- Destination: src/server.ts + src/app.ts + module routes/controllers/services (see API/function records). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: res.status(404).json, res.status.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-0f8db774abcc: startServer

- [backend/src/index.ts:4496](../../backend/src/index.ts#L4496); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Initialize DB/jobs then listen; exit process on initialization failure.
- Inputs: none; return type: inferred; return expressions below.
- Destination: src/server.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/index.ts:4511; imported references: none.
- Dependencies/calls: initializeDatabase, httpServer.listen, console.error, process.exit.
- DB: none directly; inspect dependencies; errors: ERR-ba6179871d3d.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
```ts
process.exit(1)
```

## FN-851c9fa4de85: <anonymous>

- [backend/src/index.ts:4500](../../backend/src/index.ts#L4500); runtime; ArrowFunction; parent: FN-0f8db774abcc.
- Responsibility: Callback within startServer; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: src/server.ts (owned callback). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: console.log.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-a1f596f156f6: <anonymous>

- [backend/src/index.ts:4513](../../backend/src/index.ts#L4513); runtime; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/src/index.ts:4513; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: src/server.ts + src/app.ts + module routes/controllers/services (see API/function records). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: console.log, clearInterval, prisma.$disconnect, process.exit, console.error.
- DB: DB-6230680ae69c; errors: ERR-933ac754cb68.
- Branches: 4516: keepAliveInterval.
- Returns:
No explicit return; falls through or throws.
- Side effects:
```ts
process.exit(0)
```
```ts
process.exit(1)
```

## FN-396ed491237f: <anonymous>

- [backend/src/index.ts:4529](../../backend/src/index.ts#L4529); runtime; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/src/index.ts:4529; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: src/server.ts + src/app.ts + module routes/controllers/services (see API/function records). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: console.log, clearInterval, prisma.$disconnect, process.exit, console.error.
- DB: DB-785b70183ebd; errors: ERR-f865a575dabe.
- Branches: 4532: keepAliveInterval.
- Returns:
No explicit return; falls through or throws.
- Side effects:
```ts
process.exit(0)
```
```ts
process.exit(1)
```

## FN-80144982e65a: <anonymous>

- [backend/src/index.ts:4546](../../backend/src/index.ts#L4546); runtime; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/src/index.ts:4546; exact body and registration context recorded
- Inputs: err: Error; return type: inferred; return expressions below.
- Destination: src/server.ts + src/app.ts + module routes/controllers/services (see API/function records). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: console.error, process.exit.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
```ts
process.exit(1)
```

## FN-abee1ff931e8: <anonymous>

- [backend/src/index.ts:4551](../../backend/src/index.ts#L4551); runtime; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/src/index.ts:4551; exact body and registration context recorded
- Inputs: reason: any; promise: Promise<any>; return type: inferred; return expressions below.
- Destination: src/server.ts + src/app.ts + module routes/controllers/services (see API/function records). Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: console.error, process.exit.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
```ts
process.exit(1)
```

## FN-f8cc4af6d98a: integer

- [backend/src/services/customerHistory.ts:5](../../backend/src/services/customerHistory.ts#L5); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Parse query/id string as a safe nonnegative integer, with optional fallback; otherwise throw HTTP 400.
- Inputs: value: unknown; name: string; fallback?: number; return type: number.
- Destination: src/services/customerHistory.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/services/customerHistory.ts:20, backend/src/services/customerHistory.ts:23, backend/src/services/customerHistory.ts:26, backend/src/services/customerHistory.ts:27; imported references: none.
- Dependencies/calls: /^\d+$/.test, Number, Number.isSafeInteger.
- DB: none directly; inspect dependencies; errors: ERR-0951ad202832, ERR-4013a902313a.
- Branches: 6: value === undefined && fallback !== undefined; 7: typeof value !== 'string' || !/^\d+$/.test(value); 9: !Number.isSafeInteger(result) || result < 0.
- Returns:
```ts
fallback
```
```ts
result
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-50f4f0c47850: included

- [backend/src/services/customerHistory.ts:13](../../backend/src/services/customerHistory.ts#L13); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Accept undefined/true/false string stream flags; reject other values with HTTP 400.
- Inputs: value: unknown; name: string; return type: boolean.
- Destination: src/services/customerHistory.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/services/customerHistory.ts:21, backend/src/services/customerHistory.ts:22; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: ERR-07c6781a64dd.
- Branches: 14: value === undefined || value === 'true'; 15: value === 'false'.
- Returns:
```ts
true
```
```ts
false
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-d06a75778091: customerHistory

- [backend/src/services/customerHistory.ts:19](../../backend/src/services/customerHistory.ts#L19); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Load customer then bounded independently paged call/service history including legacy phone links; restrict engineer call visibility.
- Inputs: prisma: PrismaClient; user: SessionUser; rawId: unknown; query: Record<string, unknown>; return type: inferred; return expressions below.
- Destination: src/services/customerHistory.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: none resolved lexically; imported references: backend/src/index.ts:25, backend/tests/backendPerformance.test.ts:1.
- Dependencies/calls: integer, included, Math.min, prisma.customer.findUnique, callConditions.push, serviceConditions.push, Promise.all, prisma.call.findMany, Promise.resolve, prisma.carryInService.findMany, calls.slice, services.slice.
- DB: DB-7c5fb7aeb7f2, DB-b5bc27a26e83, DB-4085a4b81535; errors: ERR-c4e3a6a5dcc9, ERR-5b0362972af7.
- Branches: 24: !customerId || !requestedLimit; 26: query.callCursor === undefined; 27: query.serviceCursor === undefined; 29: !customer; 31: user.role === 'ENGINEER'; 32: callCursor !== undefined; 34: serviceCursor !== undefined; 36: includeCalls; 37: includeServices; 41: calls.length > limit; 42: services.length > limit.
- Returns:
```ts
{
        calls: calls.slice(0, limit), services: services.slice(0, limit),
        nextCallCursor: calls.length > limit ? calls[limit - 1]!.id : null,
        nextServiceCursor: services.length > limit ? services[limit - 1]!.id : null,
    }
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-c111e1410739: createCallWithCustomer

- [backend/src/services/interactions.ts:3](../../backend/src/services/interactions.ts#L3); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Serializable upsert by customer phone, create call and increment customer interaction counters/date fields.
- Inputs: prisma: PrismaClient; data: Omit<Prisma.CallUncheckedCreateInput, 'customerId'>; return type: inferred; return expressions below.
- Destination: src/services/interactions.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: none resolved lexically; imported references: backend/src/index.ts:22, backend/tests/transactions.test.ts:4.
- Dependencies/calls: serializable.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
```ts
serializable(prisma, async tx => {
        const customer = await tx.customer.upsert({
            where: { phone: data.phone }, update: { phone: data.phone },
            create: { name: data.customerName, phone: data.phone, email: data.email ?? null, address: data.address ?? null }
        });
        const call = await tx.call.create({ data: { ...data, customerId: customer.id } });
        await tx.customer.update({ where: { id: customer.id }, data: {
            outsideCalls: { increment: 1 }, totalInteractions: { increment: 1 },
            lastCallDate: new Date(), lastActivityDate: new Date()
        } });
        return call;
    })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-52fe64bf170f: <anonymous>

- [backend/src/services/interactions.ts:4](../../backend/src/services/interactions.ts#L4); runtime; ArrowFunction; parent: FN-c111e1410739.
- Responsibility: Callback within createCallWithCustomer; exact calls, returns, conditions and registration recorded
- Inputs: tx; return type: inferred; return expressions below.
- Destination: src/services/interactions.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: tx.customer.upsert, tx.call.create, tx.customer.update.
- DB: DB-580c3e557b22, DB-925648932c30, DB-957984810589; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
```ts
call
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-f600eaccaf98: createServiceWithCustomer

- [backend/src/services/interactions.ts:17](../../backend/src/services/interactions.ts#L17); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Serializable upsert by customer phone, create carry-in service and increment customer counters/date fields.
- Inputs: prisma: PrismaClient; data: Omit<Prisma.CarryInServiceUncheckedCreateInput, 'customerId'>; return type: inferred; return expressions below.
- Destination: src/services/interactions.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: none resolved lexically; imported references: backend/src/index.ts:22, backend/tests/transactions.test.ts:4.
- Dependencies/calls: serializable.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
```ts
serializable(prisma, async tx => {
        const customer = await tx.customer.upsert({
            where: { phone: data.phone }, update: { phone: data.phone },
            create: { name: data.customerName, phone: data.phone, email: data.email ?? null, address: data.address ?? null }
        });
        const service = await tx.carryInService.create({ data: { ...data, customerId: customer.id } });
        await tx.customer.update({ where: { id: customer.id }, data: {
            carryInServices: { increment: 1 }, totalInteractions: { increment: 1 },
            lastServiceDate: new Date(), lastActivityDate: new Date()
        } });
        return service;
    })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-5d1a1e5350e6: <anonymous>

- [backend/src/services/interactions.ts:18](../../backend/src/services/interactions.ts#L18); runtime; ArrowFunction; parent: FN-f600eaccaf98.
- Responsibility: Callback within createServiceWithCustomer; exact calls, returns, conditions and registration recorded
- Inputs: tx; return type: inferred; return expressions below.
- Destination: src/services/interactions.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: tx.customer.upsert, tx.carryInService.create, tx.customer.update.
- DB: DB-7e9e91b2dd64, DB-b0d709c854cf, DB-556768fefeee; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
```ts
service
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-ca6b3793a8f9: engineerAnalyticsQuery

- [backend/src/services/reportQueries.ts:2](../../backend/src/services/reportQueries.ts#L2); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Build parameterized grouped assignment/completion/resolution-time SQL for engineer/admin accounts.
- Inputs: since?: Date; return type: inferred; return expressions below.
- Destination: src/services/reportQueries.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: none resolved lexically; imported references: backend/src/index.ts:24, backend/tests/queries.test.ts:4, backend/tests/reports.database.test.ts:5.
- Dependencies/calls: Prisma.sql.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 11: since.
- Returns:
```ts
Prisma.sql`
        SELECT u.username AS name,
            COUNT(c.id)::int AS "totalAssigned",
            COUNT(c.id) FILTER (WHERE c.status = 'COMPLETED')::int AS completed,
            COALESCE(AVG(EXTRACT(EPOCH FROM (c."completedAt" - c."assignedAt")) / 3600.0)
                FILTER (WHERE c.status = 'COMPLETED' AND c."assignedAt" IS NOT NULL AND c."completedAt" IS NOT NULL), 0)::float8 AS "avgResolutionTime"
        FROM "User" u
        LEFT JOIN "Call" c ON c."assignedTo" = u.username
            ${since ? Prisma.sql`AND c."createdAt" >= ${since}` : Prisma.empty}
        WHERE u.role IN ('ENGINEER', 'ADMIN')
        GROUP BY u.id, u.username
        ORDER BY u.username`
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-f667ac61ad86: salesEntriesQuery

- [backend/src/services/reportQueries.ts:16](../../backend/src/services/reportQueries.ts#L16); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Build date-filtered parameterized sales rows with grouped visit/call counts, latest timestamps and deterministic last-log tie break.
- Inputs: range: { gte?: Date; lt?: Date }; return type: inferred; return expressions below.
- Destination: src/services/reportQueries.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: none resolved lexically; imported references: backend/src/index.ts:24, backend/tests/queries.test.ts:4, backend/tests/reports.database.test.ts:5.
- Dependencies/calls: filters.push, Prisma.sql, Prisma.join.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 18: range.gte; 19: range.lt; 23: filters.length.
- Returns:
```ts
Prisma.sql`
        WITH entries AS (
            SELECT se.* FROM "SalesEntry" se
            ${filters.length ? Prisma.sql`WHERE ${Prisma.join(filters, ' AND ')}` : Prisma.empty}
        ), stats AS (
            SELECT sl."salesEntryId",
                COUNT(*) FILTER (WHERE sl."logType" = 'VISIT')::int AS "visitCount",
                COUNT(*) FILTER (WHERE sl."logType" = 'CALL')::int AS "callCount",
                MAX(sl."loggedAt") FILTER (WHERE sl."logType" = 'VISIT') AS "lastVisitDate",
                MAX(sl."loggedAt") FILTER (WHERE sl."logType" = 'CALL') AS "lastCallDate"
            FROM "SalesLog" sl JOIN entries e ON e.id = sl."salesEntryId"
            GROUP BY sl."salesEntryId"
        )
        SELECT e.*, COALESCE(s."visitCount", 0) AS "visitCount", COALESCE(s."callCount", 0) AS "callCount",
            s."lastVisitDate", s."lastCallDate", latest."loggedAt" AS "lastLoggedAt", latest."logType" AS "lastLogType"
        FROM entries e
        LEFT JOIN stats s ON s."salesEntryId" = e.id
        LEFT JOIN LATERAL (
            SELECT sl."loggedAt", sl."logType" FROM "SalesLog" sl
            WHERE sl."salesEntryId" = e.id ORDER BY sl."loggedAt" DESC, sl.id DESC LIMIT 1
        ) latest ON true
        ORDER BY e."createdAt" DESC, e.id DESC`
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-32dc2bd8a968: verifyHostCredential

- [backend/src/utils/accountVerification.ts:9](../../backend/src/utils/accountVerification.ts#L9); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Read HOST secret hash and bcrypt-verify outside write transaction; 404/403/401 failures.
- Inputs: prisma: AccountReader; userId: number; secret: string; return type: Promise<VerifiedHostCredential>.
- Destination: src/services/auth/. Usage: Statically referenced (not proof of deployed execution).
- Callers: none resolved lexically; imported references: backend/src/index.ts:17, backend/tests/backendPerformance.test.ts:5.
- Dependencies/calls: prisma.user.findUnique, bcrypt.compare.
- DB: DB-a31de09c11ba; errors: ERR-5f93ae08959d, ERR-1f69ff956f17, ERR-030125034169.
- Branches: 11: !account; 12: account.role !== 'HOST'; 13: !await bcrypt.compare(secret, account.secretPassword).
- Returns:
```ts
{ id: account.id, secretPassword: account.secretPassword }
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-faa8f46f6358: assertHostCredentialUnchanged

- [backend/src/utils/accountVerification.ts:18](../../backend/src/utils/accountVerification.ts#L18); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Inside transaction re-read HOST role and secret hash; reject changed account with HTTP 409.
- Inputs: tx: AccountReader; verified: VerifiedHostCredential; return type: Promise<void>.
- Destination: src/services/auth/. Usage: Statically referenced (not proof of deployed execution).
- Callers: none resolved lexically; imported references: backend/src/index.ts:17, backend/tests/backendPerformance.test.ts:5.
- Dependencies/calls: tx.user.findUnique.
- DB: DB-092e9f3c15d1; errors: ERR-283b5acd29b4.
- Branches: 20: !current || current.role !== 'HOST' || current.secretPassword !== verified.secretPassword.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-2b6cff4ae5f5: orderScope

- [backend/src/utils/authorization.ts:9](../../backend/src/utils/authorization.ts#L9); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Return own-created, matching-brand, unrestricted permitted writer or impossible-id predicate based on role.
- Inputs: user: SessionUser; return type: inferred; return expressions below.
- Destination: src/policies/authorization.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: none resolved lexically; imported references: backend/src/index.ts:19, backend/tests/security.test.ts:6.
- Dependencies/calls: ['SALES_EXECUTIVE', 'COMPANY_PAYROLL'].includes, ORDER_WRITE_ROLES.includes.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 10: ['SALES_EXECUTIVE', 'COMPANY_PAYROLL'].includes(user.role); 11: user.role === 'COMPANY_BASED_ACCESS'; 11: user.brandName; 12: ORDER_WRITE_ROLES.includes(user.role).
- Returns:
```ts
{ createdById: user.id }
```
```ts
user.brandName ? { brandName: user.brandName } : { id: -1 }
```
```ts
ORDER_WRITE_ROLES.includes(user.role) ? {} : { id: -1 }
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-666b05708615: canCancelOrder

- [backend/src/utils/authorization.ts:14](../../backend/src/utils/authorization.ts#L14); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Permit writer roles or personal sales/payroll users cancelling their own orders.
- Inputs: user: SessionUser; order: { createdById: number | null }; return type: inferred; return expressions below.
- Destination: src/policies/authorization.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: none resolved lexically; imported references: backend/src/index.ts:19, backend/tests/security.test.ts:6.
- Dependencies/calls: ORDER_WRITE_ROLES.includes, ['SALES_EXECUTIVE', 'COMPANY_PAYROLL'].includes.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
```ts
ORDER_WRITE_ROLES.includes(user.role) ||
        (['SALES_EXECUTIVE', 'COMPANY_PAYROLL'].includes(user.role) && order.createdById === user.id)
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-ffa557a7cdc6: canReceiveEvent

- [backend/src/utils/authorization.ts:18](../../backend/src/utils/authorization.ts#L18); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Evaluate user/record event policy by prefix, notification username, call assignment/creator, order owner/brand and reference-event allowlist.
- Inputs: user: SessionUser; event: string; data: any; return type: boolean.
- Destination: src/policies/authorization.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: none resolved lexically; imported references: backend/src/index.ts:19, backend/tests/security.test.ts:6.
- Dependencies/calls: event.startsWith, ['HOST', 'ADMIN', 'SPECIAL_ADMIN', 'SALES_ADMIN', 'ACCOUNTANT'].includes, ORDER_READ_ROLES.includes, ['SALES_EXECUTIVE', 'COMPANY_PAYROLL'].includes, ['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN'].includes, ['HOST', 'ADMIN', 'ENGINEER'].includes, ['HOST', 'ADMIN'].includes, /^(city|area|category|service_category|brand|location)_(created|updated|deleted)$/.test.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 19: event.startsWith('user_'); 20: event === 'notification_created'; 21: event.startsWith('order_'); 22: !ORDER_READ_ROLES.includes(user.role); 23: user.role === 'COMPANY_BASED_ACCESS'; 24: ['SALES_EXECUTIVE', 'COMPANY_PAYROLL'].includes(user.role); 27: event.startsWith('sales_'); 28: event === 'calls_bulk_deleted' || event === 'services_bulk_deleted'; 29: event.startsWith('call_') || event.startsWith('dc_'); 33: event.startsWith('service_') && !event.startsWith('service_category_'); 34: event === 'customer_updated'.
- Returns:
```ts
['HOST', 'ADMIN', 'SPECIAL_ADMIN', 'SALES_ADMIN', 'ACCOUNTANT'].includes(user.role)
```
```ts
data.userId === user.username
```
```ts
false
```
```ts
!!user.brandName && data.brandName === user.brandName
```
```ts
data.createdById === user.id
```
```ts
true
```
```ts
['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN'].includes(user.role)
```
```ts
['HOST', 'ADMIN', 'ENGINEER'].includes(user.role)
```
```ts
['HOST', 'ADMIN'].includes(user.role) ||
            (user.role === 'ENGINEER' && (data.createdBy === user.username || data.assignedTo === user.username))
```
```ts
['HOST', 'ADMIN', 'ENGINEER'].includes(user.role)
```
```ts
['HOST', 'ADMIN', 'ENGINEER'].includes(user.role)
```
```ts
/^(city|area|category|service_category|brand|location)_(created|updated|deleted)$/.test(event)
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-ccc8f61dd492: isTransientDatabaseConnectionError

- [backend/src/utils/databaseConnection.ts:2](../../backend/src/utils/databaseConnection.ts#L2); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Recognize P1001/P1002/P1017 connection codes from typed unknown error.
- Inputs: error: unknown; return type: boolean.
- Destination: src/config/database.ts + src/repositories/transaction.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/utils/databaseConnection.ts:29; imported references: backend/src/index.ts:1.
- Dependencies/calls: TRANSIENT_CONNECTION_CODES.has.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 3: !error || typeof error !== 'object'.
- Returns:
```ts
false
```
```ts
TRANSIENT_CONNECTION_CODES.has(candidate.code ?? candidate.errorCode ?? '')
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-476c1f0f4e3b: databaseConnectionUrl

- [backend/src/utils/databaseConnection.ts:9](../../backend/src/utils/databaseConnection.ts#L9); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Parse connection URL; add 20-second Neon connect_timeout only if absent; preserve explicit URL options.
- Inputs: raw: string; return type: string.
- Destination: src/config/database.ts + src/repositories/transaction.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: none resolved lexically; imported references: backend/src/index.ts:1, backend/tests/security.test.ts:1.
- Dependencies/calls: url.hostname.endsWith, url.searchParams.has, url.searchParams.set, url.toString.
- DB: none directly; inspect dependencies; errors: ERR-585d38ad0643, ERR-25954d2b8806.
- Branches: 12: url.hostname.endsWith('.neon.tech') && !url.searchParams.has('connect_timeout').
- Returns:
```ts
url.toString()
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-3c4d09687317: retryDatabaseRead

- [backend/src/utils/databaseConnection.ts:19](../../backend/src/utils/databaseConnection.ts#L19); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Retry only recognized transient read failures with bounded 250/500ms waits; reject invalid retry count.
- Inputs: operation: () => Promise<T>; options: {
    attempts?: number;
    pause?: (milliseconds: number) => Promise<void>;
} = {}; return type: Promise<T>.
- Destination: src/config/database.ts + src/repositories/transaction.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: none resolved lexically; imported references: backend/src/utils/sessionAuth.ts:1, backend/tests/security.test.ts:1.
- Dependencies/calls: Number.isInteger, operation, isTransientDatabaseConnectionError, pause.
- DB: none directly; inspect dependencies; errors: ERR-761da0bfdbbd, ERR-092fc9504850, ERR-276aa5ea0e22.
- Branches: 24: !Number.isInteger(attempts) || attempts < 1 || attempts > 3; 29: !isTransientDatabaseConnectionError(error) || attempt + 1 >= attempts.
- Returns:
```ts
await operation()
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-07d1ff907fc3: <anonymous>

- [backend/src/utils/databaseConnection.ts:25](../../backend/src/utils/databaseConnection.ts#L25); runtime; ArrowFunction; parent: FN-3c4d09687317.
- Responsibility: Callback within retryDatabaseRead; exact calls, returns, conditions and registration recorded
- Inputs: ms; return type: inferred; return expressions below.
- Destination: src/config/database.ts + src/repositories/transaction.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-76a47d7cefbe: <anonymous>

- [backend/src/utils/databaseConnection.ts:25](../../backend/src/utils/databaseConnection.ts#L25); runtime; ArrowFunction; parent: FN-07d1ff907fc3.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: resolve; return type: inferred; return expressions below.
- Destination: src/config/database.ts + src/repositories/transaction.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: setTimeout.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-f81466fe5066: <anonymous>

- [backend/src/utils/httpError.ts:2](../../backend/src/utils/httpError.ts#L2); runtime; Constructor; parent: top-level.
- Responsibility: Callback registered at backend/src/utils/httpError.ts:2; exact body and registration context recorded
- Inputs: public readonly status: number; message: string; return type: inferred; return expressions below.
- Destination: src/errors/HttpError.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: super.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-0ab3f1874207: keepAliveInterval

- [backend/src/utils/keepAlive.ts:1](../../backend/src/utils/keepAlive.ts#L1); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Parse disabled/default/minimum-safe interval and throw for invalid values.
- Inputs: value: string | undefined; return type: number.
- Destination: src/jobs/keepAlive.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: none resolved lexically; imported references: backend/src/index.ts:18, backend/tests/backendPerformance.test.ts:6.
- Dependencies/calls: Number, Number.isSafeInteger.
- DB: none directly; inspect dependencies; errors: ERR-04194d873312.
- Branches: 2: value === undefined || value === ''; 4: !Number.isSafeInteger(interval) || (interval !== 0 && interval < 60000).
- Returns:
```ts
240000
```
```ts
interval
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-0d3599940b32: getLockoutDurationSeconds

- [backend/src/utils/progressiveLimiter.ts:22](../../backend/src/utils/progressiveLimiter.ts#L22); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Return escalating failed-attempt lockout ladder from fifth failure onward.
- Inputs: failedAttempts: number; return type: number.
- Destination: src/services/auth/rateLimit.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/utils/progressiveLimiter.ts:208; imported references: backend/tests/transactions.test.ts:5.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 23: failedAttempts < MAX_ATTEMPTS_BEFORE_LOCKOUT; 39: ladder[failedAttempts] !== undefined.
- Returns:
```ts
0
```
```ts
ladder[failedAttempts]
```
```ts
7200 + extraHours * 3600
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-3147adcbabc8: getDeviceFingerprint

- [backend/src/utils/progressiveLimiter.ts:52](../../backend/src/utils/progressiveLimiter.ts#L52); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Use client x-device-id if nonempty, otherwise hash forwarded IP/request address and user-agent.
- Inputs: req: Request; return type: string.
- Destination: src/services/auth/rateLimit.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/utils/progressiveLimiter.ts:70; imported references: none.
- Dependencies/calls: customDeviceId.trim, (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim, (req.headers["x-forwarded-for"] as string)?.split, crypto.createHash("sha256").update(`${ip}:${userAgent}`).digest("hex").substring, crypto.createHash("sha256").update(`${ip}:${userAgent}`).digest, crypto.createHash("sha256").update, crypto.createHash.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 54: customDeviceId && customDeviceId.trim().length > 0.
- Returns:
```ts
customDeviceId.trim()
```
```ts
crypto.createHash("sha256").update(`${ip}:${userAgent}`).digest("hex").substring(0, 32)
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-d0883eae2d1b: buildRateLimitKey

- [backend/src/utils/progressiveLimiter.ts:69](../../backend/src/utils/progressiveLimiter.ts#L69); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Join action and device fingerprint; identifier deliberately does not scope attempts.
- Inputs: action: string; _identifier: string; req: Request; return type: string.
- Destination: src/services/auth/rateLimit.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/utils/progressiveLimiter.ts:109, backend/src/utils/progressiveLimiter.ts:177, backend/src/utils/progressiveLimiter.ts:269; imported references: none.
- Dependencies/calls: getDeviceFingerprint.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
```ts
`${action}:${device}`
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-4df95437754b: formatTimeRemaining

- [backend/src/utils/progressiveLimiter.ts:77](../../backend/src/utils/progressiveLimiter.ts#L77); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Render remaining seconds as hour/minute/second text.
- Inputs: seconds: number; return type: string.
- Destination: src/services/auth/rateLimit.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/utils/progressiveLimiter.ts:128, backend/src/utils/progressiveLimiter.ts:232; imported references: none.
- Dependencies/calls: Math.floor, parts.push, parts.join.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 78: seconds <= 0; 85: hrs > 0; 85: hrs > 1; 86: mins > 0; 86: mins > 1; 87: secs > 0 && hrs === 0; 87: secs > 1.
- Returns:
```ts
"a few seconds"
```
```ts
parts.join(" ") || "a few seconds"
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-cd7e9d60afe5: checkRateLimit

- [backend/src/utils/progressiveLimiter.ts:103](../../backend/src/utils/progressiveLimiter.ts#L103); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Read AuthAttempt and evaluate current lock/reset window; fail open on DB errors.
- Inputs: prisma: PrismaClient; action: string; identifier: string; req: Request; return type: Promise<RateLimitCheckResult>.
- Destination: src/services/auth/rateLimit.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: none resolved lexically; imported references: backend/src/index.ts:14.
- Dependencies/calls: buildRateLimitKey, prisma.authAttempt.findUnique, Date.now, record.lockedUntil.getTime, Math.ceil, formatTimeRemaining, record.firstFailedAt.getTime, Math.max, console.log, console.error.
- DB: DB-27bed0eade07; errors: ERR-ba405700325e.
- Branches: 116: !record; 126: record.lockedUntil && record.lockedUntil.getTime() > now; 142: record.lockedUntil; 143: now - resetBaseTime > ONE_HOUR_MS.
- Returns:
```ts
{
        isLocked: false,
        remainingAttempts: MAX_ATTEMPTS_BEFORE_LOCKOUT
      }
```
```ts
{
        isLocked: true,
        remainingAttempts: 0,
        retryAfterSeconds,
        lockedUntil: record.lockedUntil,
        message: `Too many failed attempts. Access is temporarily locked. Please try again in ${timeStr}.`
      }
```
```ts
{
        isLocked: false,
        remainingAttempts: MAX_ATTEMPTS_BEFORE_LOCKOUT
      }
```
```ts
{
      isLocked: false,
      remainingAttempts: remaining
    }
```
```ts
{
      isLocked: false,
      remainingAttempts: MAX_ATTEMPTS_BEFORE_LOCKOUT
    }
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-4870e6c060c8: recordFailedAttempt

- [backend/src/utils/progressiveLimiter.ts:171](../../backend/src/utils/progressiveLimiter.ts#L171); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Serializable counter upsert, preserve active lock, reset expired window or escalate lock; fail open on write error.
- Inputs: prisma: PrismaClient; action: string; identifier: string; req: Request; return type: Promise<RateLimitCheckResult>.
- Destination: src/services/auth/rateLimit.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: none resolved lexically; imported references: backend/src/index.ts:14, backend/tests/transactions.test.ts:5.
- Dependencies/calls: buildRateLimitKey, serializable, formatTimeRemaining, console.warn, Math.max, console.log, console.error.
- DB: none directly; inspect dependencies; errors: ERR-2d0284f522ae.
- Branches: 231: lockoutSeconds > 0; 248: remaining === 1.
- Returns:
```ts
{
        isLocked: true,
        remainingAttempts: 0,
        retryAfterSeconds: lockoutSeconds,
        lockedUntil: lockedUntil || undefined,
        message: `Too many failed attempts. Access is locked for this device. Please try again in ${timeStr}.`
      }
```
```ts
{
      isLocked: false,
      remainingAttempts: remaining,
      message: `Invalid credentials. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining in this 1-hour window.`
    }
```
```ts
{
      isLocked: false,
      remainingAttempts: MAX_ATTEMPTS_BEFORE_LOCKOUT - 1,
      message: "Invalid credentials."
    }
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-8405fa95f5b5: <anonymous>

- [backend/src/utils/progressiveLimiter.ts:179](../../backend/src/utils/progressiveLimiter.ts#L179); runtime; ArrowFunction; parent: FN-4870e6c060c8.
- Responsibility: Callback within recordFailedAttempt; exact calls, returns, conditions and registration recorded
- Inputs: tx; return type: inferred; return expressions below.
- Destination: src/services/auth/rateLimit.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: tx.authAttempt.findUnique, Math.ceil, existing.lockedUntil.getTime, now.getTime, existing.firstFailedAt.getTime, getLockoutDurationSeconds, tx.authAttempt.upsert.
- DB: DB-e0aacade2b65, DB-9faa7d61b766; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 186: existing?.lockedUntil && existing.lockedUntil > now; 193: existing; 194: existing.lockedUntil; 199: isPastHour && !isCurrentlyLocked; 209: lockoutSeconds > 0.
- Returns:
```ts
{ newFailedAttempts: existing.failedAttempts,
          lockoutSeconds: Math.ceil((existing.lockedUntil.getTime() - now.getTime()) / 1000), lockedUntil: existing.lockedUntil }
```
```ts
{ newFailedAttempts, lockoutSeconds, lockedUntil }
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-6a1d1871b3f6: resetRateLimit

- [backend/src/utils/progressiveLimiter.ts:263](../../backend/src/utils/progressiveLimiter.ts#L263); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Delete matching device/action counter after successful auth; swallow reset DB errors.
- Inputs: prisma: PrismaClient; action: string; identifier: string; req: Request; return type: Promise<void>.
- Destination: src/services/auth/rateLimit.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: none resolved lexically; imported references: backend/src/index.ts:14.
- Dependencies/calls: buildRateLimitKey, prisma.authAttempt.deleteMany, console.error.
- DB: DB-a4ea8cb3a434; errors: ERR-56c5fb1b0d51.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-b99f15a302b8: parseDateRange

- [backend/src/utils/queryFilters.ts:3](../../backend/src/utils/queryFilters.ts#L3); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Validate real calendar YYYY-MM-DD values and order, convert inclusive India day range to half-open UTC interval.
- Inputs: start: unknown; end: unknown; return type: { gte?: Date; lt?: Date }.
- Destination: src/validators/queryFilters.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: none resolved lexically; imported references: backend/src/index.ts:23, backend/tests/queries.test.ts:3, backend/tests/reports.database.test.ts:6.
- Dependencies/calls: parse, endDate.getTime.
- DB: none directly; inspect dependencies; errors: ERR-15bbddeaa97c.
- Branches: 14: gte && endDate && gte > endDate; 15: gte; 15: endDate.
- Returns:
```ts
{ ...(gte ? { gte } : {}), ...(endDate ? { lt: new Date(endDate.getTime() + DAY_MS) } : {}) }
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-879d7259df68: parse

- [backend/src/utils/queryFilters.ts:4](../../backend/src/utils/queryFilters.ts#L4); runtime; FunctionDeclaration; parent: FN-b99f15a302b8.
- Responsibility: Parse optional calendar date and convert midnight Asia/Kolkata to UTC; reject invalid type/format/impossible date.
- Inputs: value: unknown; return type: Date | undefined.
- Destination: src/validators/queryFilters.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/utils/queryFilters.ts:12, backend/src/utils/queryFilters.ts:13; imported references: backend/src/index.ts:18, backend/src/index.ts:23, backend/tests/queries.test.ts:3, backend/tests/reports.database.test.ts:6.
- Dependencies/calls: /^\d{4}-\d{2}-\d{2}$/.test, Number.isFinite, utc.getTime, utc.toISOString().slice, utc.toISOString.
- DB: none directly; inspect dependencies; errors: ERR-248357b6a415, ERR-6ae416fa2564.
- Branches: 5: value === undefined || value === ''; 6: typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value); 8: !Number.isFinite(utc.getTime()) || utc.toISOString().slice(0, 10) !== value.
- Returns:
```ts
undefined
```
```ts
new Date(utc.getTime() - 330 * 60000)
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-7217a3230467: credentialStamp

- [backend/src/utils/sessionAuth.ts:6](../../backend/src/utils/sessionAuth.ts#L6); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: HMAC password hash with signing secret for token/account binding.
- Inputs: passwordHash: string; secret: string; return type: string.
- Destination: src/services/auth/. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/utils/sessionAuth.ts:10; imported references: backend/src/index.ts:16, backend/tests/security.test.ts:5.
- Dependencies/calls: crypto.createHmac('sha256', secret).update(passwordHash).digest, crypto.createHmac('sha256', secret).update, crypto.createHmac.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
```ts
crypto.createHmac('sha256', secret).update(passwordHash).digest('hex')
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-028024522bda: sessionMatches

- [backend/src/utils/sessionAuth.ts:9](../../backend/src/utils/sessionAuth.ts#L9); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Match identity/role/brand plus constant-time validated hex credential stamp.
- Inputs: payload: jwt.JwtPayload; user: SessionUser; passwordHash: string; secret: string; return type: boolean.
- Destination: src/services/auth/. Usage: Statically referenced (not proof of deployed execution).
- Callers: backend/src/utils/sessionAuth.ts:39, backend/src/utils/sessionAuth.ts:48; imported references: backend/tests/security.test.ts:5.
- Dependencies/calls: credentialStamp, /^[a-f0-9]{64}$/.test, crypto.timingSafeEqual, Buffer.from.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 11: typeof payload.credentialStamp === 'string'.
- Returns:
```ts
payload.id === user.id && payload.username === user.username && payload.role === user.role &&
        (payload.brandName || null) === (user.brandName || null) &&
        /^[a-f0-9]{64}$/.test(received) && crypto.timingSafeEqual(Buffer.from(received), Buffer.from(expected))
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-7a420d46bbee: authenticateSession

- [backend/src/utils/sessionAuth.ts:26](../../backend/src/utils/sessionAuth.ts#L26); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Verify HS256/exp and id, handle environment special admin or read current account with one retry, validate stamp and return safe identity/profile.
- Inputs: prisma: PrismaClient; token: string; secret: string; onAccountValidated?: (profile: AccountProfile) => void; return type: Promise<SessionUser | null>.
- Destination: src/services/auth/. Usage: Statically referenced (not proof of deployed execution).
- Callers: none resolved lexically; imported references: backend/src/index.ts:16, backend/tests/security.test.ts:5.
- Dependencies/calls: jwt.verify, Number.isInteger, sessionMatches, retryDatabaseRead, onAccountValidated.
- DB: none directly; inspect dependencies; errors: ERR-fe382777d0bb.
- Branches: 31: typeof decoded === 'string' || !Number.isInteger(decoded.id) || typeof decoded.exp !== 'number'; 34: payload.id === -1; 37: !password || !username || password === 'REMOVED'; 39: sessionMatches(payload, user, password, secret); 41: payload.id <= 0; 46: !row; 47: row.brandName; 48: !sessionMatches(payload, user, row.password, secret); 49: onAccountValidated.
- Returns:
```ts
null
```
```ts
null
```
```ts
null
```
```ts
sessionMatches(payload, user, password, secret) ? user : null
```
```ts
null
```
```ts
null
```
```ts
null
```
```ts
user
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-018604397075: <anonymous>

- [backend/src/utils/sessionAuth.ts:42](../../backend/src/utils/sessionAuth.ts#L42); runtime; ArrowFunction; parent: FN-7a420d46bbee.
- Responsibility: Callback within authenticateSession; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: src/services/auth/. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.user.findUnique.
- DB: DB-fb6c91691d5f; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-c0135c45879c: serializable

- [backend/src/utils/transaction.ts:2](../../backend/src/utils/transaction.ts#L2); runtime; FunctionDeclaration; parent: top-level.
- Responsibility: Own Serializable Prisma callback transaction, retry only P2034 with strict three-attempt cap and fixed wait/timeout limits.
- Inputs: prisma: PrismaClient; operation: (tx: Prisma.TransactionClient) => Promise<T>; return type: Promise<T>.
- Destination: src/config/database.ts + src/repositories/transaction.ts. Usage: Statically referenced (not proof of deployed execution).
- Callers: none resolved lexically; imported references: backend/src/index.ts:20, backend/src/services/interactions.ts:2, backend/src/utils/progressiveLimiter.ts:4, backend/tests/transactions.test.ts:3.
- Dependencies/calls: prisma.$transaction.
- DB: DB-7d327307f0aa; errors: ERR-259c137b4cba, ERR-c835c7c353f8.
- Branches: 11: error.code !== 'P2034' || attempt >= 2.
- Returns:
```ts
await prisma.$transaction(operation, {
                isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
                maxWait: 5000,
                timeout: 10000
            })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-4eb2859f9799: <anonymous>

- [backend/src/utils/transaction.ts:12](../../backend/src/utils/transaction.ts#L12); runtime; ArrowFunction; parent: FN-c0135c45879c.
- Responsibility: Callback within serializable; exact calls, returns, conditions and registration recorded
- Inputs: resolve; return type: inferred; return expressions below.
- Destination: src/config/database.ts + src/repositories/transaction.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: setTimeout.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-3079b1ec04ff: <anonymous>

- [backend/tests/backendPerformance.test.ts:8](../../backend/tests/backendPerformance.test.ts#L8); test; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/tests/backendPerformance.test.ts:8; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: bcrypt.hash, verifyHostCredential, assertHostCredentialUnchanged, assert.rejects.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-c13f06a10111: <anonymous>

- [backend/tests/backendPerformance.test.ts:11](../../backend/tests/backendPerformance.test.ts#L11); test; ArrowFunction; parent: FN-3079b1ec04ff.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-6f0e95d0f15a: <anonymous>

- [backend/tests/backendPerformance.test.ts:14](../../backend/tests/backendPerformance.test.ts#L14); test; ArrowFunction; parent: FN-3079b1ec04ff.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: error: any; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-facc1814765a: <anonymous>

- [backend/tests/backendPerformance.test.ts:16](../../backend/tests/backendPerformance.test.ts#L16); test; ArrowFunction; parent: FN-3079b1ec04ff.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: error: any; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-0187bfeb0133: <anonymous>

- [backend/tests/backendPerformance.test.ts:17](../../backend/tests/backendPerformance.test.ts#L17); test; ArrowFunction; parent: FN-3079b1ec04ff.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: error: any; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-01b0050f0443: <anonymous>

- [backend/tests/backendPerformance.test.ts:19](../../backend/tests/backendPerformance.test.ts#L19); test; ArrowFunction; parent: FN-3079b1ec04ff.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: error: any; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-65f174ab32ab: <anonymous>

- [backend/tests/backendPerformance.test.ts:21](../../backend/tests/backendPerformance.test.ts#L21); test; ArrowFunction; parent: FN-3079b1ec04ff.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: error: any; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-c1cf74df4dca: <anonymous>

- [backend/tests/backendPerformance.test.ts:23](../../backend/tests/backendPerformance.test.ts#L23); test; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/tests/backendPerformance.test.ts:23; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: assert.equal, keepAliveInterval, assert.throws.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-a5f379a9aa00: <anonymous>

- [backend/tests/backendPerformance.test.ts:27](../../backend/tests/backendPerformance.test.ts#L27); test; ArrowFunction; parent: FN-c1cf74df4dca.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: keepAliveInterval.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-000390fec4d7: <anonymous>

- [backend/tests/backendPerformance.test.ts:31](../../backend/tests/backendPerformance.test.ts#L31); test; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/tests/backendPerformance.test.ts:31; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: customerHistory, assert.deepEqual, assert.equal.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-ac6b4944326d: <anonymous>

- [backend/tests/backendPerformance.test.ts:34](../../backend/tests/backendPerformance.test.ts#L34); test; ArrowFunction; parent: FN-000390fec4d7.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-51cb9a24bfaf: <anonymous>

- [backend/tests/backendPerformance.test.ts:35](../../backend/tests/backendPerformance.test.ts#L35); test; ArrowFunction; parent: FN-000390fec4d7.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: args: any; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
```ts
[{ id: 8 }, { id: 7 }, { id: 6 }]
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-99772483c4b4: <anonymous>

- [backend/tests/backendPerformance.test.ts:36](../../backend/tests/backendPerformance.test.ts#L36); test; ArrowFunction; parent: FN-000390fec4d7.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: args: any; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
```ts
[{ id: 5 }]
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-210e9f3073c3: <anonymous>

- [backend/tests/backendPerformance.test.ts:46](../../backend/tests/backendPerformance.test.ts#L46); test; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/tests/backendPerformance.test.ts:46; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: assert.rejects, customerHistory, assert.equal.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-f51926e53ee8: <anonymous>

- [backend/tests/backendPerformance.test.ts:48](../../backend/tests/backendPerformance.test.ts#L48); test; ArrowFunction; parent: FN-210e9f3073c3.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: ERR-e441fdb8bf4f.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-8fa7285c7d09: <anonymous>

- [backend/tests/backendPerformance.test.ts:50](../../backend/tests/backendPerformance.test.ts#L50); test; ArrowFunction; parent: FN-210e9f3073c3.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: error: any; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-c816f84432aa: <anonymous>

- [backend/tests/backendPerformance.test.ts:53](../../backend/tests/backendPerformance.test.ts#L53); test; ArrowFunction; parent: FN-210e9f3073c3.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-096e45864315: <anonymous>

- [backend/tests/backendPerformance.test.ts:53](../../backend/tests/backendPerformance.test.ts#L53); test; ArrowFunction; parent: FN-210e9f3073c3.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: args: any; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
```ts
[]
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-866d3bb86809: <anonymous>

- [backend/tests/backendPerformance.test.ts:53](../../backend/tests/backendPerformance.test.ts#L53); test; ArrowFunction; parent: FN-210e9f3073c3.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-f41fda309453: <anonymous>

- [backend/tests/backendPerformance.test.ts:56](../../backend/tests/backendPerformance.test.ts#L56); test; ArrowFunction; parent: FN-210e9f3073c3.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-c94fb804db76: <anonymous>

- [backend/tests/backendPerformance.test.ts:57](../../backend/tests/backendPerformance.test.ts#L57); test; ArrowFunction; parent: FN-210e9f3073c3.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: error: any; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-d6b7d733158d: <anonymous>

- [backend/tests/backendPerformance.test.ts:60](../../backend/tests/backendPerformance.test.ts#L60); test; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/tests/backendPerformance.test.ts:60; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: customerHistory, assert.deepEqual, assert.equal.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-6f30f56ed01f: <anonymous>

- [backend/tests/backendPerformance.test.ts:63](../../backend/tests/backendPerformance.test.ts#L63); test; ArrowFunction; parent: FN-d6b7d733158d.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-9a02fc7a1f17: <anonymous>

- [backend/tests/backendPerformance.test.ts:64](../../backend/tests/backendPerformance.test.ts#L64); test; ArrowFunction; parent: FN-d6b7d733158d.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: ERR-05bd3d745a87.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-7f452c6282e0: <anonymous>

- [backend/tests/backendPerformance.test.ts:65](../../backend/tests/backendPerformance.test.ts#L65); test; ArrowFunction; parent: FN-d6b7d733158d.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/backendPerformance.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
```ts
[]
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-b220ea78d35c: <anonymous>

- [backend/tests/queries.test.ts:5](../../backend/tests/queries.test.ts#L5); test; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/tests/queries.test.ts:5; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/queries.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseDateRange, assert.equal, range.gte!.toISOString, range.lt!.toISOString, assert.deepEqual, parseDateRange(undefined, '2024-02-29').lt!.toISOString.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-c23833c46ebf: <anonymous>

- [backend/tests/queries.test.ts:12](../../backend/tests/queries.test.ts#L12); test; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/tests/queries.test.ts:12; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/queries.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: assert.throws.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-50fe9c15bd2a: <anonymous>

- [backend/tests/queries.test.ts:14](../../backend/tests/queries.test.ts#L14); test; ArrowFunction; parent: FN-c23833c46ebf.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/queries.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseDateRange.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-2b2fba918900: <anonymous>

- [backend/tests/queries.test.ts:17](../../backend/tests/queries.test.ts#L17); test; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/tests/queries.test.ts:17; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/queries.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: parseDateRange, salesEntriesQuery, assert.deepEqual, assert.equal, sales.sql.includes, engineerAnalyticsQuery.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-c2731dd55e42: <anonymous>

- [backend/tests/reports.database.test.ts:8](../../backend/tests/reports.database.test.ts#L8); test; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/tests/reports.database.test.ts:8; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/reports.database.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: prisma.$transaction, prisma.$disconnect.
- DB: DB-09e9cf0b392e, DB-4741e8d42678; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-277d4626e322: <anonymous>

- [backend/tests/reports.database.test.ts:11](../../backend/tests/reports.database.test.ts#L11); test; ArrowFunction; parent: FN-c2731dd55e42.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: tx; return type: inferred; return expressions below.
- Destination: tests/reports.database.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: tx.$executeRaw, Promise.all, tx.salesEntry.count, tx.call.count, assert.ok, tx.$queryRaw, engineerAnalyticsQuery, tx.call.findMany, calls.filter, completed.filter, timed.reduce, assert.equal, Math.abs, salesEntriesQuery, tx.salesLog.findMany, logs.filter, row.lastLoggedAt?.getTime, logs[0]?.loggedAt.getTime, row.lastVisitDate?.getTime, logs.find(l => l.logType === 'VISIT')?.loggedAt.getTime, logs.find, row.lastCallDate?.getTime, logs.find(l => l.logType === 'CALL')?.loggedAt.getTime, parseDateRange.
- DB: DB-3e2f42548943, DB-cd0f418a10cf, DB-b7e64e15d4a4, DB-4fd94e92e551, DB-11063152b93f, DB-c44863f4502d, DB-4107f82c3761, DB-c68f124f5392, DB-5fa88d196765; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: 21: timed.length.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-4c6a39d1b3bc: <anonymous>

- [backend/tests/reports.database.test.ts:19](../../backend/tests/reports.database.test.ts#L19); test; ArrowFunction; parent: FN-277d4626e322.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: c; return type: inferred; return expressions below.
- Destination: tests/reports.database.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-e64a135ea632: <anonymous>

- [backend/tests/reports.database.test.ts:20](../../backend/tests/reports.database.test.ts#L20); test; ArrowFunction; parent: FN-277d4626e322.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: c; return type: inferred; return expressions below.
- Destination: tests/reports.database.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-a8f63ef45fa3: <anonymous>

- [backend/tests/reports.database.test.ts:21](../../backend/tests/reports.database.test.ts#L21); test; ArrowFunction; parent: FN-277d4626e322.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: sum; c; return type: inferred; return expressions below.
- Destination: tests/reports.database.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: c.completedAt!.getTime, c.assignedAt!.getTime.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-f811d428d4ed: <anonymous>

- [backend/tests/reports.database.test.ts:30](../../backend/tests/reports.database.test.ts#L30); test; ArrowFunction; parent: FN-277d4626e322.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: l; return type: inferred; return expressions below.
- Destination: tests/reports.database.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-68e5270ec29f: <anonymous>

- [backend/tests/reports.database.test.ts:31](../../backend/tests/reports.database.test.ts#L31); test; ArrowFunction; parent: FN-277d4626e322.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: l; return type: inferred; return expressions below.
- Destination: tests/reports.database.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-dbdfaaa1871e: <anonymous>

- [backend/tests/reports.database.test.ts:34](../../backend/tests/reports.database.test.ts#L34); test; ArrowFunction; parent: FN-277d4626e322.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: l; return type: inferred; return expressions below.
- Destination: tests/reports.database.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-2286f2f0d9d3: <anonymous>

- [backend/tests/reports.database.test.ts:35](../../backend/tests/reports.database.test.ts#L35); test; ArrowFunction; parent: FN-277d4626e322.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: l; return type: inferred; return expressions below.
- Destination: tests/reports.database.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-24410c389182: <anonymous>

- [backend/tests/security.test.ts:11](../../backend/tests/security.test.ts#L11); test; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/tests/security.test.ts:11; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/security.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: assert.equal, sessionMatches, String.fromCharCode(233).repeat, String.fromCharCode.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-d181cdb737c9: <anonymous>

- [backend/tests/security.test.ts:20](../../backend/tests/security.test.ts#L20); test; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/tests/security.test.ts:20; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/security.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: jwt.sign, assert.equal, authenticateSession.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-b49aef3e32c6: <anonymous>

- [backend/tests/security.test.ts:21](../../backend/tests/security.test.ts#L21); test; ArrowFunction; parent: FN-d181cdb737c9.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/security.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: ERR-127cb848be45.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-8aef4db4ef68: <anonymous>

- [backend/tests/security.test.ts:26](../../backend/tests/security.test.ts#L26); test; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/tests/security.test.ts:26; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/security.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: jwt.sign, assert.deepEqual, authenticateSession, assert.equal.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-e9f29d075805: <anonymous>

- [backend/tests/security.test.ts:29](../../backend/tests/security.test.ts#L29); test; ArrowFunction; parent: FN-8aef4db4ef68.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/security.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-6fda6ce7e336: <anonymous>

- [backend/tests/security.test.ts:34](../../backend/tests/security.test.ts#L34); test; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/tests/security.test.ts:34; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/security.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: assert.equal, canReceiveEvent, canCancelOrder, assert.deepEqual, orderScope.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-a9d038949da1: <anonymous>

- [backend/tests/security.test.ts:49](../../backend/tests/security.test.ts#L49); test; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/tests/security.test.ts:49; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/security.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: assert.equal, canReceiveEvent.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-a0d8f8db23fe: <anonymous>

- [backend/tests/security.test.ts:60](../../backend/tests/security.test.ts#L60); test; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/tests/security.test.ts:60; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/security.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: jwt.sign, assert.deepEqual, authenticateSession, assert.equal, Object.prototype.hasOwnProperty.call.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-190f290483a9: <anonymous>

- [backend/tests/security.test.ts:64](../../backend/tests/security.test.ts#L64); test; ArrowFunction; parent: FN-a0d8f8db23fe.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/security.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
```ts
row
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-fcd3f171c15e: <anonymous>

- [backend/tests/security.test.ts:66](../../backend/tests/security.test.ts#L66); test; ArrowFunction; parent: FN-a0d8f8db23fe.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: value; return type: inferred; return expressions below.
- Destination: tests/security.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-3af558c854e7: <anonymous>

- [backend/tests/security.test.ts:72](../../backend/tests/security.test.ts#L72); test; ArrowFunction; parent: FN-a0d8f8db23fe.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/security.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-6246c5ac9522: <anonymous>

- [backend/tests/security.test.ts:77](../../backend/tests/security.test.ts#L77); test; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/tests/security.test.ts:77; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/security.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: databaseConnectionUrl, assert.equal, url.searchParams.get, new URL(databaseConnectionUrl('[REDACTED_CONNECTION_URL]')).searchParams.get, new URL(databaseConnectionUrl('[REDACTED_CONNECTION_URL]')).searchParams.has.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-f0f1bc3e4f70: <anonymous>

- [backend/tests/security.test.ts:85](../../backend/tests/security.test.ts#L85); test; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/tests/security.test.ts:85; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/security.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: assert.equal, retryDatabaseRead, assert.deepEqual, assert.rejects.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-551a5276831a: <anonymous>

- [backend/tests/security.test.ts:87](../../backend/tests/security.test.ts#L87); test; ArrowFunction; parent: FN-f0f1bc3e4f70.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/security.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: ERR-38f338b2e54e.
- Branches: 88: ++attempts < 3.
- Returns:
```ts
'connected'
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-32037c850465: <anonymous>

- [backend/tests/security.test.ts:90](../../backend/tests/security.test.ts#L90); test; ArrowFunction; parent: FN-f0f1bc3e4f70.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: ms; return type: inferred; return expressions below.
- Destination: tests/security.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: delays.push.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-af773e03a71d: <anonymous>

- [backend/tests/security.test.ts:93](../../backend/tests/security.test.ts#L93); test; ArrowFunction; parent: FN-f0f1bc3e4f70.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/security.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: ERR-04955a1980c4.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-7ae550f90ffe: <anonymous>

- [backend/tests/security.test.ts:93](../../backend/tests/security.test.ts#L93); test; ArrowFunction; parent: FN-f0f1bc3e4f70.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/security.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-01fd7805c066: <anonymous>

- [backend/tests/security.test.ts:97](../../backend/tests/security.test.ts#L97); test; ArrowFunction; parent: FN-f0f1bc3e4f70.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/security.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: ERR-310eb88b310d.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-c5f2b00d1527: <anonymous>

- [backend/tests/security.test.ts:97](../../backend/tests/security.test.ts#L97); test; ArrowFunction; parent: FN-f0f1bc3e4f70.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/security.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-18626c1ee29e: <anonymous>

- [backend/tests/security.test.ts:101](../../backend/tests/security.test.ts#L101); test; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/tests/security.test.ts:101; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/security.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: jwt.sign, assert.deepEqual, authenticateSession, assert.equal.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-cbcffb4f3990: <anonymous>

- [backend/tests/security.test.ts:104](../../backend/tests/security.test.ts#L104); test; ArrowFunction; parent: FN-18626c1ee29e.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/security.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: ERR-c24b0302b32a.
- Branches: 105: ++reads === 1.
- Returns:
```ts
{ ...user, password: hash, brandName: null }
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-b488a00a4271: <anonymous>

- [backend/tests/security.test.ts:110](../../backend/tests/security.test.ts#L110); test; ArrowFunction; parent: FN-18626c1ee29e.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/security.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-26133bc70e6c: <anonymous>

- [backend/tests/transactions.test.ts:6](../../backend/tests/transactions.test.ts#L6); test; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/tests/transactions.test.ts:6; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/transactions.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: assert.equal, serializable, assert.rejects.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-593960ffcc3e: <anonymous>

- [backend/tests/transactions.test.ts:8](../../backend/tests/transactions.test.ts#L8); test; ArrowFunction; parent: FN-26133bc70e6c.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: operation: any; options: any; return type: inferred; return expressions below.
- Destination: tests/transactions.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: assert.equal, operation.
- DB: none directly; inspect dependencies; errors: ERR-3f2364b6f9d4.
- Branches: 10: ++attempts < 3.
- Returns:
```ts
operation({ value: 42 })
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-12852b9492a6: <anonymous>

- [backend/tests/transactions.test.ts:13](../../backend/tests/transactions.test.ts#L13); test; ArrowFunction; parent: FN-26133bc70e6c.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: tx: any; return type: inferred; return expressions below.
- Destination: tests/transactions.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-00f3aa670ee2: <anonymous>

- [backend/tests/transactions.test.ts:16](../../backend/tests/transactions.test.ts#L16); test; ArrowFunction; parent: FN-26133bc70e6c.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/transactions.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: ERR-660dec335db5.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-ef944a4c5d28: <anonymous>

- [backend/tests/transactions.test.ts:17](../../backend/tests/transactions.test.ts#L17); test; ArrowFunction; parent: FN-26133bc70e6c.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/transactions.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-2afc482034e8: <anonymous>

- [backend/tests/transactions.test.ts:20](../../backend/tests/transactions.test.ts#L20); test; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/tests/transactions.test.ts:20; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/transactions.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: assert.rejects, serializable, assert.equal.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-1d7ad8cc5091: <anonymous>

- [backend/tests/transactions.test.ts:23](../../backend/tests/transactions.test.ts#L23); test; ArrowFunction; parent: FN-2afc482034e8.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/transactions.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: ERR-cf4e2874f418.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-01f37c60ba6d: <anonymous>

- [backend/tests/transactions.test.ts:24](../../backend/tests/transactions.test.ts#L24); test; ArrowFunction; parent: FN-2afc482034e8.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/transactions.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-fcacfbd1d80b: <anonymous>

- [backend/tests/transactions.test.ts:24](../../backend/tests/transactions.test.ts#L24); test; ArrowFunction; parent: FN-2afc482034e8.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: e; return type: inferred; return expressions below.
- Destination: tests/transactions.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-282260a17ca5: <anonymous>

- [backend/tests/transactions.test.ts:27](../../backend/tests/transactions.test.ts#L27); test; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/tests/transactions.test.ts:27; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/transactions.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: assert.deepEqual, createCallWithCustomer, createServiceWithCustomer.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-ec3628067ef0: <anonymous>

- [backend/tests/transactions.test.ts:31](../../backend/tests/transactions.test.ts#L31); test; ArrowFunction; parent: FN-282260a17ca5.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: args: any; return type: inferred; return expressions below.
- Destination: tests/transactions.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: assert.deepEqual, operations.push.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
```ts
{ id: 9 }
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-2254e6977acf: <anonymous>

- [backend/tests/transactions.test.ts:32](../../backend/tests/transactions.test.ts#L32); test; ArrowFunction; parent: FN-282260a17ca5.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: args: any; return type: inferred; return expressions below.
- Destination: tests/transactions.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: assert.equal, operations.push.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-1a2e89037c6a: <anonymous>

- [backend/tests/transactions.test.ts:34](../../backend/tests/transactions.test.ts#L34); test; ArrowFunction; parent: FN-282260a17ca5.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: args: any; return type: inferred; return expressions below.
- Destination: tests/transactions.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: assert.equal, operations.push.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
```ts
{ id: 11 }
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-42b63c7ff305: <anonymous>

- [backend/tests/transactions.test.ts:35](../../backend/tests/transactions.test.ts#L35); test; ArrowFunction; parent: FN-282260a17ca5.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: args: any; return type: inferred; return expressions below.
- Destination: tests/transactions.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: assert.equal, operations.push.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
```ts
{ id: 12 }
```
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-ecd7e26f6b4a: <anonymous>

- [backend/tests/transactions.test.ts:37](../../backend/tests/transactions.test.ts#L37); test; ArrowFunction; parent: FN-282260a17ca5.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: operation: any; return type: inferred; return expressions below.
- Destination: tests/transactions.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: operation.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-b6a7067c864f: <anonymous>

- [backend/tests/transactions.test.ts:42](../../backend/tests/transactions.test.ts#L42); test; ArrowFunction; parent: top-level.
- Responsibility: Callback registered at backend/tests/transactions.test.ts:42; exact body and registration context recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/transactions.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: Date.now, recordFailedAttempt, assert.equal, getLockoutDurationSeconds.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-19284caf17c5: <anonymous>

- [backend/tests/transactions.test.ts:44](../../backend/tests/transactions.test.ts#L44); test; ArrowFunction; parent: FN-b6a7067c864f.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: operation: any; return type: inferred; return expressions below.
- Destination: tests/transactions.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: operation.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-785ef3729394: <anonymous>

- [backend/tests/transactions.test.ts:45](../../backend/tests/transactions.test.ts#L45); test; ArrowFunction; parent: FN-19284caf17c5.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/transactions.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: no direct catch/throw; HTTP responses may encode errors.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

## FN-d0ba8aa95540: <anonymous>

- [backend/tests/transactions.test.ts:46](../../backend/tests/transactions.test.ts#L46); test; ArrowFunction; parent: FN-19284caf17c5.
- Responsibility: Callback within <anonymous>; exact calls, returns, conditions and registration recorded
- Inputs: none; return type: inferred; return expressions below.
- Destination: tests/transactions.test.ts. Usage: Callback; inspect enclosing registration.
- Callers: none resolved lexically; imported references: none.
- Dependencies/calls: none.
- DB: none directly; inspect dependencies; errors: ERR-0cd23eac4b6a.
- Branches: none.
- Returns:
No explicit return; falls through or throws.
- Side effects:
No classified direct effect; inspect DB/dependency records.

<!-- artifact supplement -->
## Generated implementation variants

The canonical src and npm-start dist/index.js each register 114 route pairs. A separately invocable legacy dist/src/index.js registers nine routes, including **two additional route pairs** (116 across all variants). It does not run via current npm start; deployment use is unverified. Do not merge its insecure auth/response behavior into the canonical baseline. All 239 generated function bodies and 218 generated database sites are recorded separately in baseline.json.artifactInventory to avoid duplicate source counts. Generated source-map JSON embeds historical source; maps are hashed artifacts, not independent executing implementations.

| ID | Function | Source | Inputs | Proposed destination |
|---|---|---|---|---|
| AGFN-f098dc3ecd1a | withRetry | [backend/dist/index.js:40](../../backend/dist/index.js#L40) | operation; maxRetries = 3 | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-7a4bdd640a16 | <anonymous> | [backend/dist/index.js:51](../../backend/dist/index.js#L51) | resolve | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-43275d43924f | startKeepAlive | [backend/dist/index.js:61](../../backend/dist/index.js#L61) |  | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-e3bd28e66cd1 | <anonymous> | [backend/dist/index.js:68](../../backend/dist/index.js#L68) |  | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-05e4a265e8c6 | <anonymous> | [backend/dist/index.js:73](../../backend/dist/index.js#L73) |  | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-b9839344abf5 | <anonymous> | [backend/dist/index.js:163](../../backend/dist/index.js#L163) | _req; res; next | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-ba562d75c11b | <anonymous> | [backend/dist/index.js:168](../../backend/dist/index.js#L168) | origin; callback | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-b0299bd9e8da | cleanExpiredOTPs | [backend/dist/index.js:199](../../backend/dist/index.js#L199) |  | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-20d2577bf9fa | cleanExpiredUsedTokens | [backend/dist/index.js:208](../../backend/dist/index.js#L208) |  | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-fe60ab06794b | generateOTP | [backend/dist/index.js:231](../../backend/dist/index.js#L231) |  | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-5f6dc756cfe8 | sendOTPEmail | [backend/dist/index.js:235](../../backend/dist/index.js#L235) | email; otp | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-345ccadf89a0 | sendDeletionNotificationEmail | [backend/dist/index.js:264](../../backend/dist/index.js#L264) | hostEmails; deletedByName; deletedAt; callCount | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-f1b8b4305020 | sendServiceDeletionNotificationEmail | [backend/dist/index.js:295](../../backend/dist/index.js#L295) | hostEmails; deletedByName; deletedAt; serviceCount | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-55ad1649cf7b | capitalize | [backend/dist/index.js:325](../../backend/dist/index.js#L325) | s | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-1260db047ad9 | signToken | [backend/dist/index.js:326](../../backend/dist/index.js#L326) | payload | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-4cb1a02e86a0 | cleanupOldNotifications | [backend/dist/index.js:330](../../backend/dist/index.js#L330) |  | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-fb0149c5e09a | <anonymous> | [backend/dist/index.js:347](../../backend/dist/index.js#L347) |  | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-6b814aa98a8a | emitToAll | [backend/dist/index.js:354](../../backend/dist/index.js#L354) | event; data | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-01379201b800 | revokeSockets | [backend/dist/index.js:367](../../backend/dist/index.js#L367) | userId | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-cd5dd558280c | authMiddleware | [backend/dist/index.js:371](../../backend/dist/index.js#L371) | req; res; next | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-6101313de970 | <anonymous> | [backend/dist/index.js:377](../../backend/dist/index.js#L377) | profile | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-5c6baaf1b677 | requireRole | [backend/dist/index.js:390](../../backend/dist/index.js#L390) | roles | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-d5f1c0bb8500 | <anonymous> | [backend/dist/index.js:391](../../backend/dist/index.js#L391) | req; res; next | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-5b26a6f0b2aa | initializeDatabase | [backend/dist/index.js:408](../../backend/dist/index.js#L408) |  | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-3b3203383231 | <anonymous> | [backend/dist/index.js:410](../../backend/dist/index.js#L410) |  | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-94e4f86edd1d | <anonymous> | [backend/dist/index.js:413](../../backend/dist/index.js#L413) |  | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-5310fbff8c98 | <anonymous> | [backend/dist/index.js:425](../../backend/dist/index.js#L425) | _req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-f76a5ed580e2 | <anonymous> | [backend/dist/index.js:427](../../backend/dist/index.js#L427) | _req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-527cd2f8911e | <anonymous> | [backend/dist/index.js:430](../../backend/dist/index.js#L430) |  | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-b0301b24e73e | <anonymous> | [backend/dist/index.js:450](../../backend/dist/index.js#L450) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-3b6c2465b9a1 | <anonymous> | [backend/dist/index.js:462](../../backend/dist/index.js#L462) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-42a682aa8761 | <anonymous> | [backend/dist/index.js:478](../../backend/dist/index.js#L478) |  | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-c4443acaa986 | <anonymous> | [backend/dist/index.js:538](../../backend/dist/index.js#L538) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-04fff0ade74a | <anonymous> | [backend/dist/index.js:544](../../backend/dist/index.js#L544) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-a416294883ac | <anonymous> | [backend/dist/index.js:593](../../backend/dist/index.js#L593) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-f8c48ae8c840 | <anonymous> | [backend/dist/index.js:642](../../backend/dist/index.js#L642) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-efc8be5a3c2e | <anonymous> | [backend/dist/index.js:674](../../backend/dist/index.js#L674) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-f0b55790ce8d | <anonymous> | [backend/dist/index.js:724](../../backend/dist/index.js#L724) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-f4bb89321461 | <anonymous> | [backend/dist/index.js:766](../../backend/dist/index.js#L766) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-fae2c16d9b08 | <anonymous> | [backend/dist/index.js:802](../../backend/dist/index.js#L802) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-eea0346f7b71 | <anonymous> | [backend/dist/index.js:845](../../backend/dist/index.js#L845) | _; reject | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-f2e7a37561fa | <anonymous> | [backend/dist/index.js:845](../../backend/dist/index.js#L845) |  | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-3eec5d636f21 | <anonymous> | [backend/dist/index.js:869](../../backend/dist/index.js#L869) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-92ab550bc58b | <anonymous> | [backend/dist/index.js:919](../../backend/dist/index.js#L919) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-eee7879e425b | <anonymous> | [backend/dist/index.js:975](../../backend/dist/index.js#L975) | _req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-c992ed746cfa | <anonymous> | [backend/dist/index.js:987](../../backend/dist/index.js#L987) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-774a9e43839a | <anonymous> | [backend/dist/index.js:1029](../../backend/dist/index.js#L1029) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-6935753b8d30 | <anonymous> | [backend/dist/index.js:1098](../../backend/dist/index.js#L1098) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-9dc2331451aa | <anonymous> | [backend/dist/index.js:1103](../../backend/dist/index.js#L1103) | tx | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-f05b16800ab2 | <anonymous> | [backend/dist/index.js:1138](../../backend/dist/index.js#L1138) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-58b003b8f317 | <anonymous> | [backend/dist/index.js:1162](../../backend/dist/index.js#L1162) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-4b945c53a9e2 | <anonymous> | [backend/dist/index.js:1189](../../backend/dist/index.js#L1189) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-4912ff940915 | <anonymous> | [backend/dist/index.js:1226](../../backend/dist/index.js#L1226) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-727963978964 | <anonymous> | [backend/dist/index.js:1259](../../backend/dist/index.js#L1259) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-0341d3030931 | <anonymous> | [backend/dist/index.js:1294](../../backend/dist/index.js#L1294) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-5f082d2080a3 | <anonymous> | [backend/dist/index.js:1342](../../backend/dist/index.js#L1342) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-76288e386f82 | <anonymous> | [backend/dist/index.js:1362](../../backend/dist/index.js#L1362) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-2395f60e6538 | <anonymous> | [backend/dist/index.js:1392](../../backend/dist/index.js#L1392) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-4b6b27cc9113 | <anonymous> | [backend/dist/index.js:1424](../../backend/dist/index.js#L1424) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-0056d9a15630 | <anonymous> | [backend/dist/index.js:1455](../../backend/dist/index.js#L1455) | admin | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-75f8f3e6d60a | <anonymous> | [backend/dist/index.js:1468](../../backend/dist/index.js#L1468) | userId | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-1e42bc61c095 | <anonymous> | [backend/dist/index.js:1476](../../backend/dist/index.js#L1476) | notification | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-0ed7a17c9fad | <anonymous> | [backend/dist/index.js:1493](../../backend/dist/index.js#L1493) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-20f45af52f50 | <anonymous> | [backend/dist/index.js:1504](../../backend/dist/index.js#L1504) | _req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-1b24d5fb47be | <anonymous> | [backend/dist/index.js:1513](../../backend/dist/index.js#L1513) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-ea0c28de12af | <anonymous> | [backend/dist/index.js:1527](../../backend/dist/index.js#L1527) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-677e3488815f | <anonymous> | [backend/dist/index.js:1541](../../backend/dist/index.js#L1541) | _req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-f7555ae51a4d | <anonymous> | [backend/dist/index.js:1566](../../backend/dist/index.js#L1566) | _req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-5e6e51af7245 | <anonymous> | [backend/dist/index.js:1589](../../backend/dist/index.js#L1589) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-8f4f6f9c777e | <anonymous> | [backend/dist/index.js:1623](../../backend/dist/index.js#L1623) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-b6aefd645106 | <anonymous> | [backend/dist/index.js:1634](../../backend/dist/index.js#L1634) | row | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-92d8360852a6 | <anonymous> | [backend/dist/index.js:1645](../../backend/dist/index.js#L1645) | _req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-b1bd85305d06 | <anonymous> | [backend/dist/index.js:1658](../../backend/dist/index.js#L1658) | _req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-45569c45fbf7 | <anonymous> | [backend/dist/index.js:1671](../../backend/dist/index.js#L1671) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-dd31e0195fe5 | <anonymous> | [backend/dist/index.js:1710](../../backend/dist/index.js#L1710) | c | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-4dac87be1183 | <anonymous> | [backend/dist/index.js:1731](../../backend/dist/index.js#L1731) | host | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-fb9b5c4185f5 | <anonymous> | [backend/dist/index.js:1743](../../backend/dist/index.js#L1743) | c | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-d7e295893dd9 | <anonymous> | [backend/dist/index.js:1746](../../backend/dist/index.js#L1746) | h | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-e986af4f673c | <anonymous> | [backend/dist/index.js:1761](../../backend/dist/index.js#L1761) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-83f35ce4938d | <anonymous> | [backend/dist/index.js:1778](../../backend/dist/index.js#L1778) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-990c3ed6479a | <anonymous> | [backend/dist/index.js:1796](../../backend/dist/index.js#L1796) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-bfab7ee82a4f | <anonymous> | [backend/dist/index.js:1819](../../backend/dist/index.js#L1819) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-570f2a10886d | <anonymous> | [backend/dist/index.js:1842](../../backend/dist/index.js#L1842) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-51bd78201a2d | <anonymous> | [backend/dist/index.js:1868](../../backend/dist/index.js#L1868) | _req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-173ff56c5d7b | <anonymous> | [backend/dist/index.js:1880](../../backend/dist/index.js#L1880) | _req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-5e3410737d57 | <anonymous> | [backend/dist/index.js:1892](../../backend/dist/index.js#L1892) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-de13a9683c89 | <anonymous> | [backend/dist/index.js:1927](../../backend/dist/index.js#L1927) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-86d49ef26f79 | <anonymous> | [backend/dist/index.js:1948](../../backend/dist/index.js#L1948) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-1895b7179b88 | <anonymous> | [backend/dist/index.js:1968](../../backend/dist/index.js#L1968) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-e8aea4f0b792 | <anonymous> | [backend/dist/index.js:1986](../../backend/dist/index.js#L1986) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-13566cd8aa6a | <anonymous> | [backend/dist/index.js:2004](../../backend/dist/index.js#L2004) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-a6fddaea197e | <anonymous> | [backend/dist/index.js:2054](../../backend/dist/index.js#L2054) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-f6634e5c595f | <anonymous> | [backend/dist/index.js:2079](../../backend/dist/index.js#L2079) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-16bd8a42d4c6 | <anonymous> | [backend/dist/index.js:2094](../../backend/dist/index.js#L2094) | _req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-d707f3bb1358 | <anonymous> | [backend/dist/index.js:2106](../../backend/dist/index.js#L2106) | _req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-f95ccef4e96f | <anonymous> | [backend/dist/index.js:2118](../../backend/dist/index.js#L2118) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-f91cff718d87 | <anonymous> | [backend/dist/index.js:2153](../../backend/dist/index.js#L2153) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-2b120f387478 | <anonymous> | [backend/dist/index.js:2174](../../backend/dist/index.js#L2174) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-545bfe71a116 | <anonymous> | [backend/dist/index.js:2193](../../backend/dist/index.js#L2193) | _req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-1130b1b5c2ac | <anonymous> | [backend/dist/index.js:2205](../../backend/dist/index.js#L2205) | _req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-6719c8d70508 | <anonymous> | [backend/dist/index.js:2217](../../backend/dist/index.js#L2217) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-eed871c7a706 | <anonymous> | [backend/dist/index.js:2236](../../backend/dist/index.js#L2236) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-f1f46d851a60 | <anonymous> | [backend/dist/index.js:2257](../../backend/dist/index.js#L2257) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-e0d8959f2b26 | <anonymous> | [backend/dist/index.js:2272](../../backend/dist/index.js#L2272) | _req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-065ba01504d7 | <anonymous> | [backend/dist/index.js:2283](../../backend/dist/index.js#L2283) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-3cf80c15176a | <anonymous> | [backend/dist/index.js:2305](../../backend/dist/index.js#L2305) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-da06562b77a0 | <anonymous> | [backend/dist/index.js:2340](../../backend/dist/index.js#L2340) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-6937b099410d | <anonymous> | [backend/dist/index.js:2371](../../backend/dist/index.js#L2371) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-b7cfc8ab3a3f | <anonymous> | [backend/dist/index.js:2402](../../backend/dist/index.js#L2402) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-d8a2fddf837f | <anonymous> | [backend/dist/index.js:2448](../../backend/dist/index.js#L2448) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-31cd6ee1409c | <anonymous> | [backend/dist/index.js:2472](../../backend/dist/index.js#L2472) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-025a0e19710e | <anonymous> | [backend/dist/index.js:2497](../../backend/dist/index.js#L2497) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-dd38697beb8c | <anonymous> | [backend/dist/index.js:2536](../../backend/dist/index.js#L2536) | s | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-9abfdb6f4c1f | <anonymous> | [backend/dist/index.js:2557](../../backend/dist/index.js#L2557) | host | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-77e78cd757e4 | <anonymous> | [backend/dist/index.js:2569](../../backend/dist/index.js#L2569) | s | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-0ce0c3d5520e | <anonymous> | [backend/dist/index.js:2572](../../backend/dist/index.js#L2572) | h | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-f4ab02f2e3da | validatePublicAccess | [backend/dist/index.js:2587](../../backend/dist/index.js#L2587) | req; res; next | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-6915b5946e71 | <anonymous> | [backend/dist/index.js:2599](../../backend/dist/index.js#L2599) | tokenRecord | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-8f6370599cdc | <anonymous> | [backend/dist/index.js:2604](../../backend/dist/index.js#L2604) | err | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-a4cff8238528 | <anonymous> | [backend/dist/index.js:2610](../../backend/dist/index.js#L2610) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-f6b790569bc1 | <anonymous> | [backend/dist/index.js:2623](../../backend/dist/index.js#L2623) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-012288e8951d | <anonymous> | [backend/dist/index.js:2635](../../backend/dist/index.js#L2635) | area | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-07c280cfa4d9 | <anonymous> | [backend/dist/index.js:2643](../../backend/dist/index.js#L2643) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-16b252dac00f | <anonymous> | [backend/dist/index.js:2667](../../backend/dist/index.js#L2667) |  | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-96c9f00e9280 | <anonymous> | [backend/dist/index.js:2685](../../backend/dist/index.js#L2685) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-2b0dc4d16133 | <anonymous> | [backend/dist/index.js:2708](../../backend/dist/index.js#L2708) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-4823749ca667 | <anonymous> | [backend/dist/index.js:2730](../../backend/dist/index.js#L2730) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-ef16b2ca2451 | <anonymous> | [backend/dist/index.js:2753](../../backend/dist/index.js#L2753) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-13ba94584744 | <anonymous> | [backend/dist/index.js:2786](../../backend/dist/index.js#L2786) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-ccbd5fef667e | <anonymous> | [backend/dist/index.js:2837](../../backend/dist/index.js#L2837) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-c794dd016d86 | <anonymous> | [backend/dist/index.js:2953](../../backend/dist/index.js#L2953) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-40c66394a1ab | <anonymous> | [backend/dist/index.js:2983](../../backend/dist/index.js#L2983) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-d4d802fa69c8 | <anonymous> | [backend/dist/index.js:3032](../../backend/dist/index.js#L3032) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-5b33a0920220 | <anonymous> | [backend/dist/index.js:3080](../../backend/dist/index.js#L3080) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-302a2290b2b6 | <anonymous> | [backend/dist/index.js:3125](../../backend/dist/index.js#L3125) | _req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-0c1ed6dae4eb | <anonymous> | [backend/dist/index.js:3143](../../backend/dist/index.js#L3143) | _req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-006a072ef45b | <anonymous> | [backend/dist/index.js:3160](../../backend/dist/index.js#L3160) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-93d3bd705410 | <anonymous> | [backend/dist/index.js:3173](../../backend/dist/index.js#L3173) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-919d2e8e0abc | <anonymous> | [backend/dist/index.js:3215](../../backend/dist/index.js#L3215) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-ee42553cb1be | <anonymous> | [backend/dist/index.js:3234](../../backend/dist/index.js#L3234) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-9b3eb1896f81 | <anonymous> | [backend/dist/index.js:3275](../../backend/dist/index.js#L3275) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-0cc336350e3f | <anonymous> | [backend/dist/index.js:3302](../../backend/dist/index.js#L3302) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-768e297f85db | <anonymous> | [backend/dist/index.js:3330](../../backend/dist/index.js#L3330) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-2374e57dc5be | <anonymous> | [backend/dist/index.js:3391](../../backend/dist/index.js#L3391) | _req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-26c2f556ee9f | <anonymous> | [backend/dist/index.js:3400](../../backend/dist/index.js#L3400) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-cee8f19a5837 | <anonymous> | [backend/dist/index.js:3428](../../backend/dist/index.js#L3428) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-84c26f111234 | <anonymous> | [backend/dist/index.js:3451](../../backend/dist/index.js#L3451) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-7d84fc6f7e88 | <anonymous> | [backend/dist/index.js:3484](../../backend/dist/index.js#L3484) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-e830278d11d1 | <anonymous> | [backend/dist/index.js:3500](../../backend/dist/index.js#L3500) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-8e98b876beb3 | <anonymous> | [backend/dist/index.js:3520](../../backend/dist/index.js#L3520) | tx | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-672365b090bc | <anonymous> | [backend/dist/index.js:3538](../../backend/dist/index.js#L3538) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-6123edd96034 | <anonymous> | [backend/dist/index.js:3553](../../backend/dist/index.js#L3553) | _req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-44b5768ee4c2 | <anonymous> | [backend/dist/index.js:3562](../../backend/dist/index.js#L3562) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-b8d94d836494 | <anonymous> | [backend/dist/index.js:3590](../../backend/dist/index.js#L3590) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-f9622df11206 | <anonymous> | [backend/dist/index.js:3613](../../backend/dist/index.js#L3613) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-23993a1f69dd | <anonymous> | [backend/dist/index.js:3636](../../backend/dist/index.js#L3636) | l | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-888a264c2b24 | <anonymous> | [backend/dist/index.js:3658](../../backend/dist/index.js#L3658) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-057693dc1d6d | <anonymous> | [backend/dist/index.js:3696](../../backend/dist/index.js#L3696) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-649bf84effe3 | <anonymous> | [backend/dist/index.js:3739](../../backend/dist/index.js#L3739) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-93cb9d4e59b1 | <anonymous> | [backend/dist/index.js:3745](../../backend/dist/index.js#L3745) | tx | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-5e2d16dbd05d | <anonymous> | [backend/dist/index.js:3779](../../backend/dist/index.js#L3779) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-a3ed7f5d3a3a | <anonymous> | [backend/dist/index.js:3791](../../backend/dist/index.js#L3791) | tx | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-fc5229ae8fda | <anonymous> | [backend/dist/index.js:3826](../../backend/dist/index.js#L3826) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-e92961d39496 | <anonymous> | [backend/dist/index.js:3838](../../backend/dist/index.js#L3838) | tx | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-ee6a1d117d57 | <anonymous> | [backend/dist/index.js:3870](../../backend/dist/index.js#L3870) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-6c5d62c1ec30 | <anonymous> | [backend/dist/index.js:3882](../../backend/dist/index.js#L3882) | tx | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-cca6d5a413fd | <anonymous> | [backend/dist/index.js:3914](../../backend/dist/index.js#L3914) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-3dd7c28fc5e6 | <anonymous> | [backend/dist/index.js:3922](../../backend/dist/index.js#L3922) | tx | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-379f6e00fa0d | <anonymous> | [backend/dist/index.js:3955](../../backend/dist/index.js#L3955) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-39e671149685 | <anonymous> | [backend/dist/index.js:3968](../../backend/dist/index.js#L3968) | tx | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-2f5dbb43103f | <anonymous> | [backend/dist/index.js:4017](../../backend/dist/index.js#L4017) | socket; next | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-162a82876c8a | <anonymous> | [backend/dist/index.js:4033](../../backend/dist/index.js#L4033) | socket | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-a6b101e026df | <anonymous> | [backend/dist/index.js:4035](../../backend/dist/index.js#L4035) |  | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-285937e833e6 | <anonymous> | [backend/dist/index.js:4040](../../backend/dist/index.js#L4040) |  | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-22f1d36f8f57 | <anonymous> | [backend/dist/index.js:4043](../../backend/dist/index.js#L4043) | err; req; res; next | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-4209e0507079 | <anonymous> | [backend/dist/index.js:4054](../../backend/dist/index.js#L4054) | req; res | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-81f1b0872001 | startServer | [backend/dist/index.js:4058](../../backend/dist/index.js#L4058) |  | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-258d2a45068e | <anonymous> | [backend/dist/index.js:4061](../../backend/dist/index.js#L4061) |  | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-82ca1696e479 | <anonymous> | [backend/dist/index.js:4074](../../backend/dist/index.js#L4074) |  | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-b815654552b7 | <anonymous> | [backend/dist/index.js:4090](../../backend/dist/index.js#L4090) |  | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-869c17af7a61 | <anonymous> | [backend/dist/index.js:4107](../../backend/dist/index.js#L4107) | err | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-100d5d0c7697 | <anonymous> | [backend/dist/index.js:4111](../../backend/dist/index.js#L4111) | reason; promise | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-71ee6bc93bc2 | main | [backend/dist/prisma/seed.js:8](../../backend/dist/prisma/seed.js#L8) |  | scripts/seed (legacy compiled seed; owner review required) |
| AGFN-969f9121665a | <anonymous> | [backend/dist/prisma/seed.js:57](../../backend/dist/prisma/seed.js#L57) | e | scripts/seed (legacy compiled seed; owner review required) |
| AGFN-03dedf3c6048 | <anonymous> | [backend/dist/prisma/seed.js:61](../../backend/dist/prisma/seed.js#L61) |  | scripts/seed (legacy compiled seed; owner review required) |
| AGFN-9f17a41c05a5 | integer | [backend/dist/services/customerHistory.js:2](../../backend/dist/services/customerHistory.js#L2) | value; name; fallback | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-f33e3cdbb28b | included | [backend/dist/services/customerHistory.js:12](../../backend/dist/services/customerHistory.js#L12) | value; name | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-645eab498c35 | customerHistory | [backend/dist/services/customerHistory.js:19](../../backend/dist/services/customerHistory.js#L19) | prisma; user; rawId; query | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-53871acca558 | createCallWithCustomer | [backend/dist/services/interactions.js:2](../../backend/dist/services/interactions.js#L2) | prisma; data | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-b1aeca257229 | <anonymous> | [backend/dist/services/interactions.js:3](../../backend/dist/services/interactions.js#L3) | tx | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-5c123c7104a6 | createServiceWithCustomer | [backend/dist/services/interactions.js:16](../../backend/dist/services/interactions.js#L16) | prisma; data | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-5ed8eec347ee | <anonymous> | [backend/dist/services/interactions.js:17](../../backend/dist/services/interactions.js#L17) | tx | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-bbbab3a8974c | engineerAnalyticsQuery | [backend/dist/services/reportQueries.js:2](../../backend/dist/services/reportQueries.js#L2) | since | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-8d9af745d5bd | salesEntriesQuery | [backend/dist/services/reportQueries.js:16](../../backend/dist/services/reportQueries.js#L16) | range | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-1b9aa78efe29 | <anonymous> | [backend/dist/src/index.js:14](../../backend/dist/src/index.js#L14) | origin; callback | Archive legacy entry after deployment-owner review; migrate any still-required capability with explicit policy decision |
| AGFN-97a6f971a347 | signToken | [backend/dist/src/index.js:26](../../backend/dist/src/index.js#L26) | payload | Archive legacy entry after deployment-owner review; migrate any still-required capability with explicit policy decision |
| AGFN-58121a6a3185 | verifyToken | [backend/dist/src/index.js:29](../../backend/dist/src/index.js#L29) | token | Archive legacy entry after deployment-owner review; migrate any still-required capability with explicit policy decision |
| AGFN-a50f78f19d8b | authMiddleware | [backend/dist/src/index.js:38](../../backend/dist/src/index.js#L38) | req; res; next | Archive legacy entry after deployment-owner review; migrate any still-required capability with explicit policy decision |
| AGFN-bdaaf49ca1ab | <anonymous> | [backend/dist/src/index.js:56](../../backend/dist/src/index.js#L56) | _req; res | Archive legacy entry after deployment-owner review; migrate any still-required capability with explicit policy decision |
| AGFN-427a3eaf8bad | <anonymous> | [backend/dist/src/index.js:66](../../backend/dist/src/index.js#L66) | _req; res | Archive legacy entry after deployment-owner review; migrate any still-required capability with explicit policy decision |
| AGFN-5396e8d6b671 | <anonymous> | [backend/dist/src/index.js:77](../../backend/dist/src/index.js#L77) | req; res | Archive legacy entry after deployment-owner review; migrate any still-required capability with explicit policy decision |
| AGFN-61756f8a9144 | <anonymous> | [backend/dist/src/index.js:102](../../backend/dist/src/index.js#L102) | _req; res | Archive legacy entry after deployment-owner review; migrate any still-required capability with explicit policy decision |
| AGFN-e50b8b743454 | <anonymous> | [backend/dist/src/index.js:114](../../backend/dist/src/index.js#L114) | req; res | Archive legacy entry after deployment-owner review; migrate any still-required capability with explicit policy decision |
| AGFN-11b6009ce122 | <anonymous> | [backend/dist/src/index.js:140](../../backend/dist/src/index.js#L140) | req; res | Archive legacy entry after deployment-owner review; migrate any still-required capability with explicit policy decision |
| AGFN-b938b6ebf6e1 | <anonymous> | [backend/dist/src/index.js:179](../../backend/dist/src/index.js#L179) | _req; res | Archive legacy entry after deployment-owner review; migrate any still-required capability with explicit policy decision |
| AGFN-c23f25e95f56 | <anonymous> | [backend/dist/src/index.js:191](../../backend/dist/src/index.js#L191) | req; res | Archive legacy entry after deployment-owner review; migrate any still-required capability with explicit policy decision |
| AGFN-a127a8cdebf0 | <anonymous> | [backend/dist/src/index.js:265](../../backend/dist/src/index.js#L265) | req; res | Archive legacy entry after deployment-owner review; migrate any still-required capability with explicit policy decision |
| AGFN-42c413d3b628 | tryHexHash | [backend/dist/src/index.js:292](../../backend/dist/src/index.js#L292) | alg | Archive legacy entry after deployment-owner review; migrate any still-required capability with explicit policy decision |
| AGFN-d71e4fcaa674 | <anonymous> | [backend/dist/src/index.js:352](../../backend/dist/src/index.js#L352) |  | Archive legacy entry after deployment-owner review; migrate any still-required capability with explicit policy decision |
| AGFN-44e0cc99cfd0 | <anonymous> | [backend/dist/src/index.js:356](../../backend/dist/src/index.js#L356) |  | Archive legacy entry after deployment-owner review; migrate any still-required capability with explicit policy decision |
| AGFN-e5f35d162e79 | <anonymous> | [backend/dist/src/index.js:361](../../backend/dist/src/index.js#L361) |  | Archive legacy entry after deployment-owner review; migrate any still-required capability with explicit policy decision |
| AGFN-5642d322e63e | verifyHostCredential | [backend/dist/utils/accountVerification.js:4](../../backend/dist/utils/accountVerification.js#L4) | prisma; userId; secret | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-f3513e1b87a7 | assertHostCredentialUnchanged | [backend/dist/utils/accountVerification.js:15](../../backend/dist/utils/accountVerification.js#L15) | tx; verified | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-fd44f76a368f | orderScope | [backend/dist/utils/authorization.js:3](../../backend/dist/utils/authorization.js#L3) | user | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-1cdcbde56b12 | canCancelOrder | [backend/dist/utils/authorization.js:10](../../backend/dist/utils/authorization.js#L10) | user; order | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-b93d96e43d97 | canReceiveEvent | [backend/dist/utils/authorization.js:14](../../backend/dist/utils/authorization.js#L14) | user; event; data | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-be0ba083f4d1 | isTransientDatabaseConnectionError | [backend/dist/utils/databaseConnection.js:2](../../backend/dist/utils/databaseConnection.js#L2) | error | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-16c8f84a03ae | databaseConnectionUrl | [backend/dist/utils/databaseConnection.js:9](../../backend/dist/utils/databaseConnection.js#L9) | raw | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-5e4118c3649b | retryDatabaseRead | [backend/dist/utils/databaseConnection.js:23](../../backend/dist/utils/databaseConnection.js#L23) | operation; options = {} | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-49579f669ee8 | <anonymous> | [backend/dist/utils/databaseConnection.js:27](../../backend/dist/utils/databaseConnection.js#L27) | ms | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-3091adb202c8 | <anonymous> | [backend/dist/utils/databaseConnection.js:27](../../backend/dist/utils/databaseConnection.js#L27) | resolve | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-0ee27fe98253 | <anonymous> | [backend/dist/utils/httpError.js:2](../../backend/dist/utils/httpError.js#L2) | status; message | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-91b8632aff0a | keepAliveInterval | [backend/dist/utils/keepAlive.js:1](../../backend/dist/utils/keepAlive.js#L1) | value | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-627cbb3bed47 | getLockoutDurationSeconds | [backend/dist/utils/progressiveLimiter.js:18](../../backend/dist/utils/progressiveLimiter.js#L18) | failedAttempts | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-f40dbf509dce | getDeviceFingerprint | [backend/dist/utils/progressiveLimiter.js:44](../../backend/dist/utils/progressiveLimiter.js#L44) | req | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-dbb9b67bafc8 | buildRateLimitKey | [backend/dist/utils/progressiveLimiter.js:58](../../backend/dist/utils/progressiveLimiter.js#L58) | action; _identifier; req | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-5d7e5bede5be | formatTimeRemaining | [backend/dist/utils/progressiveLimiter.js:65](../../backend/dist/utils/progressiveLimiter.js#L65) | seconds | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-e8b288ba6a5d | checkRateLimit | [backend/dist/utils/progressiveLimiter.js:83](../../backend/dist/utils/progressiveLimiter.js#L83) | prisma; action; identifier; req | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-90e3eb5be3a8 | recordFailedAttempt | [backend/dist/utils/progressiveLimiter.js:139](../../backend/dist/utils/progressiveLimiter.js#L139) | prisma; action; identifier; req | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-7a40a4900d4e | <anonymous> | [backend/dist/utils/progressiveLimiter.js:142](../../backend/dist/utils/progressiveLimiter.js#L142) | tx | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-8d472bd0aa16 | resetRateLimit | [backend/dist/utils/progressiveLimiter.js:218](../../backend/dist/utils/progressiveLimiter.js#L218) | prisma; action; identifier; req | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-040fe3500c61 | parseDateRange | [backend/dist/utils/queryFilters.js:4](../../backend/dist/utils/queryFilters.js#L4) | start; end | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-6b785a8d6ad7 | parse | [backend/dist/utils/queryFilters.js:5](../../backend/dist/utils/queryFilters.js#L5) | value | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-0d8308198e2a | credentialStamp | [backend/dist/utils/sessionAuth.js:4](../../backend/dist/utils/sessionAuth.js#L4) | passwordHash; secret | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-ce6d2e7bb96f | sessionMatches | [backend/dist/utils/sessionAuth.js:7](../../backend/dist/utils/sessionAuth.js#L7) | payload; user; passwordHash; secret | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-d92a6930e88c | authenticateSession | [backend/dist/utils/sessionAuth.js:15](../../backend/dist/utils/sessionAuth.js#L15) | prisma; token; secret; onAccountValidated | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-df7fc2770035 | <anonymous> | [backend/dist/utils/sessionAuth.js:36](../../backend/dist/utils/sessionAuth.js#L36) |  | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-d1c99eeefd25 | serializable | [backend/dist/utils/transaction.js:2](../../backend/dist/utils/transaction.js#L2) | prisma; operation | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |
| AGFN-6b9515061284 | <anonymous> | [backend/dist/utils/transaction.js:14](../../backend/dist/utils/transaction.js#L14) | resolve | Regenerate from mapped TypeScript source; do not hand-migrate emitted JS |

Exact generated returns, branch conditions, calls and DB references are in baseline.json.artifactInventory.functions. Canonical emitted functions should be regenerated, not treated as extra source business requirements. Legacy functions must receive an explicit retain/archive decision.
