/**
 * Cold-start build step, run after `tsc` by `npm run build`. The server otherwise opens about 400 small files on every
 * start, which is slow on a fraction of a CPU. This packs them into dist/server.bundle.mjs, makes dist/index.js (the
 * existing start command) load it, and fills Node's compile cache so the first start skips most parsing.
 *
 * It never fails a deploy: without esbuild (it comes with the tsx dev dependency), or if the bundle does not load, the
 * normal tsc output stays in place and the server starts as before, only slower.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dist = path.resolve(process.argv[2] ?? fileURLToPath(new URL('../dist', import.meta.url)));
const bundle = path.join(dist, 'server.bundle.mjs');
const entry = path.join(dist, 'index.js');
const cache = path.join(dist, '.compile-cache');
fs.rmSync(cache, { recursive: true, force: true });

try {
    const { build } = await import('esbuild');
    await build({
        entryPoints: [path.join(dist, 'server.js')], outfile: bundle,
        bundle: true, platform: 'node', format: 'esm', target: 'node20', keepNames: true, logLevel: 'warning',
        // Prisma loads its query engine from its own folder; the other two are optional native parts of `ws`.
        external: ['@prisma/client', '@prisma/control-client', 'bufferutil', 'utf-8-validate'],
        // CommonJS packages inside an ES module bundle still need require().
        banner: { js: "import { createRequire as bundleRequire } from 'node:module'; const require = bundleRequire(import.meta.url);" },
    });
    // Importing the module starts nothing; this proves the bundle loads and fills the compile cache.
    execFileSync(process.execPath, ['--input-type=module', '--eval',
        `import module from 'node:module'; module.enableCompileCache?.(process.argv[1]); const { startServer } = await import(process.argv[2]); if (typeof startServer !== 'function') throw new Error('startServer is missing'); module.flushCompileCache?.(); process.exit(0);`,
        cache, pathToFileURL(bundle).href], { stdio: 'inherit' });
    fs.writeFileSync(entry, `import module from 'node:module';
import { fileURLToPath } from 'node:url';
module.enableCompileCache?.(fileURLToPath(new URL('./.compile-cache', import.meta.url)));
try {
    const { startServer } = await import('./server.bundle.mjs');
    await startServer();
} catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
}
`);
    console.log(`Server bundled for fast start (${Math.round(fs.statSync(bundle).size / 1024)} KB)`);
} catch (error) {
    fs.rmSync(bundle, { force: true });
    fs.rmSync(cache, { recursive: true, force: true });
    console.warn('Fast-start bundle skipped; the normal build is used:', error.message);
}
