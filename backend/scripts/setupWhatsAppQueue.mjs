import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { readFile } from 'node:fs/promises';

// Apply only this additive migration: the repository's older migration history
// must be reconciled separately before a full migrate deploy.
const prisma = new PrismaClient({ log: [] });
try {
    const sql = await readFile(new URL('../prisma/migrations/20261213000000_whatsapp_queue/migration.sql', import.meta.url), 'utf8');
    const created = await prisma.$transaction(async tx => {
        await tx.$executeRawUnsafe('SET LOCAL search_path TO public');
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(63104722)::text`;
        const [row] = await tx.$queryRaw`SELECT to_regclass('public."WhatsAppMessage"')::text AS name`;
        if (row?.name) return false;
        for (const statement of sql.split(';').map(value => value.trim()).filter(Boolean)) {
            await tx.$executeRawUnsafe(statement);
        }
        return true;
    });
    // Check all generated model columns, without reading message contents.
    await prisma.whatsAppMessage.findFirst({ where: { id: -1 } });
    console.log(created ? 'WhatsApp queue table and index created successfully.' : 'WhatsApp queue table already exists; no changes made.');
    console.log('Queue schema verified. Existing business records were not changed.');
} catch (error) {
    console.error(`WhatsApp queue setup failed (${error?.code || 'unknown error'}). Check database connectivity, DDL permissions and the generated Prisma client.`);
    let reason = String(error?.message || error);
    const secrets = [process.env.DATABASE_URL, process.env.WHATSAPP_ACCESS_TOKEN];
    try {
        const url = new URL(process.env.DATABASE_URL);
        secrets.push(url.hostname, url.username, url.password, decodeURIComponent(url.password));
    } catch { /* No database URL is printed. */ }
    for (const secret of secrets.filter(Boolean).sort((a, b) => b.length - a.length)) reason = reason.split(secret).join('[REDACTED]');
    console.error(reason.slice(0, 1800));
    process.exitCode = 1;
} finally {
    await prisma.$disconnect();
}
