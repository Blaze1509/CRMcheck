# Database inventory

Counts are AST call/tagged-template sites on prisma/tx delegates, not executed SQL counts. Upsert is separate because its result may create or update. Raw SELECT aggregation is counted as Raw query; connection lifecycle calls are separated. Builders Prisma.sql do not execute queries. Tests/mock clients and operational scripts are distinguished by scope. Nested Prisma include/select/cascade effects are preserved in expressions and model definitions, not guessed as extra query sites. Transaction execution count is data/concurrency dependent.

## DB-219584bde874: prisma.city.upsert

[backend/scripts/add-gujarat-cities.js:45](../../backend/scripts/add-gujarat-cities.js#L45); operational; Upsert (Create or Update); owner FN-ab12845ee16a; inspect enclosing serializable/$transaction callback.

```ts
prisma.city.upsert({
                    where: { name: cityName.trim() },
                    update: { isActive: true },
                    create: { name: cityName.trim() }
                })
```

## DB-f4b5c737af50: prisma.city.count

[backend/scripts/add-gujarat-cities.js:66](../../backend/scripts/add-gujarat-cities.js#L66); operational; Read; owner FN-ab12845ee16a; inspect enclosing serializable/$transaction callback.

```ts
prisma.city.count()
```

## DB-a2000867bafd: prisma.$disconnect

[backend/scripts/add-gujarat-cities.js:79](../../backend/scripts/add-gujarat-cities.js#L79); operational; Connection; owner FN-ab12845ee16a; inspect enclosing serializable/$transaction callback.

```ts
prisma.$disconnect()
```

## DB-7615757f8542: prisma.$transaction

[backend/scripts/auditDatabase.mjs:5](../../backend/scripts/auditDatabase.mjs#L5); operational; Transaction; owner module; inspect enclosing serializable/$transaction callback.

```ts
prisma.$transaction(async tx => {
        await tx.$executeRaw`SET TRANSACTION READ ONLY`;
        const tables = await tx.$queryRaw`SELECT relname AS name, n_live_tup::float8 AS "estimatedRows", pg_total_relation_size(relid)::float8 AS "totalBytes" FROM pg_stat_user_tables ORDER BY relname`;
        const indexes = await tx.$queryRaw`SELECT tablename, indexname, indexdef FROM pg_indexes WHERE schemaname = current_schema() ORDER BY tablename, indexname`;
        const columns = await tx.$queryRaw`SELECT table_name, column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema = current_schema() ORDER BY table_name, ordinal_position`;
        const historyTable = await tx.$queryRaw`SELECT to_regclass('"_prisma_migrations"')::text AS name`;
        const migrations = historyTable[0]?.name ? await tx.$queryRaw`SELECT migration_name, checksum, finished_at, rolled_back_at FROM "_prisma_migrations" ORDER BY started_at` : [];
        const passwordHealth = await tx.$queryRaw`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE password NOT LIKE '$2a$%' AND password NOT LIKE '$2b$%' AND password NOT LIKE '$2y$%')::int AS "legacyPasswords" FROM "User"`;
        return { tables, indexes, columns, migrations, passwordHealth };
    }, { timeout: 15000 })
```

## DB-caa7cdb44030: tx.$executeRaw

[backend/scripts/auditDatabase.mjs:6](../../backend/scripts/auditDatabase.mjs#L6); operational; Raw query; owner FN-0a68a84395f5; transaction client.

```ts
tx.$executeRaw`SET TRANSACTION READ ONLY`
```

## DB-779be5cf0d68: tx.$queryRaw

[backend/scripts/auditDatabase.mjs:7](../../backend/scripts/auditDatabase.mjs#L7); operational; Raw query; owner FN-0a68a84395f5; transaction client.

```ts
tx.$queryRaw`SELECT relname AS name, n_live_tup::float8 AS "estimatedRows", pg_total_relation_size(relid)::float8 AS "totalBytes" FROM pg_stat_user_tables ORDER BY relname`
```

## DB-9bbc1d430190: tx.$queryRaw

[backend/scripts/auditDatabase.mjs:8](../../backend/scripts/auditDatabase.mjs#L8); operational; Raw query; owner FN-0a68a84395f5; transaction client.

```ts
tx.$queryRaw`SELECT tablename, indexname, indexdef FROM pg_indexes WHERE schemaname = current_schema() ORDER BY tablename, indexname`
```

## DB-665eb3a85fae: tx.$queryRaw

[backend/scripts/auditDatabase.mjs:9](../../backend/scripts/auditDatabase.mjs#L9); operational; Raw query; owner FN-0a68a84395f5; transaction client.

```ts
tx.$queryRaw`SELECT table_name, column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema = current_schema() ORDER BY table_name, ordinal_position`
```

## DB-c7381869ecee: tx.$queryRaw

[backend/scripts/auditDatabase.mjs:10](../../backend/scripts/auditDatabase.mjs#L10); operational; Raw query; owner FN-0a68a84395f5; transaction client.

```ts
tx.$queryRaw`SELECT to_regclass('"_prisma_migrations"')::text AS name`
```

## DB-1e48525d53da: tx.$queryRaw

[backend/scripts/auditDatabase.mjs:11](../../backend/scripts/auditDatabase.mjs#L11); operational; Raw query; owner FN-0a68a84395f5; transaction client.

```ts
tx.$queryRaw`SELECT migration_name, checksum, finished_at, rolled_back_at FROM "_prisma_migrations" ORDER BY started_at`
```

## DB-e29e68a7c8d1: tx.$queryRaw

[backend/scripts/auditDatabase.mjs:12](../../backend/scripts/auditDatabase.mjs#L12); operational; Raw query; owner FN-0a68a84395f5; transaction client.

```ts
tx.$queryRaw`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE password NOT LIKE '$2a$%' AND password NOT LIKE '$2b$%' AND password NOT LIKE '$2y$%')::int AS "legacyPasswords" FROM "User"`
```

## DB-bcb083361ec5: prisma.$disconnect

[backend/scripts/auditDatabase.mjs:23](../../backend/scripts/auditDatabase.mjs#L23); operational; Connection; owner module; inspect enclosing serializable/$transaction callback.

```ts
prisma.$disconnect()
```

## DB-5622e9b9c7d9: prisma.salesEntry.findMany

[backend/scripts/migrate-cities-areas.js:10](../../backend/scripts/migrate-cities-areas.js#L10); operational; Read; owner FN-e7f79e8e0ba6; inspect enclosing serializable/$transaction callback.

```ts
prisma.salesEntry.findMany({
            select: { city: true },
            distinct: ['city']
        })
```

## DB-5e4ba7e05a81: prisma.city.upsert

[backend/scripts/migrate-cities-areas.js:22](../../backend/scripts/migrate-cities-areas.js#L22); operational; Upsert (Create or Update); owner FN-e7f79e8e0ba6; inspect enclosing serializable/$transaction callback.

```ts
prisma.city.upsert({
                        where: { name: entry.city.trim() },
                        update: { isActive: true },
                        create: { name: entry.city.trim() }
                    })
```

## DB-78bd721538b7: prisma.salesEntry.findMany

[backend/scripts/migrate-cities-areas.js:36](../../backend/scripts/migrate-cities-areas.js#L36); operational; Read; owner FN-e7f79e8e0ba6; inspect enclosing serializable/$transaction callback.

```ts
prisma.salesEntry.findMany({
            select: { area: true, city: true }
        })
```

## DB-593cbbcd4619: prisma.area.upsert

[backend/scripts/migrate-cities-areas.js:56](../../backend/scripts/migrate-cities-areas.js#L56); operational; Upsert (Create or Update); owner FN-e7f79e8e0ba6; inspect enclosing serializable/$transaction callback.

```ts
prisma.area.upsert({
                                where: { 
                                    name_cityId: {
                                        name: entry.area.trim(),
                                        cityId: cityId
                                    }
                                },
                                update: { isActive: true },
                                create: { 
                                    name: entry.area.trim(),
                                    cityId: cityId
                                }
                            })
```

## DB-dfe852b928bb: prisma.city.count

[backend/scripts/migrate-cities-areas.js:80](../../backend/scripts/migrate-cities-areas.js#L80); operational; Read; owner FN-e7f79e8e0ba6; inspect enclosing serializable/$transaction callback.

```ts
prisma.city.count()
```

## DB-58ccfeb2dd69: prisma.city.create

[backend/scripts/migrate-cities-areas.js:89](../../backend/scripts/migrate-cities-areas.js#L89); operational; Create; owner FN-e7f79e8e0ba6; inspect enclosing serializable/$transaction callback.

```ts
prisma.city.create({
                        data: { name: cityName }
                    })
```

## DB-eb785d22ee15: prisma.city.count

[backend/scripts/migrate-cities-areas.js:99](../../backend/scripts/migrate-cities-areas.js#L99); operational; Read; owner FN-e7f79e8e0ba6; inspect enclosing serializable/$transaction callback.

```ts
prisma.city.count()
```

## DB-576700dd2886: prisma.area.count

[backend/scripts/migrate-cities-areas.js:100](../../backend/scripts/migrate-cities-areas.js#L100); operational; Read; owner FN-e7f79e8e0ba6; inspect enclosing serializable/$transaction callback.

```ts
prisma.area.count()
```

## DB-ecdb868572d5: prisma.$disconnect

[backend/scripts/migrate-cities-areas.js:110](../../backend/scripts/migrate-cities-areas.js#L110); operational; Connection; owner FN-e7f79e8e0ba6; inspect enclosing serializable/$transaction callback.

```ts
prisma.$disconnect()
```

## DB-af5b6b00fa2a: prisma.user.findUnique

[backend/scripts/seedHost.js:13](../../backend/scripts/seedHost.js#L13); operational; Read; owner FN-4b53bada6cdf; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findUnique({
    where: { username }
  })
```

## DB-a11286a3c992: prisma.user.create

[backend/scripts/seedHost.js:27](../../backend/scripts/seedHost.js#L27); operational; Create; owner FN-4b53bada6cdf; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.create({
    data: {
      username,
      password: hashedPassword,
      email,
      phone,
      role: 'HOST',
      secretPassword: hashedSecretPassword
    }
  })
```

## DB-4a35f5c5d080: prisma.$disconnect

[backend/scripts/seedHost.js:53](../../backend/scripts/seedHost.js#L53); operational; Connection; owner FN-f4bbc9ca6090; inspect enclosing serializable/$transaction callback.

```ts
prisma.$disconnect()
```

## DB-21a79c642dd0: prisma.$queryRaw

[backend/src/index.ts:105](../../backend/src/index.ts#L105); runtime; Raw query; owner FN-dfa2f1e174ed; inspect enclosing serializable/$transaction callback.

```ts
prisma.$queryRaw`SELECT 1`
```

## DB-e5ef9b55b715: prisma.notification.deleteMany

[backend/src/index.ts:392](../../backend/src/index.ts#L392); runtime; Delete; owner FN-939b428dd9ad; inspect enclosing serializable/$transaction callback.

```ts
prisma.notification.deleteMany({
            where: {
                createdAt: { lt: twentyFourHoursAgo }
            }
        })
```

## DB-72839a547691: prisma.$connect

[backend/src/index.ts:468](../../backend/src/index.ts#L468); runtime; Connection; owner FN-a9a2c9eb6a02; inspect enclosing serializable/$transaction callback.

```ts
prisma.$connect()
```

## DB-0cabcb6c8441: prisma.user.count

[backend/src/index.ts:472](../../backend/src/index.ts#L472); runtime; Read; owner FN-40d05f56da82; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.count()
```

## DB-e485bbb714d5: prisma.$queryRaw

[backend/src/index.ts:492](../../backend/src/index.ts#L492); runtime; Raw query; owner FN-bca5cb725218; inspect enclosing serializable/$transaction callback.

```ts
prisma.$queryRaw`SELECT 1`
```

## DB-606b65cb2811: prisma.user.findUnique

[backend/src/index.ts:544](../../backend/src/index.ts#L544); runtime; Read; owner FN-5690d9d39b67; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findUnique({ where: { username } })
```

## DB-53a8d027be01: prisma.user.findUnique

[backend/src/index.ts:638](../../backend/src/index.ts#L638); runtime; Read; owner FN-df99bab95833; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findUnique({ 
            where: { id: user.id },
            select: { secretPassword: true, role: true }
        })
```

## DB-7bd5ab751274: prisma.user.findUnique

[backend/src/index.ts:940](../../backend/src/index.ts#L940); runtime; Read; owner FN-08b9f7ccc9b3; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findUnique({ 
            where: { id: user.id },
            select: { email: true, role: true, username: true }
        })
```

## DB-da9327edb88a: prisma.user.findUnique

[backend/src/index.ts:1023](../../backend/src/index.ts#L1023); runtime; Read; owner FN-52b471319205; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findUnique({ 
            where: { id: user.id },
            select: { email: true }
        })
```

## DB-5a7872dbf257: prisma.user.findUnique

[backend/src/index.ts:1094](../../backend/src/index.ts#L1094); runtime; Read; owner FN-3f997dfe8be6; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findUnique({ 
            where: { id: user.id },
            select: { email: true, role: true }
        })
```

## DB-9d29e4b0337a: prisma.user.update

[backend/src/index.ts:1132](../../backend/src/index.ts#L1132); runtime; Update; owner FN-3f997dfe8be6; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.update({
            where: { id: user.id },
            data: { secretPassword: await bcrypt.hash(newPassword, 10) }
        })
```

## DB-7f12ade15254: prisma.user.findMany

[backend/src/index.ts:1149](../../backend/src/index.ts#L1149); runtime; Read; owner FN-8713d06943cb; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findMany({ 
            select: { id: true, username: true, email: true, phone: true, role: true, brandName: true, createdAt: true } 
        })
```

## DB-06ed821bf80c: prisma.brand.findFirst

[backend/src/index.ts:1175](../../backend/src/index.ts#L1175); runtime; Read; owner FN-0ed9faf6594e; inspect enclosing serializable/$transaction callback.

```ts
prisma.brand.findFirst({ where: { name: brandName.trim(), isActive: true } })
```

## DB-193abc5b820f: prisma.user.create

[backend/src/index.ts:1183](../../backend/src/index.ts#L1183); runtime; Create; owner FN-0ed9faf6594e; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.create({ 
            data: { username, password: hashed, email, phone, role, secretPassword: hashedSecretPassword, brandName: role === 'COMPANY_BASED_ACCESS' ? brandName!.trim() : null } 
        })
```

## DB-4490219a32f5: prisma.user.findUnique

[backend/src/index.ts:1219](../../backend/src/index.ts#L1219); runtime; Read; owner FN-1b2b501bb5a3; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findUnique({ where: { id: userId } })
```

## DB-4f0a62f9745a: prisma.brand.findFirst

[backend/src/index.ts:1255](../../backend/src/index.ts#L1255); runtime; Read; owner FN-1b2b501bb5a3; inspect enclosing serializable/$transaction callback.

```ts
prisma.brand.findFirst({ where: { name: bn, isActive: true } })
```

## DB-144cce60ade4: prisma.brand.findFirst

[backend/src/index.ts:1264](../../backend/src/index.ts#L1264); runtime; Read; owner FN-1b2b501bb5a3; inspect enclosing serializable/$transaction callback.

```ts
prisma.brand.findFirst({ where: { name: bn, isActive: true } })
```

## DB-cb4647a64846: prisma.user.update

[backend/src/index.ts:1269](../../backend/src/index.ts#L1269); runtime; Update; owner FN-1b2b501bb5a3; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.update({
            where: { id: userId },
            data: updateData,
            select: { id: true, username: true, email: true, phone: true, role: true, brandName: true, createdAt: true }
        })
```

## DB-eef87d4c16c9: tx.user.findUnique

[backend/src/index.ts:1293](../../backend/src/index.ts#L1293); runtime; Read; owner FN-c00bdc702eff; transaction client.

```ts
tx.user.findUnique({ where: { id: userId }, select: { id: true, username: true } })
```

## DB-304bc225ea14: tx.call.findMany

[backend/src/index.ts:1295](../../backend/src/index.ts#L1295); runtime; Read; owner FN-c00bdc702eff; transaction client.

```ts
tx.call.findMany({ where: { assignedTo: currentUser.username, status: { not: 'COMPLETED' } } })
```

## DB-c794b8306a43: tx.call.updateMany

[backend/src/index.ts:1296](../../backend/src/index.ts#L1296); runtime; Update; owner FN-c00bdc702eff; transaction client.

```ts
tx.call.updateMany({ where: { assignedTo: currentUser.username, status: { not: 'COMPLETED' } }, data: {
                assignedTo: null, status: 'PENDING', assignedAt: null, assignedBy: null, engineerRemark: null
            } })
```

## DB-61bd7b663308: tx.deletionHistory.count

[backend/src/index.ts:1300](../../backend/src/index.ts#L1300); runtime; Read; owner FN-c00bdc702eff; transaction client.

```ts
tx.deletionHistory.count({ where: { deletedBy: userId } })
```

## DB-b3e48a119eab: tx.serviceDeletionHistory.count

[backend/src/index.ts:1301](../../backend/src/index.ts#L1301); runtime; Read; owner FN-c00bdc702eff; transaction client.

```ts
tx.serviceDeletionHistory.count({ where: { deletedBy: userId } })
```

## DB-a6a19a99ea35: tx.user.delete

[backend/src/index.ts:1304](../../backend/src/index.ts#L1304); runtime; Delete; owner FN-c00bdc702eff; transaction client.

```ts
tx.user.delete({ where: { id: userId } })
```

## DB-a8b36765c6be: prisma.call.findMany

[backend/src/index.ts:1339](../../backend/src/index.ts#L1339); runtime; Read; owner FN-8e8d03863ed1; inspect enclosing serializable/$transaction callback.

```ts
prisma.call.findMany(findArgs)
```

## DB-16f9de851ecd: prisma.call.findUnique

[backend/src/index.ts:1395](../../backend/src/index.ts#L1395); runtime; Read; owner FN-7515a5dca6aa; inspect enclosing serializable/$transaction callback.

```ts
prisma.call.findUnique({ where: { id: callId } })
```

## DB-28f53a801b71: prisma.call.update

[backend/src/index.ts:1428](../../backend/src/index.ts#L1428); runtime; Update; owner FN-7515a5dca6aa; inspect enclosing serializable/$transaction callback.

```ts
prisma.call.update({
            where: { id: callId },
            data: updateData
        })
```

## DB-e7bc964b1471: prisma.call.findUnique

[backend/src/index.ts:1449](../../backend/src/index.ts#L1449); runtime; Read; owner FN-c4fa6b41b009; inspect enclosing serializable/$transaction callback.

```ts
prisma.call.findUnique({ where: { id: callId } })
```

## DB-6ac2b57976fa: prisma.call.update

[backend/src/index.ts:1467](../../backend/src/index.ts#L1467); runtime; Update; owner FN-c4fa6b41b009; inspect enclosing serializable/$transaction callback.

```ts
prisma.call.update({
            where: { id: callId },
            data: updateData,
            include: { customer: true }
        })
```

## DB-bc61fee706be: prisma.call.findUnique

[backend/src/index.ts:1491](../../backend/src/index.ts#L1491); runtime; Read; owner FN-9188f2766478; inspect enclosing serializable/$transaction callback.

```ts
prisma.call.findUnique({ where: { id: callId } })
```

## DB-05f90700b89d: prisma.call.update

[backend/src/index.ts:1512](../../backend/src/index.ts#L1512); runtime; Update; owner FN-9188f2766478; inspect enclosing serializable/$transaction callback.

```ts
prisma.call.update({
            where: { id: callId },
            data: updateData,
            include: { customer: true }
        })
```

## DB-da4a6e8a202e: prisma.call.findUnique

[backend/src/index.ts:1535](../../backend/src/index.ts#L1535); runtime; Read; owner FN-49693d374033; inspect enclosing serializable/$transaction callback.

```ts
prisma.call.findUnique({ where: { id: callId } })
```

## DB-4766725805da: prisma.call.update

[backend/src/index.ts:1561](../../backend/src/index.ts#L1561); runtime; Update; owner FN-49693d374033; inspect enclosing serializable/$transaction callback.

```ts
prisma.call.update({
            where: { id: callId },
            data: {
                status: 'VISITED',
                visitedRemark: updatedVisitedRemark,
                visitedBy: user?.username || 'system',
                visitedAt: new Date()
            },
            include: { customer: true }
        })
```

## DB-d1a3fe3da982: prisma.call.findMany

[backend/src/index.ts:1592](../../backend/src/index.ts#L1592); runtime; Read; owner FN-437b25862067; inspect enclosing serializable/$transaction callback.

```ts
prisma.call.findMany({
            where: whereClause,
            orderBy: { completedAt: 'desc' }
        })
```

## DB-86dd26008e81: prisma.call.findUnique

[backend/src/index.ts:1608](../../backend/src/index.ts#L1608); runtime; Read; owner FN-05d5115bc627; inspect enclosing serializable/$transaction callback.

```ts
prisma.call.findUnique({ where: { id: callId } })
```

## DB-32bf943fb4b4: prisma.call.update

[backend/src/index.ts:1621](../../backend/src/index.ts#L1621); runtime; Update; owner FN-05d5115bc627; inspect enclosing serializable/$transaction callback.

```ts
prisma.call.update({
            where: { id: callId },
            data: {
                dcStatus: 'COMPLETED',
                dcCompletedBy: user?.username || 'system',
                dcCompletedAt: new Date()
            }
        })
```

## DB-1364b8a59201: prisma.call.findFirst

[backend/src/index.ts:1646](../../backend/src/index.ts#L1646); runtime; Read; owner FN-de222adff599; inspect enclosing serializable/$transaction callback.

```ts
prisma.call.findFirst({
            where: {
                phone,
                category,
                status: { in: ['PENDING', 'ASSIGNED', 'VISITED'] }
            },
            select: {
                id: true,
                customerName: true,
                phone: true,
                category: true,
                problem: true,
                status: true,
                assignedTo: true,
                createdAt: true,
                createdBy: true,
                callCount: true
            }
        })
```

## DB-8670eda3c27d: prisma.call.update

[backend/src/index.ts:1679](../../backend/src/index.ts#L1679); runtime; Update; owner FN-8f7d1aa16885; inspect enclosing serializable/$transaction callback.

```ts
prisma.call.update({
            where: { id: callId },
            data: {
                callCount: { increment: 1 },
                lastCalledAt: new Date()
            }
        })
```

## DB-efccc6a7a729: prisma.user.findMany

[backend/src/index.ts:1705](../../backend/src/index.ts#L1705); runtime; Read; owner FN-8f7d1aa16885; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findMany({
                where: { role: { in: ['HOST', 'ADMIN'] } },
                select: { username: true }
            })
```

## DB-94e2dc258de3: prisma.notification.createMany

[backend/src/index.ts:1733](../../backend/src/index.ts#L1733); runtime; Create; owner FN-8f7d1aa16885; inspect enclosing serializable/$transaction callback.

```ts
prisma.notification.createMany({ data: notifications })
```

## DB-92e8e389c3f5: prisma.customer.findMany

[backend/src/index.ts:1764](../../backend/src/index.ts#L1764); runtime; Read; owner FN-a20d222638ee; inspect enclosing serializable/$transaction callback.

```ts
prisma.customer.findMany({ orderBy: { createdAt: 'desc' } })
```

## DB-e78d8ed93e7c: prisma.customer.findUnique

[backend/src/index.ts:1775](../../backend/src/index.ts#L1775); runtime; Read; owner FN-38abd84ccb98; inspect enclosing serializable/$transaction callback.

```ts
prisma.customer.findUnique({ where: { phone: phone as string } })
```

## DB-6164005143c2: prisma.customer.findUnique

[backend/src/index.ts:1787](../../backend/src/index.ts#L1787); runtime; Read; owner FN-3451b88e14a6; inspect enclosing serializable/$transaction callback.

```ts
prisma.customer.findUnique({ where: { phone: phone as string } })
```

## DB-a33a02816797: prisma.customer.findMany

[backend/src/index.ts:1797](../../backend/src/index.ts#L1797); runtime; Read; owner FN-71aceb680856; inspect enclosing serializable/$transaction callback.

```ts
prisma.customer.findMany({
            select: {
                id: true,
                name: true,
                phone: true,
                email: true,
                address: true,
                outsideCalls: true,
                carryInServices: true,
                totalInteractions: true,
                lastCallDate: true,
                lastServiceDate: true,
                lastActivityDate: true,
                createdAt: true
            },
            orderBy: { lastActivityDate: 'desc' }
        })
```

## DB-b996023223c9: prisma.customer.findMany

[backend/src/index.ts:1822](../../backend/src/index.ts#L1822); runtime; Read; owner FN-fbd27e792368; inspect enclosing serializable/$transaction callback.

```ts
prisma.customer.findMany({
            select: {
                id: true,
                name: true,
                phone: true,
                email: true,
                address: true,
                outsideCalls: true,
                carryInServices: true,
                totalInteractions: true,
                lastActivityDate: true,
                createdAt: true
            },
            orderBy: { lastActivityDate: 'desc' }
        })
```

## DB-ce47c4bde6a4: prisma.customer.update

[backend/src/index.ts:1863](../../backend/src/index.ts#L1863); runtime; Update; owner FN-6bf09e5896df; inspect enclosing serializable/$transaction callback.

```ts
prisma.customer.update({
            where: { id: customerId },
            data: updateData
        })
```

## DB-4705c6126f7b: prisma.$queryRaw

[backend/src/index.ts:1892](../../backend/src/index.ts#L1892); runtime; Raw query; owner FN-b88cc86a0fed; inspect enclosing serializable/$transaction callback.

```ts
prisma.$queryRaw<Array<{ name: string; totalAssigned: number; completed: number; avgResolutionTime: number }>>(engineerAnalyticsQuery(since))
```

## DB-5f8c5506b0a5: prisma.deletionHistory.findMany

[backend/src/index.ts:1905](../../backend/src/index.ts#L1905); runtime; Read; owner FN-7cb6a6304a4b; inspect enclosing serializable/$transaction callback.

```ts
prisma.deletionHistory.findMany({
            orderBy: { deletedAt: 'desc' },
            take: 30
        })
```

## DB-ca0b84cf9c44: prisma.serviceDeletionHistory.findMany

[backend/src/index.ts:1918](../../backend/src/index.ts#L1918); runtime; Read; owner FN-5eb7de07b17f; inspect enclosing serializable/$transaction callback.

```ts
prisma.serviceDeletionHistory.findMany({
            orderBy: { deletedAt: 'desc' },
            take: 30
        })
```

## DB-6ae3e9721a32: prisma.user.findUnique

[backend/src/index.ts:1943](../../backend/src/index.ts#L1943); runtime; Read; owner FN-6b122ff6feab; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findUnique({ 
            where: { id: user!.id },
            select: { secretPassword: true, username: true, email: true }
        })
```

## DB-2df8387d2ccd: prisma.call.findMany

[backend/src/index.ts:1958](../../backend/src/index.ts#L1958); runtime; Read; owner FN-6b122ff6feab; inspect enclosing serializable/$transaction callback.

```ts
prisma.call.findMany({
            where: { 
                id: { in: callIds },
                status: 'COMPLETED',
                OR: [
                    { dcRequired: false },
                    { dcRequired: true, dcStatus: 'COMPLETED' }
                ]
            }
        })
```

## DB-1d9aba386f5a: prisma.$transaction

[backend/src/index.ts:1974](../../backend/src/index.ts#L1974); runtime; Transaction; owner FN-6b122ff6feab; inspect enclosing serializable/$transaction callback.

```ts
prisma.$transaction([
            prisma.call.deleteMany({
                where: { id: { in: callsToDelete.map(c => c.id) } }
            }),
            prisma.deletionHistory.create({
                data: {
                    deletedBy: user!.id,
                    deletedByName: user!.username,
                    callCount: callsToDelete.length
                }
            })
        ])
```

## DB-954d0dbfc19e: prisma.call.deleteMany

[backend/src/index.ts:1975](../../backend/src/index.ts#L1975); runtime; Delete; owner FN-6b122ff6feab; inspect enclosing serializable/$transaction callback.

```ts
prisma.call.deleteMany({
                where: { id: { in: callsToDelete.map(c => c.id) } }
            })
```

## DB-1b59515c767c: prisma.deletionHistory.create

[backend/src/index.ts:1978](../../backend/src/index.ts#L1978); runtime; Create; owner FN-6b122ff6feab; inspect enclosing serializable/$transaction callback.

```ts
prisma.deletionHistory.create({
                data: {
                    deletedBy: user!.id,
                    deletedByName: user!.username,
                    callCount: callsToDelete.length
                }
            })
```

## DB-7026a5eaffe5: prisma.user.findMany

[backend/src/index.ts:1988](../../backend/src/index.ts#L1988); runtime; Read; owner FN-6b122ff6feab; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findMany({
            where: { 
                role: 'HOST',
                id: { not: user!.id }
            },
            select: { username: true, email: true }
        })
```

## DB-e1fc178c5048: prisma.notification.createMany

[backend/src/index.ts:1998](../../backend/src/index.ts#L1998); runtime; Create; owner FN-6b122ff6feab; inspect enclosing serializable/$transaction callback.

```ts
prisma.notification.createMany({
                data: otherHosts.map(host => ({
                    userId: host.username,
                    message: `${user!.username} deleted ${callsToDelete.length} completed calls`,
                    type: 'BULK_DELETION',
                    isRead: false
                }))
            })
```

## DB-0e0cb744f604: prisma.notification.findMany

[backend/src/index.ts:2043](../../backend/src/index.ts#L2043); runtime; Read; owner FN-8d07678837be; inspect enclosing serializable/$transaction callback.

```ts
prisma.notification.findMany({
            where: { userId: req.user.username },
            orderBy: { createdAt: 'desc' },
            take: 50
        })
```

## DB-6fc99bb186f6: prisma.notification.count

[backend/src/index.ts:2061](../../backend/src/index.ts#L2061); runtime; Read; owner FN-abeb2d6f8670; inspect enclosing serializable/$transaction callback.

```ts
prisma.notification.count({
            where: { 
                userId: req.user.username,
                isRead: false
            }
        })
```

## DB-0d46e2d0a6fd: prisma.notification.update

[backend/src/index.ts:2086](../../backend/src/index.ts#L2086); runtime; Update; owner FN-906aca87d838; inspect enclosing serializable/$transaction callback.

```ts
prisma.notification.update({
            where: { 
                id: notificationId,
                userId: req.user.username
            },
            data: { isRead: true }
        })
```

## DB-f13898a11a7e: prisma.notification.delete

[backend/src/index.ts:2112](../../backend/src/index.ts#L2112); runtime; Delete; owner FN-6e387b47c7ad; inspect enclosing serializable/$transaction callback.

```ts
prisma.notification.delete({
            where: { 
                id: notificationId,
                userId: req.user.username
            }
        })
```

## DB-7dfb968af745: prisma.notification.deleteMany

[backend/src/index.ts:2142](../../backend/src/index.ts#L2142); runtime; Delete; owner FN-66eb3e538404; inspect enclosing serializable/$transaction callback.

```ts
prisma.notification.deleteMany({
            where: { 
                id: { in: notificationIds },
                userId: req.user.username
            }
        })
```

## DB-0a2e7a53a140: prisma.city.findMany

[backend/src/index.ts:2158](../../backend/src/index.ts#L2158); runtime; Read; owner FN-4d1613ff361d; inspect enclosing serializable/$transaction callback.

```ts
prisma.city.findMany({
            where: { isActive: true },
            orderBy: { name: 'asc' }
        })
```

## DB-037c3bf2e912: prisma.city.findMany

[backend/src/index.ts:2170](../../backend/src/index.ts#L2170); runtime; Read; owner FN-b79817bea368; inspect enclosing serializable/$transaction callback.

```ts
prisma.city.findMany({
            where: { isActive: true },
            orderBy: { name: 'asc' }
        })
```

## DB-60c04cb96063: prisma.city.findUnique

[backend/src/index.ts:2189](../../backend/src/index.ts#L2189); runtime; Read; owner FN-4a12c716958d; inspect enclosing serializable/$transaction callback.

```ts
prisma.city.findUnique({
            where: { name: name.trim() }
        })
```

## DB-69edf85ea070: prisma.city.update

[backend/src/index.ts:2198](../../backend/src/index.ts#L2198); runtime; Update; owner FN-4a12c716958d; inspect enclosing serializable/$transaction callback.

```ts
prisma.city.update({
                    where: { id: existingCity.id },
                    data: { isActive: true }
                })
```

## DB-0e4f352890c4: prisma.city.create

[backend/src/index.ts:2208](../../backend/src/index.ts#L2208); runtime; Create; owner FN-4a12c716958d; inspect enclosing serializable/$transaction callback.

```ts
prisma.city.create({
            data: { name: name.trim() }
        })
```

## DB-f788fae20b26: prisma.city.update

[backend/src/index.ts:2228](../../backend/src/index.ts#L2228); runtime; Update; owner FN-88afd7e4c4c0; inspect enclosing serializable/$transaction callback.

```ts
prisma.city.update({
            where: { id: cityId },
            data: { name: name.trim() }
        })
```

## DB-f87f846129bc: prisma.city.update

[backend/src/index.ts:2247](../../backend/src/index.ts#L2247); runtime; Update; owner FN-1c003103ae87; inspect enclosing serializable/$transaction callback.

```ts
prisma.city.update({
            where: { id: cityId },
            data: { isActive: false }
        })
```

## DB-38fbb51c6439: prisma.area.updateMany

[backend/src/index.ts:2253](../../backend/src/index.ts#L2253); runtime; Update; owner FN-1c003103ae87; inspect enclosing serializable/$transaction callback.

```ts
prisma.area.updateMany({
            where: { cityId: cityId },
            data: { isActive: false }
        })
```

## DB-05b41b34cf56: prisma.area.findMany

[backend/src/index.ts:2275](../../backend/src/index.ts#L2275); runtime; Read; owner FN-fce6fbc081dc; inspect enclosing serializable/$transaction callback.

```ts
prisma.area.findMany({
            where: whereClause,
            include: { city: true },
            orderBy: { name: 'asc' }
        })
```

## DB-cce27fa0616c: prisma.area.findMany

[backend/src/index.ts:2295](../../backend/src/index.ts#L2295); runtime; Read; owner FN-712684e387e6; inspect enclosing serializable/$transaction callback.

```ts
prisma.area.findMany({
            where: whereClause,
            include: { city: true },
            orderBy: { name: 'asc' }
        })
```

## DB-09e89a7d2a69: prisma.city.findUnique

[backend/src/index.ts:2315](../../backend/src/index.ts#L2315); runtime; Read; owner FN-46c9c4587147; inspect enclosing serializable/$transaction callback.

```ts
prisma.city.findUnique({ where: { id: cityId } })
```

## DB-29a8d2218af8: prisma.area.findUnique

[backend/src/index.ts:2321](../../backend/src/index.ts#L2321); runtime; Read; owner FN-46c9c4587147; inspect enclosing serializable/$transaction callback.

```ts
prisma.area.findUnique({
            where: { 
                name_cityId: {
                    name: name.trim(),
                    cityId: cityId
                }
            }
        })
```

## DB-a4b9014a3dcf: prisma.area.update

[backend/src/index.ts:2335](../../backend/src/index.ts#L2335); runtime; Update; owner FN-46c9c4587147; inspect enclosing serializable/$transaction callback.

```ts
prisma.area.update({
                    where: { id: existingArea.id },
                    data: { isActive: true },
                    include: { city: true }
                })
```

## DB-725e66edb7d8: prisma.area.create

[backend/src/index.ts:2346](../../backend/src/index.ts#L2346); runtime; Create; owner FN-46c9c4587147; inspect enclosing serializable/$transaction callback.

```ts
prisma.area.create({
            data: { 
                name: name.trim(),
                cityId: cityId
            },
            include: { city: true }
        })
```

## DB-363ce2ceacb4: prisma.area.update

[backend/src/index.ts:2370](../../backend/src/index.ts#L2370); runtime; Update; owner FN-24a5ac720b80; inspect enclosing serializable/$transaction callback.

```ts
prisma.area.update({
            where: { id: areaId },
            data: { 
                name: name.trim(),
                cityId: cityId
            },
            include: { city: true }
        })
```

## DB-6fb9670af179: prisma.area.update

[backend/src/index.ts:2393](../../backend/src/index.ts#L2393); runtime; Update; owner FN-5685b6566614; inspect enclosing serializable/$transaction callback.

```ts
prisma.area.update({
            where: { id: areaId },
            data: { isActive: false }
        })
```

## DB-20293251e04a: prisma.category.findMany

[backend/src/index.ts:2408](../../backend/src/index.ts#L2408); runtime; Read; owner FN-5c85d7347319; inspect enclosing serializable/$transaction callback.

```ts
prisma.category.findMany({
            where: { isActive: true },
            orderBy: { name: 'asc' }
        })
```

## DB-14c0e176589b: prisma.category.findMany

[backend/src/index.ts:2420](../../backend/src/index.ts#L2420); runtime; Read; owner FN-778a0277d061; inspect enclosing serializable/$transaction callback.

```ts
prisma.category.findMany({
            where: { isActive: true },
            orderBy: { name: 'asc' }
        })
```

## DB-787d1af34925: prisma.category.findUnique

[backend/src/index.ts:2439](../../backend/src/index.ts#L2439); runtime; Read; owner FN-bab7f28f4ae1; inspect enclosing serializable/$transaction callback.

```ts
prisma.category.findUnique({
            where: { name: name.trim() }
        })
```

## DB-691ef2029e6f: prisma.category.update

[backend/src/index.ts:2448](../../backend/src/index.ts#L2448); runtime; Update; owner FN-bab7f28f4ae1; inspect enclosing serializable/$transaction callback.

```ts
prisma.category.update({
                    where: { id: existingCategory.id },
                    data: { isActive: true }
                })
```

## DB-abe78db0f8b2: prisma.category.create

[backend/src/index.ts:2458](../../backend/src/index.ts#L2458); runtime; Create; owner FN-bab7f28f4ae1; inspect enclosing serializable/$transaction callback.

```ts
prisma.category.create({
            data: { name: name.trim() }
        })
```

## DB-28f76ecbf63d: prisma.category.update

[backend/src/index.ts:2478](../../backend/src/index.ts#L2478); runtime; Update; owner FN-33191b0148fa; inspect enclosing serializable/$transaction callback.

```ts
prisma.category.update({
            where: { id: categoryId },
            data: { name: name.trim() }
        })
```

## DB-8c884dac38be: prisma.category.update

[backend/src/index.ts:2502](../../backend/src/index.ts#L2502); runtime; Update; owner FN-88aa55b7a77b; inspect enclosing serializable/$transaction callback.

```ts
prisma.category.update({
            where: { id: categoryId },
            data: { isActive: false }
        })
```

## DB-0a58fbf15b7b: prisma.serviceCategory.findMany

[backend/src/index.ts:2517](../../backend/src/index.ts#L2517); runtime; Read; owner FN-6fedbfcea8a9; inspect enclosing serializable/$transaction callback.

```ts
prisma.serviceCategory.findMany({
            where: { isActive: true },
            orderBy: { name: 'asc' }
        })
```

## DB-0d5a22a2ec2a: prisma.serviceCategory.findMany

[backend/src/index.ts:2529](../../backend/src/index.ts#L2529); runtime; Read; owner FN-6f4e1f4d0fbf; inspect enclosing serializable/$transaction callback.

```ts
prisma.serviceCategory.findMany({
            where: { isActive: true },
            orderBy: { name: 'asc' }
        })
```

## DB-33963f505dde: prisma.serviceCategory.create

[backend/src/index.ts:2547](../../backend/src/index.ts#L2547); runtime; Create; owner FN-22d5190c61fe; inspect enclosing serializable/$transaction callback.

```ts
prisma.serviceCategory.create({
            data: { name: name.trim() }
        })
```

## DB-887988546cfb: prisma.serviceCategory.update

[backend/src/index.ts:2570](../../backend/src/index.ts#L2570); runtime; Update; owner FN-86aeb98e705e; inspect enclosing serializable/$transaction callback.

```ts
prisma.serviceCategory.update({
            where: { id: categoryId },
            data: { name: name.trim() }
        })
```

## DB-f84bd184a79e: prisma.serviceCategory.update

[backend/src/index.ts:2589](../../backend/src/index.ts#L2589); runtime; Update; owner FN-952168a720a7; inspect enclosing serializable/$transaction callback.

```ts
prisma.serviceCategory.update({
            where: { id: categoryId },
            data: { isActive: false }
        })
```

## DB-1d6cddb85ed1: prisma.carryInService.findMany

[backend/src/index.ts:2604](../../backend/src/index.ts#L2604); runtime; Read; owner FN-05c661e392b9; inspect enclosing serializable/$transaction callback.

```ts
prisma.carryInService.findMany({
            orderBy: { createdAt: 'desc' }
        })
```

## DB-fba3ee0edd6c: prisma.carryInService.findUnique

[backend/src/index.ts:2652](../../backend/src/index.ts#L2652); runtime; Read; owner FN-9259df7c1d03; inspect enclosing serializable/$transaction callback.

```ts
prisma.carryInService.findUnique({ where: { id: serviceId } })
```

## DB-002a216cf80d: prisma.carryInService.update

[backend/src/index.ts:2673](../../backend/src/index.ts#L2673); runtime; Update; owner FN-9259df7c1d03; inspect enclosing serializable/$transaction callback.

```ts
prisma.carryInService.update({
            where: { id: serviceId },
            data: {
                customerName,
                phone,
                email: email || null,
                address: address || null,
                category,
                serviceDescription: serviceDescription || null
            }
        })
```

## DB-96fed6537409: prisma.carryInService.findUnique

[backend/src/index.ts:2702](../../backend/src/index.ts#L2702); runtime; Read; owner FN-a5b4507832c4; inspect enclosing serializable/$transaction callback.

```ts
prisma.carryInService.findUnique({ where: { id: serviceId } })
```

## DB-d443f399574d: prisma.carryInService.update

[backend/src/index.ts:2711](../../backend/src/index.ts#L2711); runtime; Update; owner FN-a5b4507832c4; inspect enclosing serializable/$transaction callback.

```ts
prisma.carryInService.update({
            where: { id: serviceId },
            data: {
                status: 'COMPLETED_NOT_COLLECTED',
                completedBy: req.user.username,
                completedAt: new Date(),
                completeRemark: completeRemark || null
            }
        })
```

## DB-4341381fabc5: prisma.carryInService.findUnique

[backend/src/index.ts:2738](../../backend/src/index.ts#L2738); runtime; Read; owner FN-fdde18240b45; inspect enclosing serializable/$transaction callback.

```ts
prisma.carryInService.findUnique({ where: { id: serviceId } })
```

## DB-6a0ef1cf4f24: prisma.carryInService.update

[backend/src/index.ts:2747](../../backend/src/index.ts#L2747); runtime; Update; owner FN-fdde18240b45; inspect enclosing serializable/$transaction callback.

```ts
prisma.carryInService.update({
            where: { id: serviceId },
            data: {
                status: 'COMPLETED_AND_COLLECTED',
                deliveredBy: req.user.username,
                deliveredAt: new Date(),
                deliverRemark: deliverRemark || null
            }
        })
```

## DB-a1d2477a6d3b: prisma.carryInService.findUnique

[backend/src/index.ts:2781](../../backend/src/index.ts#L2781); runtime; Read; owner FN-bc1f4ff52afb; inspect enclosing serializable/$transaction callback.

```ts
prisma.carryInService.findUnique({ where: { id: serviceId } })
```

## DB-6b6405d76ec0: prisma.carryInService.update

[backend/src/index.ts:2802](../../backend/src/index.ts#L2802); runtime; Update; owner FN-bc1f4ff52afb; inspect enclosing serializable/$transaction callback.

```ts
prisma.carryInService.update({
            where: { id: serviceId },
            data: {
                checkRemark: updatedCheckRemark,
                checkedBy: req.user.username,
                checkedAt: new Date()
            }
        })
```

## DB-a6405cda0e70: prisma.carryInService.findUnique

[backend/src/index.ts:2824](../../backend/src/index.ts#L2824); runtime; Read; owner FN-340126c96dda; inspect enclosing serializable/$transaction callback.

```ts
prisma.carryInService.findUnique({ where: { id: serviceId } })
```

## DB-36b4f660be49: prisma.carryInService.update

[backend/src/index.ts:2827](../../backend/src/index.ts#L2827); runtime; Update; owner FN-340126c96dda; inspect enclosing serializable/$transaction callback.

```ts
prisma.carryInService.update({
            where: { id: serviceId },
            data: { warrantyRemark: warrantyRemark.trim(), warrantyBy: req.user.username, warrantyAt: new Date(), repairingRemark: null, repairingBy: null, repairingAt: null }
        })
```

## DB-007f7d1b8513: prisma.carryInService.findUnique

[backend/src/index.ts:2842](../../backend/src/index.ts#L2842); runtime; Read; owner FN-4d9dff138a52; inspect enclosing serializable/$transaction callback.

```ts
prisma.carryInService.findUnique({ where: { id: serviceId } })
```

## DB-e1e13b39b4d1: prisma.carryInService.update

[backend/src/index.ts:2845](../../backend/src/index.ts#L2845); runtime; Update; owner FN-4d9dff138a52; inspect enclosing serializable/$transaction callback.

```ts
prisma.carryInService.update({
            where: { id: serviceId },
            data: { repairingRemark: repairingRemark.trim(), repairingBy: req.user.username, repairingAt: new Date(), warrantyRemark: null, warrantyBy: null, warrantyAt: null }
        })
```

## DB-c60e4737a694: prisma.user.findUnique

[backend/src/index.ts:2874](../../backend/src/index.ts#L2874); runtime; Read; owner FN-6d344b9d1761; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findUnique({ 
            where: { id: user!.id },
            select: { secretPassword: true, username: true, email: true }
        })
```

## DB-2225c1265218: prisma.carryInService.findMany

[backend/src/index.ts:2889](../../backend/src/index.ts#L2889); runtime; Read; owner FN-6d344b9d1761; inspect enclosing serializable/$transaction callback.

```ts
prisma.carryInService.findMany({
            where: { 
                id: { in: serviceIds },
                status: 'COMPLETED_AND_COLLECTED'
            }
        })
```

## DB-797f9a118a09: prisma.$transaction

[backend/src/index.ts:2901](../../backend/src/index.ts#L2901); runtime; Transaction; owner FN-6d344b9d1761; inspect enclosing serializable/$transaction callback.

```ts
prisma.$transaction([
            prisma.carryInService.deleteMany({
                where: { id: { in: servicesToDelete.map(s => s.id) } }
            }),
            prisma.serviceDeletionHistory.create({
                data: {
                    deletedBy: user!.id,
                    deletedByName: user!.username,
                    serviceCount: servicesToDelete.length
                }
            })
        ])
```

## DB-664c3397109d: prisma.carryInService.deleteMany

[backend/src/index.ts:2902](../../backend/src/index.ts#L2902); runtime; Delete; owner FN-6d344b9d1761; inspect enclosing serializable/$transaction callback.

```ts
prisma.carryInService.deleteMany({
                where: { id: { in: servicesToDelete.map(s => s.id) } }
            })
```

## DB-e758d658e831: prisma.serviceDeletionHistory.create

[backend/src/index.ts:2905](../../backend/src/index.ts#L2905); runtime; Create; owner FN-6d344b9d1761; inspect enclosing serializable/$transaction callback.

```ts
prisma.serviceDeletionHistory.create({
                data: {
                    deletedBy: user!.id,
                    deletedByName: user!.username,
                    serviceCount: servicesToDelete.length
                }
            })
```

## DB-cb70a5b6eaae: prisma.user.findMany

[backend/src/index.ts:2915](../../backend/src/index.ts#L2915); runtime; Read; owner FN-6d344b9d1761; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findMany({
            where: { 
                role: 'HOST',
                id: { not: user!.id }
            },
            select: { username: true, email: true }
        })
```

## DB-e62608220a33: prisma.notification.createMany

[backend/src/index.ts:2925](../../backend/src/index.ts#L2925); runtime; Create; owner FN-6d344b9d1761; inspect enclosing serializable/$transaction callback.

```ts
prisma.notification.createMany({
                data: otherHosts.map(host => ({
                    userId: host.username,
                    message: `${user!.username} deleted ${servicesToDelete.length} delivered services`,
                    type: 'SERVICE_BULK_DELETION',
                    isRead: false
                }))
            })
```

## DB-934dd9bdf310: prisma.publicAccessToken.findFirst

[backend/src/index.ts:2972](../../backend/src/index.ts#L2972); runtime; Read; owner FN-77a949035f73; inspect enclosing serializable/$transaction callback.

```ts
prisma.publicAccessToken.findFirst({
        where: {
            token,
            expiresAt: { gt: new Date() },
            used: false
        }
    })
```

## DB-1d498ea65a47: prisma.city.findMany

[backend/src/index.ts:2992](../../backend/src/index.ts#L2992); runtime; Read; owner FN-31787a868e33; inspect enclosing serializable/$transaction callback.

```ts
prisma.city.findMany({
            where: { isActive: true },
            select: { id: true, name: true },
            orderBy: { name: 'asc' }
        })
```

## DB-c1307566e6dd: prisma.area.findMany

[backend/src/index.ts:3013](../../backend/src/index.ts#L3013); runtime; Read; owner FN-ee834ae20b80; inspect enclosing serializable/$transaction callback.

```ts
prisma.area.findMany({
            where: whereClause,
            select: { name: true },
            orderBy: { name: 'asc' }
        })
```

## DB-20ae1f09005a: prisma.publicAccessToken.create

[backend/src/index.ts:3032](../../backend/src/index.ts#L3032); runtime; Create; owner FN-1911409159b4; inspect enclosing serializable/$transaction callback.

```ts
prisma.publicAccessToken.create({
            data: {
                token,
                expiresAt
            }
        })
```

## DB-570b234919d3: prisma.publicAccessToken.deleteMany

[backend/src/index.ts:3056](../../backend/src/index.ts#L3056); runtime; Delete; owner FN-180edd8aa20f; inspect enclosing serializable/$transaction callback.

```ts
prisma.publicAccessToken.deleteMany({
            where: {
                OR: [
                    { expiresAt: { lt: new Date() } },
                    { used: true }
                ]
            }
        })
```

## DB-542d872e625f: prisma.publicAccessToken.create

[backend/src/index.ts:3216](../../backend/src/index.ts#L3216); runtime; Create; owner FN-6b9bba5da781; inspect enclosing serializable/$transaction callback.

```ts
prisma.publicAccessToken.create({
            data: {
                token: publicToken,
                expiresAt
            }
        })
```

## DB-57730c9f69aa: prisma.publicAccessToken.updateMany

[backend/src/index.ts:3284](../../backend/src/index.ts#L3284); runtime; Update; owner FN-aea43d960d85; inspect enclosing serializable/$transaction callback.

```ts
prisma.publicAccessToken.updateMany({
                where: { token: publicToken },
                data: { used: true }
            })
```

## DB-778c66ce4514: prisma.user.findFirst

[backend/src/index.ts:3292](../../backend/src/index.ts#L3292); runtime; Read; owner FN-aea43d960d85; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findFirst({
            where: { role: 'HOST' },
            select: { id: true }
        })
```

## DB-d63075193f18: prisma.user.findFirst

[backend/src/index.ts:3298](../../backend/src/index.ts#L3298); runtime; Read; owner FN-aea43d960d85; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findFirst({
                select: { id: true }
            })
```

## DB-840e88f23cb1: prisma.salesEntry.create

[backend/src/index.ts:3306](../../backend/src/index.ts#L3306); runtime; Create; owner FN-aea43d960d85; inspect enclosing serializable/$transaction callback.

```ts
prisma.salesEntry.create({
                data: {
                    firmName,
                    gstNo: gstNo.toUpperCase(),
                    contactPerson1Name,
                    contactPerson1Number,
                    contactPerson2Name,
                    contactPerson2Number,
                    accountContactName,
                    accountContactNumber,
                    address,
                    landmark,
                    area,
                    city,
                    pincode,
                    email,
                    whatsappNumber: whatsappNumber || null,
                    createdBy: `${decoded.createdBy || 'Unknown'}(Share Link)`,
                    createdById: anyUser.id
                }
            })
```

## DB-e2ea0422c46c: prisma.salesEntry.create

[backend/src/index.ts:3338](../../backend/src/index.ts#L3338); runtime; Create; owner FN-aea43d960d85; inspect enclosing serializable/$transaction callback.

```ts
prisma.salesEntry.create({
            data: {
                firmName,
                gstNo: gstNo.toUpperCase(),
                contactPerson1Name,
                contactPerson1Number,
                contactPerson2Name,
                contactPerson2Number,
                accountContactName,
                accountContactNumber,
                address,
                landmark,
                area,
                city,
                pincode,
                email,
                whatsappNumber: whatsappNumber || null,
                createdBy: `${decoded.createdBy || 'Unknown'}(Share Link)`,
                createdById: hostUser.id
            }
        })
```

## DB-7031742d345e: prisma.salesLog.findMany

[backend/src/index.ts:3607](../../backend/src/index.ts#L3607); runtime; Read; owner FN-56d4143791f7; inspect enclosing serializable/$transaction callback.

```ts
prisma.salesLog.findMany({
            select: {
                id: true,
                salesEntryId: true,
                logType: true,
                loggedBy: true,
                loggedAt: true
            },
            orderBy: { loggedAt: 'desc' }
        })
```

## DB-e16934745b6c: prisma.salesLog.findMany

[backend/src/index.ts:3625](../../backend/src/index.ts#L3625); runtime; Read; owner FN-fb672bbf50d9; inspect enclosing serializable/$transaction callback.

```ts
prisma.salesLog.findMany({
            include: {
                salesEntry: {
                    select: { firmName: true, city: true, area: true, gstNo: true }
                }
            },
            orderBy: { loggedAt: 'desc' }
        })
```

## DB-67c8f789e52a: prisma.$queryRaw

[backend/src/index.ts:3643](../../backend/src/index.ts#L3643); runtime; Raw query; owner FN-3480ebbffad2; inspect enclosing serializable/$transaction callback.

```ts
prisma.$queryRaw(salesEntriesQuery(range))
```

## DB-758dfeb42fa1: prisma.salesEntry.findMany

[backend/src/index.ts:3662](../../backend/src/index.ts#L3662); runtime; Read; owner FN-79fc9b961211; inspect enclosing serializable/$transaction callback.

```ts
prisma.salesEntry.findMany({
            where: {
                OR: [
                    { firmName: { contains: q, mode: 'insensitive' } },
                    { contactPerson1Number: { contains: q } },
                    { contactPerson2Number: { contains: q } },
                    { gstNo: { contains: q, mode: 'insensitive' } }
                ]
            },
            select: {
                id: true,
                firmName: true,
                gstNo: true,
                contactPerson1Name: true,
                contactPerson1Number: true,
                contactPerson2Name: true,
                contactPerson2Number: true,
                accountContactName: true,
                accountContactNumber: true,
                city: true,
                area: true,
                address: true
            },
            take: 20,
            orderBy: { firmName: 'asc' }
        })
```

## DB-c996e540d904: prisma.salesEntry.findUnique

[backend/src/index.ts:3697](../../backend/src/index.ts#L3697); runtime; Read; owner FN-8da73a3d4631; inspect enclosing serializable/$transaction callback.

```ts
prisma.salesEntry.findUnique({
            where: { id: entryId },
            include: {
                logs: {
                    orderBy: { loggedAt: 'desc' }
                }
            }
        })
```

## DB-a7dca67ec1a2: prisma.salesEntry.create

[backend/src/index.ts:3725](../../backend/src/index.ts#L3725); runtime; Create; owner FN-e4bf60989db7; inspect enclosing serializable/$transaction callback.

```ts
prisma.salesEntry.create({
            data: {
                firmName,
                gstNo: gstNo.toUpperCase(),
                contactPerson1Name,
                contactPerson1Number,
                contactPerson2Name,
                contactPerson2Number,
                accountContactName,
                accountContactNumber,
                address,
                landmark,
                area: area ? capitalize(area) : area,
                city: capitalize(city),
                pincode,
                email,
                whatsappNumber: whatsappNumber || null,
                createdBy: req.user!.username,
                createdById: req.user!.id
            }
        })
```

## DB-cba504b8a880: prisma.salesEntry.findUnique

[backend/src/index.ts:3761](../../backend/src/index.ts#L3761); runtime; Read; owner FN-1a3f875c56dd; inspect enclosing serializable/$transaction callback.

```ts
prisma.salesEntry.findUnique({ where: { id: entryId } })
```

## DB-115b693eede7: prisma.salesLog.create

[backend/src/index.ts:3764](../../backend/src/index.ts#L3764); runtime; Create; owner FN-1a3f875c56dd; inspect enclosing serializable/$transaction callback.

```ts
prisma.salesLog.create({
            data: {
                salesEntryId: entryId,
                logType: 'VISIT',
                remark,
                latitude: latitude || null,
                longitude: longitude || null,
                locationAccuracy: locationAccuracy || null,
                loggedBy: req.user!.username,
                loggedById: req.user!.id
            }
        })
```

## DB-73c2652b9f24: prisma.salesEntry.findUnique

[backend/src/index.ts:3793](../../backend/src/index.ts#L3793); runtime; Read; owner FN-cd02d6002f47; inspect enclosing serializable/$transaction callback.

```ts
prisma.salesEntry.findUnique({ where: { id: entryId } })
```

## DB-8fb6a4214fb9: prisma.salesLog.create

[backend/src/index.ts:3796](../../backend/src/index.ts#L3796); runtime; Create; owner FN-cd02d6002f47; inspect enclosing serializable/$transaction callback.

```ts
prisma.salesLog.create({
            data: {
                salesEntryId: entryId,
                logType: 'CALL',
                callType,
                remark,
                loggedBy: req.user!.username,
                loggedById: req.user!.id
            }
        })
```

## DB-660ddecf9804: prisma.salesEntry.update

[backend/src/index.ts:3836](../../backend/src/index.ts#L3836); runtime; Update; owner FN-5a40ae2fbcc7; inspect enclosing serializable/$transaction callback.

```ts
prisma.salesEntry.update({
            where: { id: entryId },
            data: updateData
        })
```

## DB-2258d4ecd9cc: prisma.$queryRaw

[backend/src/index.ts:3841](../../backend/src/index.ts#L3841); runtime; Raw query; owner FN-5a40ae2fbcc7; inspect enclosing serializable/$transaction callback.

```ts
prisma.$queryRaw<any[]>`
            SELECT 
                se.*,
                COUNT(CASE WHEN sl."logType" = 'VISIT' THEN 1 END)::int as "visitCount",
                COUNT(CASE WHEN sl."logType" = 'CALL' THEN 1 END)::int as "callCount"
            FROM "SalesEntry" se
            LEFT JOIN "SalesLog" sl ON se.id = sl."salesEntryId"
            WHERE se.id = ${entryId}
            GROUP BY se.id
        `
```

## DB-313a6ae52901: prisma.brand.findMany

[backend/src/index.ts:3867](../../backend/src/index.ts#L3867); runtime; Read; owner FN-7f7461a3e565; inspect enclosing serializable/$transaction callback.

```ts
prisma.brand.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } })
```

## DB-d9269a54ef1d: prisma.user.findUnique

[backend/src/index.ts:3879](../../backend/src/index.ts#L3879); runtime; Read; owner FN-3b06c4434a96; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findUnique({ where: { id: req.user!.id }, select: { secretPassword: true } })
```

## DB-1b46954d466e: prisma.brand.findFirst

[backend/src/index.ts:3884](../../backend/src/index.ts#L3884); runtime; Read; owner FN-3b06c4434a96; inspect enclosing serializable/$transaction callback.

```ts
prisma.brand.findFirst({ where: { name: { equals: normalizedName, mode: 'insensitive' } } })
```

## DB-d203ffb0bf97: prisma.brand.update

[backend/src/index.ts:3887](../../backend/src/index.ts#L3887); runtime; Update; owner FN-3b06c4434a96; inspect enclosing serializable/$transaction callback.

```ts
prisma.brand.update({ where: { id: existing.id }, data: { isActive: true, name: normalizedName } })
```

## DB-54cc01ea006b: prisma.brand.create

[backend/src/index.ts:3891](../../backend/src/index.ts#L3891); runtime; Create; owner FN-3b06c4434a96; inspect enclosing serializable/$transaction callback.

```ts
prisma.brand.create({ data: { name: normalizedName } })
```

## DB-70799c8db9a5: prisma.user.findUnique

[backend/src/index.ts:3905](../../backend/src/index.ts#L3905); runtime; Read; owner FN-ba7d31ba8fbb; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findUnique({ where: { id: req.user!.id }, select: { secretPassword: true } })
```

## DB-b578efc3a6b2: prisma.brand.update

[backend/src/index.ts:3910](../../backend/src/index.ts#L3910); runtime; Update; owner FN-ba7d31ba8fbb; inspect enclosing serializable/$transaction callback.

```ts
prisma.brand.update({ where: { id: brandId }, data: { name: normalizedName } })
```

## DB-321fb5004adb: prisma.user.findUnique

[backend/src/index.ts:3924](../../backend/src/index.ts#L3924); runtime; Read; owner FN-de9fcf262627; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findUnique({ where: { id: req.user!.id }, select: { secretPassword: true } })
```

## DB-865786e1b86e: prisma.brand.findUnique

[backend/src/index.ts:3928](../../backend/src/index.ts#L3928); runtime; Read; owner FN-de9fcf262627; inspect enclosing serializable/$transaction callback.

```ts
prisma.brand.findUnique({ where: { id: brandId } })
```

## DB-c847a300a041: prisma.user.findMany

[backend/src/index.ts:3931](../../backend/src/index.ts#L3931); runtime; Read; owner FN-de9fcf262627; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findMany({ where: { brandName: brand.name, role: 'COMPANY_BASED_ACCESS' }, select: { username: true } })
```

## DB-d59f6519083d: prisma.brand.update

[backend/src/index.ts:3932](../../backend/src/index.ts#L3932); runtime; Update; owner FN-de9fcf262627; inspect enclosing serializable/$transaction callback.

```ts
prisma.brand.update({ where: { id: brandId }, data: { isActive: false } })
```

## DB-aecffbbfb242: prisma.user.updateMany

[backend/src/index.ts:3935](../../backend/src/index.ts#L3935); runtime; Update; owner FN-de9fcf262627; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.updateMany({
            where: { brandName: brand.name, role: 'COMPANY_BASED_ACCESS' },
            data: { brandName: null }
        })
```

## DB-ba8fb4cf1205: prisma.brandProduct.findMany

[backend/src/index.ts:3954](../../backend/src/index.ts#L3954); runtime; Read; owner FN-1fc79bdbbea1; inspect enclosing serializable/$transaction callback.

```ts
prisma.brandProduct.findMany({
            where: { brandName },
            select: { id: true, code: true, configuration: true },
            orderBy: { code: 'asc' }
        })
```

## DB-574e55847fe5: tx.brand.findFirst

[backend/src/index.ts:3985](../../backend/src/index.ts#L3985); runtime; Read; owner FN-ca41bda15f45; transaction client.

```ts
tx.brand.findFirst({ where: { name: brandName, isActive: true } })
```

## DB-e76138e3a64b: tx.brandProduct.deleteMany

[backend/src/index.ts:3987](../../backend/src/index.ts#L3987); runtime; Delete; owner FN-ca41bda15f45; transaction client.

```ts
tx.brandProduct.deleteMany({ where: { brandName } })
```

## DB-1a8615404934: tx.brandProduct.createMany

[backend/src/index.ts:3988](../../backend/src/index.ts#L3988); runtime; Create; owner FN-ca41bda15f45; transaction client.

```ts
tx.brandProduct.createMany({ data, skipDuplicates: mode === 'merge' })
```

## DB-b99f355b0e48: prisma.brandProduct.deleteMany

[backend/src/index.ts:4003](../../backend/src/index.ts#L4003); runtime; Delete; owner FN-e22721843c7a; inspect enclosing serializable/$transaction callback.

```ts
prisma.brandProduct.deleteMany({ where: { brandName } })
```

## DB-77d7a34c8023: prisma.location.findMany

[backend/src/index.ts:4016](../../backend/src/index.ts#L4016); runtime; Read; owner FN-475d36195027; inspect enclosing serializable/$transaction callback.

```ts
prisma.location.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } })
```

## DB-dd796a4647d8: prisma.user.findUnique

[backend/src/index.ts:4028](../../backend/src/index.ts#L4028); runtime; Read; owner FN-8f082b2b1ab8; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findUnique({ where: { id: req.user!.id }, select: { secretPassword: true } })
```

## DB-2bf0d14cde73: prisma.location.findFirst

[backend/src/index.ts:4033](../../backend/src/index.ts#L4033); runtime; Read; owner FN-8f082b2b1ab8; inspect enclosing serializable/$transaction callback.

```ts
prisma.location.findFirst({ where: { name: { equals: normalizedName, mode: 'insensitive' } } })
```

## DB-9a7f83fbbfbc: prisma.location.update

[backend/src/index.ts:4036](../../backend/src/index.ts#L4036); runtime; Update; owner FN-8f082b2b1ab8; inspect enclosing serializable/$transaction callback.

```ts
prisma.location.update({ where: { id: existing.id }, data: { isActive: true, name: normalizedName } })
```

## DB-2a56e9467498: prisma.location.create

[backend/src/index.ts:4040](../../backend/src/index.ts#L4040); runtime; Create; owner FN-8f082b2b1ab8; inspect enclosing serializable/$transaction callback.

```ts
prisma.location.create({ data: { name: normalizedName } })
```

## DB-18793a6986f1: prisma.user.findUnique

[backend/src/index.ts:4054](../../backend/src/index.ts#L4054); runtime; Read; owner FN-1ca6ddf11eea; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findUnique({ where: { id: req.user!.id }, select: { secretPassword: true } })
```

## DB-d0c5087d5763: prisma.location.update

[backend/src/index.ts:4059](../../backend/src/index.ts#L4059); runtime; Update; owner FN-1ca6ddf11eea; inspect enclosing serializable/$transaction callback.

```ts
prisma.location.update({ where: { id: locationId }, data: { name: normalizedName } })
```

## DB-1f57dbcc9828: prisma.user.findUnique

[backend/src/index.ts:4073](../../backend/src/index.ts#L4073); runtime; Read; owner FN-01077a8d1fb1; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findUnique({ where: { id: req.user!.id }, select: { secretPassword: true } })
```

## DB-ac8e6c26ed7f: prisma.location.findUnique

[backend/src/index.ts:4077](../../backend/src/index.ts#L4077); runtime; Read; owner FN-01077a8d1fb1; inspect enclosing serializable/$transaction callback.

```ts
prisma.location.findUnique({ where: { id: locationId } })
```

## DB-c9319b8abc0f: prisma.location.update

[backend/src/index.ts:4079](../../backend/src/index.ts#L4079); runtime; Update; owner FN-01077a8d1fb1; inspect enclosing serializable/$transaction callback.

```ts
prisma.location.update({ where: { id: locationId }, data: { isActive: false } })
```

## DB-f68b1ef9d39e: prisma.order.findMany

[backend/src/index.ts:4082](../../backend/src/index.ts#L4082); runtime; Read; owner FN-01077a8d1fb1; inspect enclosing serializable/$transaction callback.

```ts
prisma.order.findMany({
            where: { dispatchFrom: { contains: location.name } },
            include: {
                salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                holds: { orderBy: { heldAt: 'asc' } }
            }
        })
```

## DB-63569191595f: prisma.order.update

[backend/src/index.ts:4091](../../backend/src/index.ts#L4091); runtime; Update; owner FN-01077a8d1fb1; inspect enclosing serializable/$transaction callback.

```ts
prisma.order.update({
                where: { id: order.id },
                data: { dispatchFrom: remaining || null },
                include: {
                    salesEntry: { select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true } },
                    holds: { orderBy: { heldAt: 'asc' } }
                }
            })
```

## DB-3a21fa7f959e: prisma.order.findMany

[backend/src/index.ts:4125](../../backend/src/index.ts#L4125); runtime; Read; owner FN-0c0ae7f017a1; inspect enclosing serializable/$transaction callback.

```ts
prisma.order.findMany({
            where,
            include: {
                salesEntry: {
                    select: {
                        id: true,
                        firmName: true,
                        city: true,
                        area: true,
                        contactPerson1Name: true,
                        contactPerson1Number: true,
                        gstNo: true
                    }
                },
                holds: { orderBy: { heldAt: 'asc' } }
            },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }]
        })
```

## DB-5e543c6d18a2: prisma.brand.findFirst

[backend/src/index.ts:4167](../../backend/src/index.ts#L4167); runtime; Read; owner FN-a09d3c4c5547; inspect enclosing serializable/$transaction callback.

```ts
prisma.brand.findFirst({ where: { name: orderBrandName.trim(), isActive: true } })
```

## DB-44bfe33f5f99: prisma.salesEntry.findUnique

[backend/src/index.ts:4170](../../backend/src/index.ts#L4170); runtime; Read; owner FN-a09d3c4c5547; inspect enclosing serializable/$transaction callback.

```ts
prisma.salesEntry.findUnique({ where: { id: Number(salesEntryId) } })
```

## DB-3e834bee2864: prisma.order.create

[backend/src/index.ts:4173](../../backend/src/index.ts#L4173); runtime; Create; owner FN-a09d3c4c5547; inspect enclosing serializable/$transaction callback.

```ts
prisma.order.create({
            data: {
                salesEntryId: Number(salesEntryId),
                orderRemark: orderRemark.trim(),
                calledBy: ORDER_ACTION_ROLES.includes(req.user.role) ? (calledBy || null) : null,
                dispatchFrom: dispatchFrom || null,
                brandName: orderBrandName!.trim(),
                status: 'PENDING',
                createdBy: req.user.username,
                createdById: req.user.id
            },
            include: {
                salesEntry: {
                    select: { id: true, firmName: true, city: true, area: true, contactPerson1Name: true, contactPerson1Number: true, gstNo: true }
                },
                holds: true
            }
        })
```

## DB-a2e31d776100: tx.order.findUnique

[backend/src/index.ts:4209](../../backend/src/index.ts#L4209); runtime; Read; owner FN-ef40237511a3; transaction client.

```ts
tx.order.findUnique({ where: { id: orderId } })
```

## DB-70d8e26912a2: tx.brand.findFirst

[backend/src/index.ts:4212](../../backend/src/index.ts#L4212); runtime; Read; owner FN-ef40237511a3; transaction client.

```ts
tx.brand.findFirst({ where: { name: brandName.trim(), isActive: true } })
```

## DB-2065b8757cc3: tx.order.update

[backend/src/index.ts:4215](../../backend/src/index.ts#L4215); runtime; Update; owner FN-ef40237511a3; transaction client.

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

## DB-3f69870b1c6a: tx.order.findUnique

[backend/src/index.ts:4250](../../backend/src/index.ts#L4250); runtime; Read; owner FN-fcb861102e72; transaction client.

```ts
tx.order.findUnique({ where: { id: orderId } })
```

## DB-5b3efff07ee1: tx.orderHold.create

[backend/src/index.ts:4255](../../backend/src/index.ts#L4255); runtime; Create; owner FN-fcb861102e72; transaction client.

```ts
tx.orderHold.create({
                data: {
                    orderId,
                    remark: remark.trim(),
                    heldBy: req.user!.username,
                    heldById: req.user!.id
                }
            })
```

## DB-16882fd6954b: tx.order.update

[backend/src/index.ts:4263](../../backend/src/index.ts#L4263); runtime; Update; owner FN-fcb861102e72; transaction client.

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

## DB-35df146aa87e: tx.order.findUnique

[backend/src/index.ts:4293](../../backend/src/index.ts#L4293); runtime; Read; owner FN-d073969d2774; transaction client.

```ts
tx.order.findUnique({ where: { id: orderId } })
```

## DB-c3be8de7f15a: tx.order.update

[backend/src/index.ts:4298](../../backend/src/index.ts#L4298); runtime; Update; owner FN-d073969d2774; transaction client.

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

## DB-6cc4449bd5e4: tx.order.findUnique

[backend/src/index.ts:4333](../../backend/src/index.ts#L4333); runtime; Read; owner FN-317fb12ae896; transaction client.

```ts
tx.order.findUnique({ where: { id: orderId } })
```

## DB-00110fbec2f4: tx.order.update

[backend/src/index.ts:4338](../../backend/src/index.ts#L4338); runtime; Update; owner FN-317fb12ae896; transaction client.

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

## DB-4ff69942157e: tx.order.findUnique

[backend/src/index.ts:4369](../../backend/src/index.ts#L4369); runtime; Read; owner FN-97f24826d487; transaction client.

```ts
tx.order.findUnique({ where: { id: orderId } })
```

## DB-079575687756: tx.order.update

[backend/src/index.ts:4375](../../backend/src/index.ts#L4375); runtime; Update; owner FN-97f24826d487; transaction client.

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

## DB-e47f9b3e754b: tx.order.findUnique

[backend/src/index.ts:4411](../../backend/src/index.ts#L4411); runtime; Read; owner FN-651795d60d71; transaction client.

```ts
tx.order.findUnique({ where: { id: orderId } })
```

## DB-d38c57a6e5fa: tx.orderHold.create

[backend/src/index.ts:4423](../../backend/src/index.ts#L4423); runtime; Create; owner FN-651795d60d71; transaction client.

```ts
tx.orderHold.create({
                    data: {
                        orderId,
                        remark: remark.trim(),
                        heldBy: req.user!.username,
                        heldById: req.user!.id
                    }
                })
```

## DB-6f04d8452293: tx.order.update

[backend/src/index.ts:4438](../../backend/src/index.ts#L4438); runtime; Update; owner FN-651795d60d71; transaction client.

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

## DB-6230680ae69c: prisma.$disconnect

[backend/src/index.ts:4520](../../backend/src/index.ts#L4520); runtime; Connection; owner FN-a1f596f156f6; inspect enclosing serializable/$transaction callback.

```ts
prisma.$disconnect()
```

## DB-785b70183ebd: prisma.$disconnect

[backend/src/index.ts:4536](../../backend/src/index.ts#L4536); runtime; Connection; owner FN-396ed491237f; inspect enclosing serializable/$transaction callback.

```ts
prisma.$disconnect()
```

## DB-7c5fb7aeb7f2: prisma.customer.findUnique

[backend/src/services/customerHistory.ts:28](../../backend/src/services/customerHistory.ts#L28); runtime; Read; owner FN-d06a75778091; inspect enclosing serializable/$transaction callback.

```ts
prisma.customer.findUnique({ where: { id: customerId }, select: { id: true, phone: true } })
```

## DB-b5bc27a26e83: prisma.call.findMany

[backend/src/services/customerHistory.ts:36](../../backend/src/services/customerHistory.ts#L36); runtime; Read; owner FN-d06a75778091; inspect enclosing serializable/$transaction callback.

```ts
prisma.call.findMany({ where: { AND: callConditions }, take: limit + 1, orderBy: { id: 'desc' } })
```

## DB-4085a4b81535: prisma.carryInService.findMany

[backend/src/services/customerHistory.ts:37](../../backend/src/services/customerHistory.ts#L37); runtime; Read; owner FN-d06a75778091; inspect enclosing serializable/$transaction callback.

```ts
prisma.carryInService.findMany({ where: { AND: serviceConditions }, take: limit + 1, orderBy: { id: 'desc' } })
```

## DB-580c3e557b22: tx.customer.upsert

[backend/src/services/interactions.ts:5](../../backend/src/services/interactions.ts#L5); runtime; Upsert (Create or Update); owner FN-52fe64bf170f; transaction client.

```ts
tx.customer.upsert({
            where: { phone: data.phone }, update: { phone: data.phone },
            create: { name: data.customerName, phone: data.phone, email: data.email ?? null, address: data.address ?? null }
        })
```

## DB-925648932c30: tx.call.create

[backend/src/services/interactions.ts:9](../../backend/src/services/interactions.ts#L9); runtime; Create; owner FN-52fe64bf170f; transaction client.

```ts
tx.call.create({ data: { ...data, customerId: customer.id } })
```

## DB-957984810589: tx.customer.update

[backend/src/services/interactions.ts:10](../../backend/src/services/interactions.ts#L10); runtime; Update; owner FN-52fe64bf170f; transaction client.

```ts
tx.customer.update({ where: { id: customer.id }, data: {
            outsideCalls: { increment: 1 }, totalInteractions: { increment: 1 },
            lastCallDate: new Date(), lastActivityDate: new Date()
        } })
```

## DB-7e9e91b2dd64: tx.customer.upsert

[backend/src/services/interactions.ts:19](../../backend/src/services/interactions.ts#L19); runtime; Upsert (Create or Update); owner FN-5d1a1e5350e6; transaction client.

```ts
tx.customer.upsert({
            where: { phone: data.phone }, update: { phone: data.phone },
            create: { name: data.customerName, phone: data.phone, email: data.email ?? null, address: data.address ?? null }
        })
```

## DB-b0d709c854cf: tx.carryInService.create

[backend/src/services/interactions.ts:23](../../backend/src/services/interactions.ts#L23); runtime; Create; owner FN-5d1a1e5350e6; transaction client.

```ts
tx.carryInService.create({ data: { ...data, customerId: customer.id } })
```

## DB-556768fefeee: tx.customer.update

[backend/src/services/interactions.ts:24](../../backend/src/services/interactions.ts#L24); runtime; Update; owner FN-5d1a1e5350e6; transaction client.

```ts
tx.customer.update({ where: { id: customer.id }, data: {
            carryInServices: { increment: 1 }, totalInteractions: { increment: 1 },
            lastServiceDate: new Date(), lastActivityDate: new Date()
        } })
```

## DB-a31de09c11ba: prisma.user.findUnique

[backend/src/utils/accountVerification.ts:10](../../backend/src/utils/accountVerification.ts#L10); runtime; Read; owner FN-32dc2bd8a968; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true, secretPassword: true } })
```

## DB-092e9f3c15d1: tx.user.findUnique

[backend/src/utils/accountVerification.ts:19](../../backend/src/utils/accountVerification.ts#L19); runtime; Read; owner FN-faa8f46f6358; transaction client.

```ts
tx.user.findUnique({ where: { id: verified.id }, select: { role: true, secretPassword: true } })
```

## DB-27bed0eade07: prisma.authAttempt.findUnique

[backend/src/utils/progressiveLimiter.ts:112](../../backend/src/utils/progressiveLimiter.ts#L112); runtime; Read; owner FN-cd7e9d60afe5; inspect enclosing serializable/$transaction callback.

```ts
prisma.authAttempt.findUnique({
      where: { key }
    })
```

## DB-e0aacade2b65: tx.authAttempt.findUnique

[backend/src/utils/progressiveLimiter.ts:181](../../backend/src/utils/progressiveLimiter.ts#L181); runtime; Read; owner FN-8405fa95f5b5; transaction client.

```ts
tx.authAttempt.findUnique({
        where: { key }
      })
```

## DB-9faa7d61b766: tx.authAttempt.upsert

[backend/src/utils/progressiveLimiter.ts:211](../../backend/src/utils/progressiveLimiter.ts#L211); runtime; Upsert (Create or Update); owner FN-8405fa95f5b5; transaction client.

```ts
tx.authAttempt.upsert({
        where: { key },
        create: {
          key,
          failedAttempts: newFailedAttempts,
          firstFailedAt,
          lastFailedAt: now,
          lockedUntil
        },
        update: {
          failedAttempts: newFailedAttempts,
          firstFailedAt,
          lastFailedAt: now,
          lockedUntil
        }
      })
```

## DB-a4ea8cb3a434: prisma.authAttempt.deleteMany

[backend/src/utils/progressiveLimiter.ts:271](../../backend/src/utils/progressiveLimiter.ts#L271); runtime; Delete; owner FN-6a1d1871b3f6; inspect enclosing serializable/$transaction callback.

```ts
prisma.authAttempt.deleteMany({
      where: { key }
    })
```

## DB-fb6c91691d5f: prisma.user.findUnique

[backend/src/utils/sessionAuth.ts:42](../../backend/src/utils/sessionAuth.ts#L42); runtime; Read; owner FN-018604397075; inspect enclosing serializable/$transaction callback.

```ts
prisma.user.findUnique({
        where: { id: payload.id },
        select: { id: true, username: true, role: true, brandName: true, password: true, email: true, phone: true, createdAt: true }
    })
```

## DB-7d327307f0aa: prisma.$transaction

[backend/src/utils/transaction.ts:5](../../backend/src/utils/transaction.ts#L5); runtime; Transaction; owner FN-c0135c45879c; inspect enclosing serializable/$transaction callback.

```ts
prisma.$transaction(operation, {
                isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
                maxWait: 5000,
                timeout: 10000
            })
```

## DB-09e9cf0b392e: prisma.$transaction

[backend/tests/reports.database.test.ts:11](../../backend/tests/reports.database.test.ts#L11); test; Transaction; owner FN-c2731dd55e42; inspect enclosing serializable/$transaction callback.

```ts
prisma.$transaction(async tx => {
            await tx.$executeRaw`SET TRANSACTION READ ONLY`;
            // Reference checks stay bounded; this test does not benchmark production load.
            const [entryCount, callCount] = await Promise.all([tx.salesEntry.count(), tx.call.count()]);
            assert.ok(entryCount <= 1000 && callCount <= 10000, 'Use an isolated test database for larger fixtures');
            const reports = await tx.$queryRaw<any[]>(engineerAnalyticsQuery());
            for (const row of reports) {
                const calls = await tx.call.findMany({ where: { assignedTo: row.name }, select: { status: true, assignedAt: true, completedAt: true } });
                const completed = calls.filter(c => c.status === 'COMPLETED');
                const timed = completed.filter(c => c.assignedAt && c.completedAt);
                const avg = timed.length ? timed.reduce((sum, c) => sum + (c.completedAt!.getTime() - c.assignedAt!.getTime()) / 3600000, 0) / timed.length : 0;
                assert.equal(row.totalAssigned, calls.length);
                assert.equal(row.completed, completed.length);
                assert.ok(Math.abs(row.avgResolutionTime - avg) < 0.000001);
            }
            const rows = await tx.$queryRaw<any[]>(salesEntriesQuery({}));
            assert.equal(rows.length, entryCount);
            for (const row of rows) {
                const logs = await tx.salesLog.findMany({ where: { salesEntryId: row.id }, orderBy: [{ loggedAt: 'desc' }, { id: 'desc' }] });
                assert.equal(row.visitCount, logs.filter(l => l.logType === 'VISIT').length);
                assert.equal(row.callCount, logs.filter(l => l.logType === 'CALL').length);
                assert.equal(row.lastLogType, logs[0]?.logType ?? null);
                assert.equal(row.lastLoggedAt?.getTime() ?? null, logs[0]?.loggedAt.getTime() ?? null);
                assert.equal(row.lastVisitDate?.getTime() ?? null, logs.find(l => l.logType === 'VISIT')?.loggedAt.getTime() ?? null);
                assert.equal(row.lastCallDate?.getTime() ?? null, logs.find(l => l.logType === 'CALL')?.loggedAt.getTime() ?? null);
            }
            const range = parseDateRange('2026-12-12', '2026-12-12');
            const filtered = await tx.$queryRaw<any[]>(salesEntriesQuery(range));
            assert.equal(filtered.length, await tx.salesEntry.count({ where: { createdAt: range } }));
        }, { isolationLevel: 'RepeatableRead', timeout: 30000 })
```

## DB-3e2f42548943: tx.$executeRaw

[backend/tests/reports.database.test.ts:12](../../backend/tests/reports.database.test.ts#L12); test; Raw query; owner FN-277d4626e322; transaction client.

```ts
tx.$executeRaw`SET TRANSACTION READ ONLY`
```

## DB-cd0f418a10cf: tx.salesEntry.count

[backend/tests/reports.database.test.ts:14](../../backend/tests/reports.database.test.ts#L14); test; Read; owner FN-277d4626e322; transaction client.

```ts
tx.salesEntry.count()
```

## DB-b7e64e15d4a4: tx.call.count

[backend/tests/reports.database.test.ts:14](../../backend/tests/reports.database.test.ts#L14); test; Read; owner FN-277d4626e322; transaction client.

```ts
tx.call.count()
```

## DB-4fd94e92e551: tx.$queryRaw

[backend/tests/reports.database.test.ts:16](../../backend/tests/reports.database.test.ts#L16); test; Raw query; owner FN-277d4626e322; transaction client.

```ts
tx.$queryRaw<any[]>(engineerAnalyticsQuery())
```

## DB-11063152b93f: tx.call.findMany

[backend/tests/reports.database.test.ts:18](../../backend/tests/reports.database.test.ts#L18); test; Read; owner FN-277d4626e322; transaction client.

```ts
tx.call.findMany({ where: { assignedTo: row.name }, select: { status: true, assignedAt: true, completedAt: true } })
```

## DB-c44863f4502d: tx.$queryRaw

[backend/tests/reports.database.test.ts:26](../../backend/tests/reports.database.test.ts#L26); test; Raw query; owner FN-277d4626e322; transaction client.

```ts
tx.$queryRaw<any[]>(salesEntriesQuery({}))
```

## DB-4107f82c3761: tx.salesLog.findMany

[backend/tests/reports.database.test.ts:29](../../backend/tests/reports.database.test.ts#L29); test; Read; owner FN-277d4626e322; transaction client.

```ts
tx.salesLog.findMany({ where: { salesEntryId: row.id }, orderBy: [{ loggedAt: 'desc' }, { id: 'desc' }] })
```

## DB-c68f124f5392: tx.$queryRaw

[backend/tests/reports.database.test.ts:38](../../backend/tests/reports.database.test.ts#L38); test; Raw query; owner FN-277d4626e322; transaction client.

```ts
tx.$queryRaw<any[]>(salesEntriesQuery(range))
```

## DB-5fa88d196765: tx.salesEntry.count

[backend/tests/reports.database.test.ts:39](../../backend/tests/reports.database.test.ts#L39); test; Read; owner FN-277d4626e322; transaction client.

```ts
tx.salesEntry.count({ where: { createdAt: range } })
```

## DB-4741e8d42678: prisma.$disconnect

[backend/tests/reports.database.test.ts:41](../../backend/tests/reports.database.test.ts#L41); test; Connection; owner FN-c2731dd55e42; inspect enclosing serializable/$transaction callback.

```ts
prisma.$disconnect()
```

## Models, fields, constraints and relationships

### MODEL-001: User

[backend/prisma/schema.prisma:10](../../backend/prisma/schema.prisma#L10)

```prisma
model User {
  id                     Int                      @id @default(autoincrement())
  username               String                   @unique
  password               String
  email                  String                   @unique
  phone                  String                   @unique
  createdAt              DateTime                 @default(now())
  role                   String
  secretPassword         String                   @default("[REDACTED_DEFAULT_SECRET]")
  brandName              String?                  @db.VarChar(100)
  deletionHistory        DeletionHistory[]
  orders                 Order[]
  orderHolds             OrderHold[]
  salesEntries           SalesEntry[]
  salesLogs              SalesLog[]
  serviceDeletionHistory ServiceDeletionHistory[]
}
```

### MODEL-002: Call

[backend/prisma/schema.prisma:28](../../backend/prisma/schema.prisma#L28)

```prisma
model Call {
  id             Int       @id @default(autoincrement())
  problem        String
  category       String
  status         String
  assignedTo     String?
  assignedAt     DateTime?
  createdBy      String
  createdAt      DateTime  @default(now())
  completedBy    String?
  completedAt    DateTime?
  customerId     Int?
  address        String?
  customerName   String
  email          String?
  phone          String
  remark         String?
  engineerRemark String?
  assignedBy     String?
  callCount      Int       @default(1)
  lastCalledAt   DateTime  @default(now())
  visitedAt      DateTime?
  visitedBy      String?
  visitedRemark  String?
  dcCompletedAt  DateTime?
  dcCompletedBy  String?
  dcRemark       String?
  dcRequired     Boolean   @default(false)
  dcStatus       String?
  customer       Customer? @relation(fields: [customerId], references: [id])

  @@index([assignedTo])
  @@index([createdBy])
  @@index([phone, category, status])
  @@index([dcRequired, dcStatus])
}
```

### MODEL-003: Customer

[backend/prisma/schema.prisma:65](../../backend/prisma/schema.prisma#L65)

```prisma
model Customer {
  id                Int              @id @default(autoincrement())
  name              String
  phone             String           @unique
  email             String?
  address           String?
  createdAt         DateTime         @default(now())
  outsideCalls      Int              @default(0)
  carryInServices   Int              @default(0)
  totalInteractions Int              @default(0)
  lastCallDate      DateTime?
  lastServiceDate   DateTime?
  lastActivityDate  DateTime?
  calls             Call[]
  services          CarryInService[]
}
```

### MODEL-004: Notification

[backend/prisma/schema.prisma:82](../../backend/prisma/schema.prisma#L82)

```prisma
model Notification {
  id        Int      @id @default(autoincrement())
  userId    String
  message   String
  type      String
  isRead    Boolean  @default(false)
  createdAt DateTime @default(now())
  callId    Int?

  @@index([userId, isRead])
}
```

### MODEL-005: City

[backend/prisma/schema.prisma:94](../../backend/prisma/schema.prisma#L94)

```prisma
model City {
  id        Int      @id @default(autoincrement())
  name      String   @unique
  isActive  Boolean  @default(true)
  createdAt DateTime @default(now()) @db.Timestamp(6)
  updatedAt DateTime @updatedAt @db.Timestamp(6)
  areas     Area[]

  @@index([name])
}
```

### MODEL-006: Area

[backend/prisma/schema.prisma:105](../../backend/prisma/schema.prisma#L105)

```prisma
model Area {
  id        Int      @id @default(autoincrement())
  name      String
  cityId    Int
  isActive  Boolean  @default(true)
  createdAt DateTime @default(now()) @db.Timestamp(6)
  updatedAt DateTime @updatedAt @db.Timestamp(6)
  city      City     @relation(fields: [cityId], references: [id], onDelete: Cascade)

  @@unique([name, cityId])
  @@index([cityId])
  @@index([name])
}
```

### MODEL-007: Category

[backend/prisma/schema.prisma:119](../../backend/prisma/schema.prisma#L119)

```prisma
model Category {
  id        Int      @id @default(autoincrement())
  name      String   @unique
  isActive  Boolean  @default(true)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```

### MODEL-008: ServiceCategory

[backend/prisma/schema.prisma:127](../../backend/prisma/schema.prisma#L127)

```prisma
model ServiceCategory {
  id        Int      @id @default(autoincrement())
  name      String   @unique
  isActive  Boolean  @default(true)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```

### MODEL-009: CarryInService

[backend/prisma/schema.prisma:135](../../backend/prisma/schema.prisma#L135)

```prisma
model CarryInService {
  id                 Int       @id @default(autoincrement())
  customerName       String
  phone              String
  email              String?
  address            String?
  category           String
  serviceDescription String?
  status             String    @default("PENDING")
  customerId         Int?
  createdBy          String
  createdAt          DateTime  @default(now())
  completedBy        String?
  completedAt        DateTime?
  completeRemark     String?
  deliveredBy        String?
  deliveredAt        DateTime?
  deliverRemark      String?
  checkRemark        String?
  checkedBy          String?
  checkedAt          DateTime? @db.Timestamp(6)
  repairingAt        DateTime? @db.Timestamp(6)
  repairingBy        String?
  repairingRemark    String?
  warrantyAt         DateTime? @db.Timestamp(6)
  warrantyBy         String?
  warrantyRemark     String?
  customer           Customer? @relation(fields: [customerId], references: [id])

  @@index([phone])
  @@index([status])
  @@index([createdBy])
}
```

### MODEL-010: OtpToken

[backend/prisma/schema.prisma:169](../../backend/prisma/schema.prisma#L169)

```prisma
model OtpToken {
  id        Int      @id @default(autoincrement())
  email     String
  otp       String
  token     String   @unique
  expiresAt DateTime
  used      Boolean  @default(false)
  createdAt DateTime @default(now())

  @@index([email, token])
  @@index([expiresAt])
}
```

### MODEL-011: DeletionHistory

[backend/prisma/schema.prisma:182](../../backend/prisma/schema.prisma#L182)

```prisma
model DeletionHistory {
  id            Int      @id @default(autoincrement())
  deletedBy     Int
  deletedByName String
  deletedAt     DateTime @default(now())
  callCount     Int
  user          User     @relation(fields: [deletedBy], references: [id], onDelete: Cascade)

  @@index([deletedBy])
  @@index([deletedAt])
}
```

### MODEL-012: ServiceDeletionHistory

[backend/prisma/schema.prisma:194](../../backend/prisma/schema.prisma#L194)

```prisma
model ServiceDeletionHistory {
  id            Int      @id @default(autoincrement())
  deletedBy     Int
  deletedByName String
  deletedAt     DateTime @default(now())
  serviceCount  Int
  user          User     @relation(fields: [deletedBy], references: [id], onDelete: Cascade)

  @@index([deletedBy])
  @@index([deletedAt])
}
```

### MODEL-013: SalesEntry

[backend/prisma/schema.prisma:206](../../backend/prisma/schema.prisma#L206)

```prisma
model SalesEntry {
  id                   Int        @id @default(autoincrement())
  firmName             String     @db.VarChar(255)
  gstNo                String     @unique @db.VarChar(15)
  contactPerson1Name   String     @db.VarChar(100)
  contactPerson1Number String     @db.VarChar(15)
  contactPerson2Name   String?    @db.VarChar(100)
  contactPerson2Number String?    @db.VarChar(15)
  accountContactName   String?    @db.VarChar(100)
  accountContactNumber String?    @db.VarChar(15)
  address              String     @db.VarChar(500)
  landmark             String?    @db.VarChar(200)
  pincode              String     @db.VarChar(6)
  email                String?    @db.VarChar(255)
  createdBy            String     @db.VarChar(50)
  createdById          Int?
  createdAt            DateTime   @default(now()) @db.Timestamptz(6)
  updatedAt            DateTime   @updatedAt @db.Timestamptz(6)
  delayCount           Int        @default(0)
  delayedBy            String[]   @default([])
  lastActivityDate     DateTime?  @db.Timestamptz(6)
  reminderDate         DateTime?  @db.Timestamptz(6)
  area                 String?    @db.VarChar(100)
  city                 String     @db.VarChar(100)
  whatsappNumber       String?    @db.VarChar(15)
  orders               Order[]
  creator              User?      @relation(fields: [createdById], references: [id])
  logs                 SalesLog[]

  @@index([firmName])
  @@index([city])
  @@index([gstNo])
  @@index([createdBy])
  @@index([createdAt])
  @@index([contactPerson1Number])
  @@index([reminderDate])
}
```

### MODEL-014: SalesLog

[backend/prisma/schema.prisma:244](../../backend/prisma/schema.prisma#L244)

```prisma
model SalesLog {
  id               Int        @id @default(autoincrement())
  salesEntryId     Int
  logType          String     @db.VarChar(10)
  callType         String?    @db.VarChar(10)
  remark           String?
  loggedBy         String     @db.VarChar(50)
  loggedById       Int?
  loggedAt         DateTime   @default(now()) @db.Timestamptz(6)
  latitude         Float?
  locationAccuracy Float?
  longitude        Float?
  salesEntry       SalesEntry @relation(fields: [salesEntryId], references: [id], onDelete: Cascade, onUpdate: NoAction, map: "SalesLog_salesEntry_fkey")
  logger           User?      @relation(fields: [loggedById], references: [id], onDelete: NoAction, onUpdate: NoAction, map: "SalesLog_user_fkey")

  @@index([salesEntryId, loggedAt(sort: Desc)])
  @@index([logType])
  @@index([loggedBy])
  @@index([loggedAt(sort: Desc)])
}
```

### MODEL-015: PublicAccessToken

[backend/prisma/schema.prisma:265](../../backend/prisma/schema.prisma#L265)

```prisma
model PublicAccessToken {
  id        Int      @id @default(autoincrement())
  token     String   @unique
  expiresAt DateTime @db.Timestamp(6)
  used      Boolean  @default(false)
  createdAt DateTime @default(now()) @db.Timestamp(6)

  @@index([token])
  @@index([expiresAt])
}
```

### MODEL-016: Order

[backend/prisma/schema.prisma:276](../../backend/prisma/schema.prisma#L276)

```prisma
model Order {
  id               Int         @id @default(autoincrement())
  salesEntryId     Int
  orderRemark      String
  calledBy         String?     @db.VarChar(50)
  status           String      @default("PENDING")
  createdBy        String      @db.VarChar(50)
  createdById      Int?
  createdAt        DateTime    @default(now()) @db.Timestamptz(6)
  billingRemark    String?
  billedBy         String?     @db.VarChar(50)
  billedAt         DateTime?   @db.Timestamptz(6)
  completionRemark String?
  completedBy      String?     @db.VarChar(50)
  completedAt      DateTime?   @db.Timestamptz(6)
  cancelledBy      String?     @db.VarChar(50)
  cancelledAt      DateTime?   @db.Timestamptz(6)
  revertRemark     String?
  dispatchFrom     String?     @db.VarChar(50)
  brandName        String      @default("") @db.VarChar(100)
  creator          User?       @relation(fields: [createdById], references: [id])
  salesEntry       SalesEntry  @relation(fields: [salesEntryId], references: [id])
  holds            OrderHold[]

  @@index([salesEntryId])
  @@index([status])
  @@index([createdById])
  @@index([createdAt])
  @@index([brandName])
}
```

### MODEL-017: Brand

[backend/prisma/schema.prisma:307](../../backend/prisma/schema.prisma#L307)

```prisma
model Brand {
  id        Int      @id @default(autoincrement())
  name      String   @unique
  isActive  Boolean  @default(true)
  createdAt DateTime @default(now()) @db.Timestamp(6)
  updatedAt DateTime @updatedAt @db.Timestamp(6)

  @@index([name])
}
```

### MODEL-018: BrandProduct

[backend/prisma/schema.prisma:317](../../backend/prisma/schema.prisma#L317)

```prisma
model BrandProduct {
  id            Int      @id @default(autoincrement())
  brandName     String   @db.VarChar(100)
  code          String   @db.VarChar(100)
  configuration String   @db.VarChar(500)
  createdAt     DateTime @default(now())

  @@unique([brandName, code])
  @@index([brandName])
  @@index([code])
}
```

### MODEL-019: Location

[backend/prisma/schema.prisma:329](../../backend/prisma/schema.prisma#L329)

```prisma
model Location {
  id        Int      @id @default(autoincrement())
  name      String   @unique
  isActive  Boolean  @default(true)
  createdAt DateTime @default(now()) @db.Timestamp(6)
  updatedAt DateTime @updatedAt @db.Timestamp(6)

  @@index([name])
}
```

### MODEL-020: OrderHold

[backend/prisma/schema.prisma:339](../../backend/prisma/schema.prisma#L339)

```prisma
model OrderHold {
  id       Int      @id @default(autoincrement())
  orderId  Int
  remark   String
  heldBy   String   @db.VarChar(50)
  heldById Int?
  heldAt   DateTime @default(now()) @db.Timestamptz(6)
  holder   User?    @relation(fields: [heldById], references: [id])
  order    Order    @relation(fields: [orderId], references: [id], onDelete: Cascade)

  @@index([orderId])
  @@index([heldAt])
}
```

### MODEL-021: AuthAttempt

[backend/prisma/schema.prisma:353](../../backend/prisma/schema.prisma#L353)

```prisma
model AuthAttempt {
  id             Int       @id @default(autoincrement())
  key            String    @unique
  failedAttempts Int       @default(0)
  firstFailedAt  DateTime  @default(now())
  lastFailedAt   DateTime  @default(now())
  lockedUntil    DateTime?
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt

  @@index([lockedUntil])
}
```

<!-- artifact supplement -->
## Generated database implementation variants

The canonical src and npm-start dist/index.js each register 114 route pairs. A separately invocable legacy dist/src/index.js registers nine routes, including **two additional route pairs** (116 across all variants). It does not run via current npm start; deployment use is unverified. Do not merge its insecure auth/response behavior into the canonical baseline. All 239 generated function bodies and 218 generated database sites are recorded separately in baseline.json.artifactInventory to avoid duplicate source counts. Generated source-map JSON embeds historical source; maps are hashed artifacts, not independent executing implementations.

### AGDB-007e6c5b04e1

[backend/dist/prisma/seed.js:11](../../backend/dist/prisma/seed.js#L11); owner AGFN-71ee6bc93bc2.

```js
prisma.user.upsert({
        where: { username: 'user' },
        update: {},
        create: {
            username: 'user',
            password: await bcrypt.hash("[REDACTED_SEED_PASSWORD]", 10),
            role: 'USER',
        },
    })
```

### AGDB-f60e0d38cb07

[backend/dist/prisma/seed.js:21](../../backend/dist/prisma/seed.js#L21); owner AGFN-71ee6bc93bc2.

```js
prisma.user.upsert({
        where: { username: 'admin' },
        update: {},
        create: {
            username: 'admin',
            password: await bcrypt.hash("[REDACTED_SEED_PASSWORD]", 10),
            role: 'ADMIN',
        },
    })
```

### AGDB-0257317b5082

[backend/dist/prisma/seed.js:31](../../backend/dist/prisma/seed.js#L31); owner AGFN-71ee6bc93bc2.

```js
prisma.user.upsert({
        where: { username: 'host' },
        update: {},
        create: {
            username: 'host',
            password: await bcrypt.hash("[REDACTED_SEED_PASSWORD]", 10),
            role: 'HOST',
        },
    })
```

### AGDB-b6aef912f22b

[backend/dist/prisma/seed.js:62](../../backend/dist/prisma/seed.js#L62); owner AGFN-03dedf3c6048.

```js
prisma.$disconnect()
```

### AGDB-0b7b3317e5a8

[backend/dist/src/index.js:58](../../backend/dist/src/index.js#L58); owner AGFN-bdaaf49ca1ab.

```js
prisma.$queryRaw `SELECT 1`
```

### AGDB-1de7a1630f57

[backend/dist/src/index.js:68](../../backend/dist/src/index.js#L68); owner AGFN-427a3eaf8bad.

```js
prisma.user.findMany({
            select: { id: true, username: true, role: true, createdAt: true }
        })
```

### AGDB-63beb30e379f

[backend/dist/src/index.js:83](../../backend/dist/src/index.js#L83); owner AGFN-5396e8d6b671.

```js
prisma.user.create({
            data: {
                username,
                password: hashed,
                role: role ?? 'USER'
            }
        })
```

### AGDB-881046d4eccf

[backend/dist/src/index.js:104](../../backend/dist/src/index.js#L104); owner AGFN-61756f8a9144.

```js
prisma.customer.findMany({
            include: { calls: { orderBy: { createdAt: 'desc' } } }
        })
```

### AGDB-bbf12517d030

[backend/dist/src/index.js:127](../../backend/dist/src/index.js#L127); owner AGFN-e50b8b743454.

```js
prisma.customer.findFirst({
            where,
            include: { calls: { orderBy: { createdAt: 'desc' } } }
        })
```

### AGDB-7c39bca452b0

[backend/dist/src/index.js:157](../../backend/dist/src/index.js#L157); owner AGFN-11b6009ce122.

```js
prisma.customer.upsert({
            where: { phone },
            update: updateData,
            create: createData,
        })
```

### AGDB-fdb86dbdc94a

[backend/dist/src/index.js:181](../../backend/dist/src/index.js#L181); owner AGFN-b938b6ebf6e1.

```js
prisma.call.findMany({
            include: { customer: true }
        })
```

### AGDB-c5ed6aa931ac

[backend/dist/src/index.js:223](../../backend/dist/src/index.js#L223); owner AGFN-c23f25e95f56.

```js
prisma.customer.upsert({
            where: { phone },
            update: customerData,
            create: customerData,
            select: { id: true, name: true, phone: true }
        })
```

### AGDB-a936671202c1

[backend/dist/src/index.js:240](../../backend/dist/src/index.js#L240); owner AGFN-c23f25e95f56.

```js
prisma.call.create({
            data: callData,
            include: { customer: true }
        })
```

### AGDB-27414cbf08fd

[backend/dist/src/index.js:271](../../backend/dist/src/index.js#L271); owner AGFN-a127a8cdebf0.

```js
prisma.user.findUnique({ where: { username } })
```

### AGDB-f3d50ba716b3

[backend/dist/src/index.js:321](../../backend/dist/src/index.js#L321); owner AGFN-a127a8cdebf0.

```js
prisma.user.update({
                    where: { id: user.id },
                    data: { password: hashed }
                })
```

### AGDB-ea68a7c8a4ce

[backend/dist/src/index.js:358](../../backend/dist/src/index.js#L358); owner AGFN-44e0cc99cfd0.

```js
prisma.$disconnect()
```

### AGDB-a416ce5f3b8a

[backend/dist/src/index.js:363](../../backend/dist/src/index.js#L363); owner AGFN-e5f35d162e79.

```js
prisma.$disconnect()
```


All generated database-site expressions, including current emitted duplicates, are in baseline.json.artifactInventory.databaseSites. No generated executable or seed was run.
