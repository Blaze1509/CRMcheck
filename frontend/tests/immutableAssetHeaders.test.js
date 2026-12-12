import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHeadersFile, isHashedAsset, IMMUTABLE_CACHE_CONTROL } from '../scripts/immutableAssetHeaders.js';

test('only content-hashed files under assets/ are recognised', () => {
  for (const name of ['assets/index-DjjYGi6y.js', 'assets/index-BWq6xu63.css', 'assets/BrandSettings--gD7i-GK.js', 'assets/exceljs.min-ByoiG6he.js']) assert.equal(isHashedAsset(name), true, name);
  for (const name of ['index.html', '_redirects', 'logo.png', 'assets/logo.png', 'assets/index.js', 'assets/nested/app-DjjYGi6y.js', 'assets/app-short.js', 'other/index-DjjYGi6y.js']) assert.equal(isHashedAsset(name), false, name);
});

test('headers file lists exact hashed paths and nothing that is revalidated today', () => {
  const file = buildHeadersFile(['index.html', 'assets/b-BWq6xu63.css', 'logo.png', 'assets/a-DjjYGi6y.js', '_redirects']);
  assert.equal(file, `/assets/a-DjjYGi6y.js\n  Cache-Control: ${IMMUTABLE_CACHE_CONTROL}\n/assets/b-BWq6xu63.css\n  Cache-Control: ${IMMUTABLE_CACHE_CONTROL}\n`);
  assert.ok(!file.includes('*'), 'no wildcard rule');
  assert.ok(!file.includes('index.html'));
});

test('a build with no hashed files produces no rules', () => {
  assert.equal(buildHeadersFile(['index.html', 'logo.png']), '');
});
