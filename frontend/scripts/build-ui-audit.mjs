import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// A fixture-only API origin prevents presentation checks from depending on local secrets.
const result = spawnSync(process.execPath, [fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url)), 'build'], {
  cwd: fileURLToPath(new URL('..', import.meta.url)),
  env: { ...process.env, VITE_API_URL: 'http://127.0.0.1:4400' },
  stdio: 'inherit',
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
