import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { PrismaClient } from '@prisma/client';

/** Answers the Neon API calls the platform makes; every "project" is a real database on a local test server. */
export async function startFakeNeon(serverUrl: string) {
    const admin = new PrismaClient({ datasources: { db: { url: serverUrl } }, log: [] });
    const projects: { id: string; name: string; url: string }[] = [];
    const state = { projects, failNext: 0, loseNextResponse: false, creates: 0 };
    const server = createServer(async (req, res) => {
        const send = (status: number, body: object) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
        const url = new URL(req.url!, 'http://neon');
        let raw = '';
        for await (const chunk of req) raw += chunk;
        if (req.headers.authorization !== 'Bearer neon-test-key') return send(401, { message: 'bad key' });
        if (url.pathname === '/users/me/organizations') return send(200, { organizations: [{ id: 'org-1' }] });
        const connection = /^\/projects\/([^/]+)\/connection_uri$/.exec(url.pathname);
        if (connection) return send(200, { uri: projects.find(project => project.id === connection[1])!.url });
        if (req.method === 'GET') {
            if (!url.searchParams.get('org_id')) return send(400, { message: 'org_id is required' });
            return send(200, { projects: projects.filter(project => project.name.includes(url.searchParams.get('search')!)) });
        }
        if (state.failNext-- > 0) return send(422, { message: 'projects limit exceeded' });
        const { project } = JSON.parse(raw);
        if (project.org_id !== 'org-1' || !project.region_id) return send(400, { message: 'bad body' });
        const database = `org_${process.pid}_${++state.creates}`;
        await admin.$executeRawUnsafe(`CREATE DATABASE ${database}`);
        const target = new URL(serverUrl);
        target.pathname = `/${database}`;
        const created = { id: `project-${state.creates}`, name: project.name, url: target.toString() };
        projects.push(created);
        if (state.loseNextResponse) { state.loseNextResponse = false; return req.socket.destroy(); }
        send(201, { project: created, connection_uris: [{ connection_uri: created.url }] });
    });
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    return {
        state, baseUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
        async close() {
            server.close();
            for (const { url } of projects) await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS ${new URL(url).pathname.slice(1)} WITH (FORCE)`);
            await admin.$disconnect();
        },
    };
}
