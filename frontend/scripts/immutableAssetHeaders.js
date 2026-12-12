// Netlify revalidates every file by default. Only files Vite emitted with a content hash
// in their name may be cached for a year: a new build gives changed content a new name.
// Exact paths are listed (not a /assets/* wildcard) so a missing asset that falls through
// the SPA rewrite to index.html is never served with an immutable header.
export const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable';

// Vite's default [hash] is 8 base64url characters, appended to the name with a dash.
const HASHED_ASSET = /^assets\/[^/]+-[A-Za-z0-9_-]{8}\.[A-Za-z0-9]+$/;

export const isHashedAsset = (fileName) => HASHED_ASSET.test(fileName);

export function buildHeadersFile(fileNames) {
  return fileNames
    .filter(isHashedAsset)
    .sort()
    .map(fileName => `/${fileName}\n  Cache-Control: ${IMMUTABLE_CACHE_CONTROL}\n`)
    .join('');
}

export function immutableAssetHeaders({ publicHeadersExists = false } = {}) {
  return {
    name: 'callflow-immutable-asset-headers',
    apply: 'build',
    enforce: 'post',
    buildStart() {
      if (publicHeadersExists) this.error('public/_headers would be overwritten; merge its rules into scripts/immutableAssetHeaders.js instead.');
    },
    generateBundle(_options, bundle) {
      this.emitFile({ type: 'asset', fileName: '_headers', source: buildHeadersFile(Object.keys(bundle)) });
    },
  };
}
