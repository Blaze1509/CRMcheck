import test from 'node:test';
import assert from 'node:assert/strict';
import { orgFromPath, storageKey } from '../src/utils/orgScope.js';

test('only a complete /o/<slug> prefix selects an organisation', () => {
  assert.equal(orgFromPath('/o/acme/login'), 'acme');
  assert.equal(orgFromPath('/o/shah-sons'), 'shah-sons');
  for (const path of ['/', '/orders', '/o', '/o/', '/o/Acme/login', '/o/-bad/login', '/orders/o/acme', '/o/acme%2F..']) assert.equal(orgFromPath(path), '', path);
});

test('the original installation keeps its storage keys', () => assert.equal(storageKey('auth-storage'), 'auth-storage'));
