import { createHash } from 'node:crypto';

/**
 * Security headers for every page. The content policy names each place the app talks to, so an injected script can
 * neither run nor send data elsewhere. Inline scripts are allowed by their exact content (hash), nothing else inline.
 */
export function securityHeaders(html, apiUrl) {
  // Browsers turn Windows line endings into \n before hashing.
  const hashes = [...html.replace(/\r\n/g, '\n').matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map(([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`);
  const api = apiUrl ? new URL(apiUrl) : null;
  const socket = api && `${api.protocol === 'https:' ? 'wss' : 'ws'}://${api.host}`;
  const policy = {
    'default-src': ["'self'"],
    'script-src': ["'self'", ...hashes],
    // Animations and charts set style attributes.
    'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'],
    'img-src': ["'self'", 'data:', 'blob:', 'https:'],
    'connect-src': ["'self'", ...(api ? [api.origin, socket] : [])],
    'frame-src': ['https://maps.google.com', 'https://www.google.com'],
    'worker-src': ["'self'", 'blob:'],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  };
  return `/*
  Content-Security-Policy: ${Object.entries(policy).map(([name, values]) => `${name} ${values.join(' ')}`).join('; ')}
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: geolocation=(self), camera=(), microphone=(), payment=(), usb=()
`;
}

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
  let apiUrl;
  return {
    name: 'callflow-immutable-asset-headers',
    apply: 'build',
    enforce: 'post',
    configResolved(config) { apiUrl = config.env.VITE_API_URL; },
    buildStart() {
      if (publicHeadersExists) this.error('public/_headers would be overwritten; merge its rules into scripts/immutableAssetHeaders.js instead.');
    },
    generateBundle(_options, bundle) {
      this.emitFile({ type: 'asset', fileName: '_headers', source: securityHeaders(String(bundle['index.html'].source), apiUrl) + buildHeadersFile(Object.keys(bundle)) });
    },
  };
}
