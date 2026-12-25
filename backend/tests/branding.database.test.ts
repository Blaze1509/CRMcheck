import assert from 'node:assert/strict';
import test from 'node:test';
import { PrismaClient } from '@prisma/client';
import { createBrandingReader } from '../src/services/branding.js';

test('branding queries follow a saved logo on PostgreSQL', { skip: process.env.RUN_MVC_DB_TESTS !== '1' }, async t => {
    const raw = process.env.MVC_TEST_DATABASE_URL;
    assert.ok(raw && new URL(raw).hostname === '127.0.0.1');
    const prisma = new PrismaClient({ datasources: { db: { url: raw } }, log: [] });
    t.after(() => prisma.$disconnect());
    const marker = await prisma.$queryRaw<Array<{ fixture: string | null }>>`SELECT current_setting('mvc.fixture_id', true) AS fixture`;
    assert.equal(marker[0]?.fixture, process.env.MVC_TEST_RUN_ID);

    await prisma.workspaceConfiguration.upsert({ where: { id: 1 }, update: { settings: { name: 'Fixture', logo: 'one' } }, create: { id: 1, settings: { name: 'Fixture', logo: 'one' } } });
    const user = await prisma.user.create({ data: { username: 'br-user', password: 'x', email: 'br-user@example.invalid', phone: 'br-1', role: 'HOST', workspaceId: 1 } });
    const reader = createBrandingReader(prisma);
    assert.deepEqual(await reader.forSignIn(), { name: 'Fixture', logo: 'one' });
    assert.deepEqual(await reader.forUser(user.id), { name: 'Fixture', logo: 'one' });
    await prisma.workspaceConfiguration.update({ where: { id: 1 }, data: { settings: { name: 'Fixture', logo: 'two' }, revision: { increment: 1 } } });
    assert.equal((await reader.forUser(user.id)).logo, 'two');
    assert.equal((await reader.forSignIn()).logo, 'two');
    assert.deepEqual(await reader.forUser(-1), { name: 'My Organisation', logo: '' });
});
