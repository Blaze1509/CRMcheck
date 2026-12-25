// A customer organisation has its own address, API, session and saved sign-in state. Two addresses open it:
// <slug>.<VITE_ORG_DOMAIN> (or <slug>.localhost during development) and /o/<slug> on the main address.
// Anything else is the original installation, whose addresses and storage keys are unchanged.
const SLUG = '[a-z0-9][a-z0-9-]{1,38}[a-z0-9]';
// Subdomains that can host the main app itself.
const MAIN_HOSTS = ['www', 'app', 'api', 'admin'];

export function orgFromPath(pathname) {
  return new RegExp(`^/o/(${SLUG})(?=/|$)`).exec(pathname)?.[1] ?? '';
}

export function orgFromHost(hostname, domain) {
  const host = hostname.toLowerCase();
  for (const parent of ['localhost', domain?.trim().toLowerCase()]) {
    if (!parent || !host.endsWith(`.${parent}`)) continue;
    const name = host.slice(0, -parent.length - 1);
    return new RegExp(`^${SLUG}$`).test(name) && !MAIN_HOSTS.includes(name) ? name : '';
  }
  return '';
}

const inBrowser = typeof window !== 'undefined';
const hostOrg = inBrowser ? orgFromHost(window.location.hostname, import.meta.env?.VITE_ORG_DOMAIN) : '';
const org = hostOrg || (inBrowser ? orgFromPath(window.location.pathname) : '');
const apiPrefix = org ? `/o/${org}` : '';

/** The part of the page address that names the organisation; empty when the subdomain does. */
export const routerBase = hostOrg ? '' : apiPrefix;
export const serverUrl = (import.meta.env?.VITE_API_URL ?? '').replace(/\/+$/, '');
export const apiUrl = serverUrl + apiPrefix;
export const socketPath = `${apiPrefix}/socket.io`;
/** Full-page navigation inside the current organisation. */
export const orgPath = path => routerBase + path;
/** The current path without the organisation prefix, as the router sees it. */
export const currentPath = () => window.location.pathname.slice(routerBase.length) || '/';
/** Keeps two organisations opened in the same browser from sharing a session. */
export const storageKey = key => (org ? `${org}:${key}` : key);
