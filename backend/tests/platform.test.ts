import test from 'node:test';
import assert from 'node:assert/strict';
import { HttpError } from '../src/errors/HttpError.js';
import { demoRequestMail } from '../src/integrations/email.js';
import { decryptUrl, encryptUrl, orgJwtSecret, platformConfigFromEnv } from '../src/services/platform/config.js';
import { parseDemoRequest, suggestSlug } from '../src/services/platform/demoRequests.js';

const now = new Date('2026-12-25T10:00:00Z');
const form = { name: 'Asha Shah', business: 'Asha <b>Traders</b>', phone: '+91 98765 43210', email: 'ASHA@example.com', city: '', team: '1–5 people', plan: 'Not sure yet', date: '2026-12-28', slot: 'Morning, 10–12', note: ' ' };

test('demo form values are normalised and bad ones rejected', () => {
    const parsed = parseDemoRequest(form, now);
    assert.equal(parsed.phone, '9876543210');
    assert.equal(parsed.email, 'asha@example.com');
    assert.equal(parsed.city, null);
    assert.equal(parsed.note, null);
    for (const bad of [{ phone: '123' }, { email: 'a@b' }, { email: 'a@b.com,c@d.com' }, { date: '2020-01-01' }, { date: 'tomorrow' }, { name: { $ne: 1 } }, { business: 'x'.repeat(121) }]) {
        assert.throws(() => parseDemoRequest({ ...form, ...bad }, now), (error: unknown) => error instanceof HttpError && error.status === 400, JSON.stringify(bad));
    }
});

test('the feature is off without a control database and refuses unsafe settings', () => {
    const env = { CONTROL_DATABASE_URL: 'postgresql://c', DATABASE_URL: 'postgresql://d', PLATFORM_SECRET: 'x'.repeat(32), FOUNDER_EMAILS: ' A@x.com, a@x.com,b@x.com ' };
    assert.equal(platformConfigFromEnv({}), undefined);
    assert.throws(() => platformConfigFromEnv({ ...env, DATABASE_URL: env.CONTROL_DATABASE_URL }));
    assert.throws(() => platformConfigFromEnv({ ...env, PLATFORM_SECRET: 'short' }));
    const config = platformConfigFromEnv(env)!;
    assert.deepEqual(config.founderEmails, ['a@x.com', 'b@x.com']);
    assert.notEqual(config.signingKey, env.PLATFORM_SECRET);
    assert.equal(config.neon, undefined);
    assert.notEqual(orgJwtSecret(config, 1), orgJwtSecret(config, 2));
});

test('the founder email has the accept button and escapes visitor text', () => {
    const mail = demoRequestMail('a@x.com', parseDemoRequest(form, now), 'https://crm.example/review-demo#tok', 14);
    assert.match(String(mail.html), /href="https:\/\/crm\.example\/review-demo#tok"[^>]*>Accept and create organisation</);
    assert.doesNotMatch(String(mail.html), /<b>Traders/);
    assert.match(String(mail.text), /review-demo#tok/);
});

test('suggested addresses are valid', () => assert.equal(suggestSlug('  Shah & Sons (Surat) '), 'shah-sons-surat'));

test('connection strings are encrypted, and only the right secret opens them', () => {
    const url = 'postgresql://u:p@host/db';
    const stored = encryptUrl('a'.repeat(32), url);
    assert.ok(!Buffer.from(stored, 'base64').toString('latin1').includes('host'));
    assert.equal(decryptUrl('a'.repeat(32), stored), url);
    assert.throws(() => decryptUrl('b'.repeat(32), stored));
});
