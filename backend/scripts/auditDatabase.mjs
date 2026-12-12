import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient({ log: [] });
try {
    const result = await prisma.$transaction(async tx => {
        await tx.$executeRaw`SET TRANSACTION READ ONLY`;
        const tables = await tx.$queryRaw`SELECT relname AS name, n_live_tup::float8 AS "estimatedRows", pg_total_relation_size(relid)::float8 AS "totalBytes" FROM pg_stat_user_tables ORDER BY relname`;
        const indexes = await tx.$queryRaw`SELECT tablename, indexname, indexdef FROM pg_indexes WHERE schemaname = current_schema() ORDER BY tablename, indexname`;
        const columns = await tx.$queryRaw`SELECT table_name, column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema = current_schema() ORDER BY table_name, ordinal_position`;
        const historyTable = await tx.$queryRaw`SELECT to_regclass('"_prisma_migrations"')::text AS name`;
        const migrations = historyTable[0]?.name ? await tx.$queryRaw`SELECT migration_name, checksum, finished_at, rolled_back_at FROM "_prisma_migrations" ORDER BY started_at` : [];
        const passwordHealth = await tx.$queryRaw`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE password NOT LIKE '$2a$%' AND password NOT LIKE '$2b$%' AND password NOT LIKE '$2y$%')::int AS "legacyPasswords" FROM "User"`;
        return { tables, indexes, columns, migrations, passwordHealth };
    }, { timeout: 15000 });
    const output = process.argv.includes('--summary') ? {
        tables: result.tables, migrations: result.migrations, passwordHealth: result.passwordHealth,
        indexCount: result.indexes.length, missingAuthAttempt: !result.tables.some(t => t.name === 'AuthAttempt')
    } : result;
    console.log(JSON.stringify(output, null, 2));
} catch (error) {
    console.error('Read-only database inventory failed.', error.code || error.name);
    process.exitCode = 1;
} finally { await prisma.$disconnect(); }
