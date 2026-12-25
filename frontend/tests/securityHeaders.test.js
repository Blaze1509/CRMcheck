import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { securityHeaders } from '../scripts/immutableAssetHeaders.js';
import { computeInsights } from '../src/utils/serviceInsights.js';

test('the page policy allows exactly the inline scripts in the page and the configured server', () => {
  const code = "\n  start('x');\n";
  const file = securityHeaders(`<script>${code}</script><script type="module" src="/a.js"></script>`, 'https://api.example.com/');
  assert.ok(file.startsWith('/*\n'));
  assert.ok(file.includes(`script-src 'self' 'sha256-${createHash('sha256').update(code).digest('base64')}';`));
  assert.ok(file.includes("connect-src 'self' https://api.example.com wss://api.example.com;"));
  assert.equal(securityHeaders(`<script>${code.replaceAll('\n', '\r\n')}</script>`, 'https://api.example.com/'), file);
  assert.ok(!/script-src[^;]*unsafe/.test(file));
  for (const name of ['X-Frame-Options: DENY', 'X-Content-Type-Options: nosniff', "frame-ancestors 'none'", "object-src 'none'"]) assert.ok(file.includes(name), name);
});

test('settled totals give the same figures as listing the old calls', () => {
  const now = new Date('2026-12-25T12:00:00Z'), day = 86400000;
  const calls = Array.from({ length: 90 }, (_, i) => ({ status: i % 4 ? 'COMPLETED' : 'PENDING', assignedTo: i % 2 ? 'a' : 'b', category: ['x', 'y', null][i % 3], callCount: 1, completedBy: 'a',
    createdAt: new Date(now - i * day).toISOString(), completedAt: i % 4 ? new Date(now - i * day + day / 2).toISOString() : null }));
  const isOld = call => call.status === 'COMPLETED' && new Date(call.completedAt) < now - 40 * day;
  const settled = calls.filter(isOld).map(({ assignedTo, category }) => ({ assignedTo, category, count: 1, resolved: 1, resolutionDays: 0.5 }));
  const full = computeInsights(calls, now), compact = computeInsights(calls.filter(call => !isOld(call)), now, settled);
  for (const key of ['total', 'avgResolution', 'workload', 'categoriesAll', 'categoriesWeek', 'closers', 'oldestDays']) assert.deepEqual(compact[key], full[key], key);
  for (const key of ['open', 'aging', 'completedWeek', 'dcPending']) assert.equal(compact[key].length, full[key].length, key);
});
