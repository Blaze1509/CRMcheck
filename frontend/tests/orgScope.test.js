import test from 'node:test';
import assert from 'node:assert/strict';
import { orgFromHost, orgFromPath, storageKey } from '../src/utils/orgScope.js';

test('only a complete /o/<slug> prefix selects an organisation', () => {
  assert.equal(orgFromPath('/o/acme/login'), 'acme');
  assert.equal(orgFromPath('/o/shah-sons'), 'shah-sons');
  for (const path of ['/', '/orders', '/o', '/o/', '/o/Acme/login', '/o/-bad/login', '/orders/o/acme', '/o/acme%2F..']) assert.equal(orgFromPath(path), '', path);
});

test('the original installation keeps its storage keys', () => assert.equal(storageKey('auth-storage'), 'auth-storage'));

test('a subdomain selects an organisation only under the configured domain or localhost', () => {
  assert.equal(orgFromHost('abc.shru.com', 'shru.com'), 'abc');
  assert.equal(orgFromHost('ABC.shru.com', 'shru.com'), 'abc');
  assert.equal(orgFromHost('abc.localhost', undefined), 'abc');
  for (const host of ['shru.com', 'www.shru.com', 'app.shru.com', 'a.b.shru.com', 'abcshru.com', 'abc.shru.com.evil.com', 'abc.other.com', 'localhost', '127.0.0.1']) assert.equal(orgFromHost(host, 'shru.com'), '', host);
  assert.equal(orgFromHost('mysite.netlify.app', ''), '');
});
