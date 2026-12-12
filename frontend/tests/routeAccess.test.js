import test from 'node:test';
import assert from 'node:assert/strict';
import { hasIndependentAuthentication } from '../src/utils/routeAccess.js';

test('public links and separate admin sessions need not wait for normal-account initialization', () => {
  for (const path of ['/login', '/forgot-password', '/share/token', '/share/sales/token', '/share-service/token', '/secreturl', '/secreturl/manage']) {
    assert.equal(hasIndependentAuthentication(path), true, path);
  }
});

test('private routes and similar prefixes retain the normal authentication gate', () => {
  for (const path of ['/', '/orders', '/users', '/profile', '/sales-dashboard', '/settings/categories', '/login-history', '/shareholders', '/secreturl-settings']) {
    assert.equal(hasIndependentAuthentication(path), false, path);
  }
});
