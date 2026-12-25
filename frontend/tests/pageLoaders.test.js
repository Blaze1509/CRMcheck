import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { homePath } from '../src/utils/routeAccess.js';

// pageLoaders.js uses bundler-style imports, so its path table is checked from source.
const source = fs.readFileSync(new URL('../src/utils/pageLoaders.js', import.meta.url), 'utf8');
const app = fs.readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');

test('each role starts on the same page as before', () => {
  for (const role of ['SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']) assert.equal(homePath(role), '/sales-dashboard');
  for (const role of ['ACCOUNTANT', 'COMPANY_PAYROLL', 'COMPANY_BASED_ACCESS']) assert.equal(homePath(role), '/orders');
  for (const role of ['HOST', 'ADMIN', 'ENGINEER', 'custom:x', undefined]) assert.equal(homePath(role), '/');
});

test('the preloaded page is the page its route renders', () => {
  const paths = [...source.matchAll(/'(\/[^']*)': '(\w+)'/g)];
  assert.equal(paths.length, 14);
  for (const [, path, page] of paths) {
    if (path === '/settings/configuration') continue; // redirects to /configuration
    const route = app.split(`<Route path="${path}"`)[1]?.split('<Route ')[0];
    assert.ok(route?.includes(`<${page} />`), `${path} should render ${page}`);
    assert.ok(app.includes(`const ${page} = lazy(pageLoaders.${page});`));
  }
});
