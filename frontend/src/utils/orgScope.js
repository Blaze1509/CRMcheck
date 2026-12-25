// A customer organisation lives under /o/<slug> with its own API, session and saved sign-in state.
// Without that prefix this is the original installation, whose addresses and storage keys are unchanged.
export function orgFromPath(pathname) {
  return /^\/o\/([a-z0-9][a-z0-9-]{1,38}[a-z0-9])(?=\/|$)/.exec(pathname)?.[1] ?? '';
}

const org = typeof window === 'undefined' ? '' : orgFromPath(window.location.pathname);

export const routerBase = org ? `/o/${org}` : '';
export const serverUrl = (import.meta.env?.VITE_API_URL ?? '').replace(/\/+$/, '');
export const apiUrl = serverUrl + routerBase;
export const socketPath = `${routerBase}/socket.io`;
/** Full-page navigation inside the current organisation. */
export const orgPath = path => routerBase + path;
/** The current path without the organisation prefix, as the router sees it. */
export const currentPath = () => window.location.pathname.slice(routerBase.length) || '/';
/** Keeps two organisations opened in the same browser from sharing a session. */
export const storageKey = key => (org ? `${org}:${key}` : key);
