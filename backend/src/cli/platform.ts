import { randomBytes } from 'node:crypto';
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { createControlDatabaseClient } from '../config/database.js';
import { decryptUrl, neonConfigFromEnv } from '../services/platform/config.js';
import { deployMigrations } from '../services/platform/migrations.js';
import { createNeonClient } from '../services/platform/neon.js';

const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
dotenv.config({ path: envFile });

function save(name: string, value: string) {
    appendFileSync(envFile, `\n${name}='${value}'\n`);
    process.env[name] = value;
    console.log(`Added ${name} to backend/.env`);
}

/** One-time, safe to repeat: creates the control database and the platform secret, and saves both in backend/.env. */
async function setup() {
    if (!process.env.CONTROL_DATABASE_URL) {
        const neon = neonConfigFromEnv();
        if (!neon) throw new Error('First add NEON_API_KEY to backend/.env');
        console.log('Creating the control database in Neon...');
        save('CONTROL_DATABASE_URL', (await createNeonClient(neon).ensureProject('callflow-control')).url);
    }
    const url = process.env.CONTROL_DATABASE_URL!;
    if (url === process.env.DATABASE_URL) throw new Error('CONTROL_DATABASE_URL must not be the CRM database (DATABASE_URL)');
    for (let attempt = 1; ; attempt++) {
        try { await deployMigrations('control', url); break; }
        catch (error) {
            if (attempt >= 5 || !/P1001|P1002/.test((error as Error).message)) throw error;
            await new Promise(resolve => setTimeout(resolve, 3000)); // a new Neon database takes a moment to start
        }
    }
    if (!process.env.PLATFORM_SECRET) {
        const database = createControlDatabaseClient(url);
        try {
            if (await database.organization.count({ where: { databaseUrl: { not: null } } })) {
                throw new Error('This control database already has organisations. Put their original PLATFORM_SECRET in backend/.env; a new one could not open them.');
            }
        } finally { await database.$disconnect(); }
        save('PLATFORM_SECRET', randomBytes(32).toString('hex'));
    }
    console.log('Platform setup is complete. Keep a safe copy of PLATFORM_SECRET.');
}

/** Applies the CRM migrations to every organisation. Continues past a failure and reports it at the end. */
async function migrate() {
    const { CONTROL_DATABASE_URL, PLATFORM_SECRET } = process.env;
    if (!CONTROL_DATABASE_URL || !PLATFORM_SECRET) throw new Error('Run npm run platform:setup first');
    const database = createControlDatabaseClient(CONTROL_DATABASE_URL);
    try {
        const orgs = await database.organization.findMany({ where: { status: 'READY' }, orderBy: { id: 'asc' } });
        const failed: string[] = [];
        for (const org of orgs) {
            try { await deployMigrations('crm', decryptUrl(PLATFORM_SECRET, org.databaseUrl!)); console.log(`${org.slug}: up to date`); }
            catch (error) { failed.push(org.slug); console.error(`${org.slug}: FAILED. ${(error as Error).message}`); }
        }
        console.log(`${orgs.length - failed.length} of ${orgs.length} organisations are up to date`);
        if (failed.length) process.exitCode = 1;
    } finally { await database.$disconnect(); }
}

const command = { setup, migrate }[process.argv[2] ?? ''];
if (!command) { console.error('Usage: platform.ts setup | migrate'); process.exitCode = 1; }
else command().catch(error => { console.error((error as Error).message); process.exitCode = 1; });
