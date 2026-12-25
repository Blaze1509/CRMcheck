import type { NeonConfig } from './config.js';

/** A failure whose message is safe and useful to show to a co-founder. */
export class ProvisionError extends Error {}

const DATABASE = 'callflow', ROLE = 'callflow_owner';
interface NeonProject { id: string; name: string }

/** The three Neon API calls needed to give an organisation its own project (https://api-docs.neon.tech). */
export function createNeonClient(config: NeonConfig) {
    let orgId = config.orgId;

    async function call(method: 'GET' | 'POST', path: string, body?: object): Promise<any> {
        let response: Response;
        try {
            response = await fetch((config.baseUrl ?? 'https://console.neon.tech/api/v2') + path, {
                method, signal: AbortSignal.timeout(60_000),
                headers: { Authorization: `Bearer ${config.apiKey}`, Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
                ...(body ? { body: JSON.stringify(body) } : {}),
            });
        } catch { throw new ProvisionError('Neon could not be reached. Try again in a few minutes.'); }
        const data: any = await response.json().catch(() => ({}));
        if (response.ok) return data;
        if (response.status === 401 || response.status === 403) throw new ProvisionError('Neon rejected the API key. Check NEON_API_KEY.');
        throw new ProvisionError(`Neon refused the request (${response.status}): ${String(data.message ?? 'no details').slice(0, 300)}`);
    }

    async function search(name: string): Promise<NeonProject | undefined> {
        const query = () => new URLSearchParams({ search: name, limit: '100', ...(orgId ? { org_id: orgId } : {}) });
        let found;
        try { found = await call('GET', `/projects?${query()}`); }
        catch (error) {
            if (orgId || !(error as Error).message.includes('org_id')) throw error;
            // Accounts with organisations must name one. With exactly one there is nothing to choose.
            const { organizations = [] } = await call('GET', '/users/me/organizations');
            if (organizations.length !== 1) throw new ProvisionError('Your Neon account has several organisations. Set NEON_ORG_ID.');
            orgId = organizations[0].id;
            found = await call('GET', `/projects?${query()}`);
        }
        return (found.projects as NeonProject[]).find(project => project.name === name);
    }

    /** Safe to repeat: an existing project with this exact name is reused. */
    async function ensureProject(name: string): Promise<{ id: string; url: string }> {
        const existing = await search(name);
        if (existing) {
            const { uri } = await call('GET', `/projects/${encodeURIComponent(existing.id)}/connection_uri?${new URLSearchParams({ database_name: DATABASE, role_name: ROLE })}`);
            return { id: existing.id, url: uri };
        }
        const created = await call('POST', '/projects', { project: {
            name, region_id: config.region, branch: { database_name: DATABASE, role_name: ROLE }, ...(orgId ? { org_id: orgId } : {}),
        } });
        return { id: created.project.id, url: created.connection_uris[0].connection_uri };
    }
    return { ensureProject };
}
