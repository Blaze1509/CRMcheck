import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

// Resolved through node_modules, so it is right for src/, dist/ and the bundled server alike.
const cli = () => createRequire(import.meta.url).resolve('prisma/build/index.js');
const SCHEMAS = { crm: 'prisma/schema.prisma', control: 'prisma/control/schema.prisma' } as const;

const redact = (text: string) => text.replace(/postgres(ql)?:\/\/\S+/g, '[database url]');

/** `prisma migrate deploy` (never `db push`: the custom-role and owner-protection triggers exist only in migrations). */
export function deployMigrations(kind: keyof typeof SCHEMAS, url: string): Promise<void> {
    const prisma = cli();
    const backend = path.resolve(path.dirname(prisma), '../../..');
    return new Promise((resolve, reject) => {
        execFile(process.execPath, [prisma, 'migrate', 'deploy', '--schema', path.join(backend, SCHEMAS[kind])], {
            cwd: backend, windowsHide: true, timeout: 180_000, maxBuffer: 4 * 1024 * 1024,
            env: { ...process.env, DATABASE_URL: url, CONTROL_DATABASE_URL: url, PRISMA_HIDE_UPDATE_MESSAGE: '1' },
        }, (error, stdout, stderr) => error ? reject(new Error(redact(`Migrations failed: ${stderr || stdout || error.message}`).slice(0, 2000))) : resolve());
    });
}
