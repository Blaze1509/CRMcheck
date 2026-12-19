// Local development database (no Docker). Runs PostgreSQL on port 5433
// with its data in ./data. Start: node start.mjs   Stop: Ctrl+C
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dir = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(dir, 'data');

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: 'callflow',
  password: 'callflow_local',
  port: 5433,
  persistent: true,
});

const fresh = !existsSync(path.join(dataDir, 'PG_VERSION'));
if (fresh) await pg.initialise();
await pg.start();
if (fresh) await pg.createDatabase('callflow');
console.log('PostgreSQL ready on localhost:5433 (database "callflow")');

const stop = async () => { await pg.stop(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
setInterval(() => {}, 1 << 30);
