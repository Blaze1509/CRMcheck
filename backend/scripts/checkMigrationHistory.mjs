import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const base = fileURLToPath(new URL('../prisma/', import.meta.url));
const tables = new Set();
const issues = [];
for (const item of (await readdir(path.join(base, 'migrations'), { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!item.isDirectory()) {
        if (item.name.endsWith('.sql')) issues.push(`${item.name}: SQL file is outside a migration directory`);
        continue;
    }
    let sql;
    try { sql = await readFile(path.join(base, 'migrations', item.name, 'migration.sql'), 'utf8'); }
    catch { issues.push(`${item.name}: missing migration.sql`); continue; }
    sql = sql.replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const match of sql.matchAll(/\b(CREATE TABLE|ALTER TABLE|REFERENCES)\s+(?:IF NOT EXISTS\s+)?"([^"\n]+)"/gi)) {
        const [, action, table] = match;
        if (action.toUpperCase() === 'CREATE TABLE') {
            if (tables.has(table)) issues.push(`${item.name}: creates ${table} more than once`);
            tables.add(table);
        } else if (!tables.has(table)) issues.push(`${item.name}: references ${table} before it is created`);
    }
}
const schema = await readFile(path.join(base, 'schema.prisma'), 'utf8');
for (const [, model] of schema.matchAll(/^model\s+(\w+)\s*\{/gm)) {
    if (!tables.has(model)) issues.push(`${model}: no CREATE TABLE in migration history`);
}
if (issues.length) {
    console.error('Migration history is not safe to deploy to an empty database:\n' + issues.map(i => `- ${i}`).join('\n'));
    console.error('Reconcile the existing database and applied migrations before baselining. See docs/MDS/backend/PRODUCTION_READINESS.md in the local documentation.');
    process.exitCode = 1;
} else console.log('Static migration checks passed. Also verify deployment against a disposable empty PostgreSQL database.');
