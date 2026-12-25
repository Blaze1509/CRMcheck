import assert from 'node:assert/strict';
import test from 'node:test';
import { createBrandingReader } from '../src/services/branding.js';

/** Stands in for the database: counts how often the image itself is read. */
function fakeDatabase() {
    const row = { id: 1, revision: 1, name: 'Example Firm' as string | null, logo: 'data:image/webp;base64,AAAA' as string | null };
    const state = { row: row as typeof row | null, imageReads: 0, afterVersionRead: () => {} };
    const $queryRaw = async (strings: TemplateStringsArray) => {
        if (!state.row) return [];
        if (strings.join('').includes("settings->>'logo'")) { state.imageReads++; return [{ ...state.row }]; }
        const version = [{ id: state.row.id, revision: state.row.revision }];
        state.afterVersionRead();
        return version;
    };
    return { state, prisma: { $queryRaw } as any };
}

test('the logo is read from the database once and again only after a save', async () => {
    const { state, prisma } = fakeDatabase();
    const reader = createBrandingReader(prisma);
    const first = await reader.forSignIn();
    assert.deepEqual(first, { name: 'Example Firm', logo: 'data:image/webp;base64,AAAA' });
    for (let i = 0; i < 20; i++) { assert.deepEqual(await reader.forSignIn(), first); assert.deepEqual(await reader.forUser(7), first); }
    assert.equal(state.imageReads, 1);
    Object.assign(state.row!, { revision: 2, logo: 'data:image/webp;base64,BBBB' });
    assert.equal((await reader.forUser(7)).logo, 'data:image/webp;base64,BBBB');
    assert.equal((await reader.forSignIn()).logo, 'data:image/webp;base64,BBBB');
    assert.equal(state.imageReads, 2);
});

test('a save between the two reads is not stored under the old revision', async () => {
    const { state, prisma } = fakeDatabase();
    const reader = createBrandingReader(prisma);
    state.afterVersionRead = () => { Object.assign(state.row!, { revision: 2, logo: 'new' }); state.afterVersionRead = () => {}; };
    assert.equal((await reader.forSignIn()).logo, 'new');
    assert.equal((await reader.forSignIn()).logo, 'new');
    assert.equal(state.imageReads, 1);
});

test('missing configuration and empty values fall back to the defaults', async () => {
    const { state, prisma } = fakeDatabase();
    const reader = createBrandingReader(prisma);
    Object.assign(state.row!, { name: null, logo: null });
    assert.deepEqual(await reader.forSignIn(), { name: 'My Organisation', logo: '' });
    state.row = null;
    assert.deepEqual(await reader.forSignIn(), { name: 'My Organisation', logo: '' });
});
