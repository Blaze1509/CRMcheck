import test from 'node:test';
import assert from 'node:assert/strict';
import { createAuthController } from '../src/controllers/auth.controller.js';
import { createEmailService, createEmailTransport, deletionMail, emailConfigFromEnv, messageIdDomain, otpMail, serviceDeletionMail } from '../src/integrations/email.js';
import { checkOtpCode, issueOtp, OTP_MAX_ATTEMPTS, OTP_RESEND_COOLDOWN_MS, readOtp, safeEqual } from '../src/services/auth/otp.js';
import { createTokenService } from '../src/services/auth/tokens.js';
import type { OtpState } from '../src/types/dependencies.js';

test('SMTP configuration: custom domain, legacy Gmail names, secure port, unconfigured', () => {
    const custom = emailConfigFromEnv({ SMTP_HOST: 'smtp.zoho.in', SMTP_PORT: '465', SMTP_USER: 'no-reply@acme.com', SMTP_PASS: 'p', EMAIL_FROM: 'CallFlow <no-reply@acme.com>' });
    assert.equal(custom.configured, true);
    assert.equal(custom.secure, true, '465 is implicit TLS');
    assert.equal(custom.requireTLS, false);
    assert.equal(custom.from, 'CallFlow <no-reply@acme.com>');

    const starttls = emailConfigFromEnv({ SMTP_HOST: 'smtp.office365.com', SMTP_USER: 'a@acme.com', SMTP_PASS: 'p' });
    assert.equal(starttls.port, 587);
    assert.equal(starttls.secure, false);
    assert.equal(starttls.requireTLS, true, '587 must not fall back to plain text');
    assert.equal(starttls.from, '"CallFlow" <a@acme.com>', 'sender defaults to the SMTP account');

    const legacy = emailConfigFromEnv({ EMAIL_USER: 'me@gmail.com', EMAIL_PASS: 'abcd efgh ijkl mnop' });
    assert.equal(legacy.host, 'smtp.gmail.com');
    assert.equal(legacy.pass, 'abcdefghijklmnop', 'Gmail app-password spaces removed');

    const none = emailConfigFromEnv({});
    assert.equal(none.configured, false);
    assert.deepEqual(none.missing, ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'EMAIL_FROM']);
    assert.equal(messageIdDomain({ EMAIL_FROM: 'CallFlow <no-reply@Acme.com>' }), 'acme.com');
    assert.equal(messageIdDomain({}), 'callflow.local');
});

test('unconfigured transport refuses to send and the service reports failure without throwing', async t => {
    t.mock.method(console, 'error', () => {});
    const transport = createEmailTransport(emailConfigFromEnv({}));
    await assert.rejects(transport.sendMail({ to: 'a@b.com' }), /not configured/);
    assert.equal(await createEmailService(transport).sendOTPEmail('a@b.com', '123456'), false);
});

test('templates escape user-controlled values, include a text part and skip invalid recipients', () => {
    const mail = deletionMail(['h1@acme.com', 'h1@acme.com', '', 'bad'], '<img src=x onerror=alert(1)>', new Date('2026-12-16T06:30:00Z'), 3);
    assert.deepEqual(mail.to, ['h1@acme.com']);
    assert.ok(!String(mail.html).includes('<img'), 'username is HTML-escaped');
    assert.ok(String(mail.html).includes('&lt;img'));
    assert.match(String(mail.text), /Calls deleted: 3/);
    assert.equal(mail.subject, 'CallFlow - Completed Calls Deleted');
    assert.equal(serviceDeletionMail(['h@acme.com'], 'x', new Date(), 1).subject, 'CallFlow - Delivered Services Deleted');
    assert.equal((mail.headers as Record<string, string>)['Auto-Submitted'], 'auto-generated');

    const otp = otpMail('a@acme.com', '654321', 'special_admin');
    assert.equal(otp.subject, 'CallFlow - Special Admin Recovery OTP');
    assert.match(String(otp.text), /Code: 654321/);
    assert.match(String(otp.text), /expires in 2 minutes/, 'stated expiry matches the real 2-minute lifetime');
    assert.equal(otp.from, undefined, 'sender comes from the transport defaults (EMAIL_FROM)');
});

test('deletion notices do not hold the request open while SMTP is slow', async () => {
    let release!: () => void;
    const sent: unknown[] = [];
    const service = createEmailService({ sendMail: mail => { sent.push(mail); return new Promise(resolve => { release = () => resolve({}); }); } });
    await service.sendDeletionNotificationEmail(['h@acme.com'], 'host', new Date(), 2);
    assert.equal(sent.length, 1, 'handed to the transport');
    release();
});

test('OTP rules: secure generator, single latest code, resend cooldown, attempt limit, purpose isolation', () => {
    const { generateOTP } = createTokenService('x'.repeat(32));
    for (let i = 0; i < 200; i++) assert.match(generateOTP(), /^[1-9]\d{5}$/);
    assert.equal(safeEqual('123456', '123456'), true);
    assert.equal(safeEqual('123456', '12345'), false);
    assert.equal(safeEqual('123456', 123456 as unknown), false);

    const cache = new Map<string, OtpState>();
    const first = issueOtp(cache, 'Host@Acme.com', 'host_secret_reset', '111111', 0);
    assert.ok('token' in first);
    const blocked = issueOtp(cache, 'host@acme.com', 'host_secret_reset', '222222', 1000);
    assert.ok('retryAfterSeconds' in blocked && blocked.retryAfterSeconds === 29);
    const second = issueOtp(cache, 'host@acme.com', 'host_secret_reset', '222222', OTP_RESEND_COOLDOWN_MS);
    assert.ok('token' in second);
    assert.equal(cache.has(first.token), false, 'earlier code invalidated');
    assert.ok('error' in readOtp(cache, second.token, 'special_admin', OTP_RESEND_COOLDOWN_MS), 'a reset code cannot be used for admin recovery');

    const found = readOtp(cache, second.token, 'host_secret_reset', OTP_RESEND_COOLDOWN_MS);
    assert.ok('state' in found);
    for (let i = 1; i < OTP_MAX_ATTEMPTS; i++) assert.deepEqual(checkOtpCode(cache, second.token, found.state, '000000'), { ok: false, exhausted: false });
    assert.deepEqual(checkOtpCode(cache, second.token, found.state, '000000'), { ok: false, exhausted: true });
    assert.equal(cache.has(second.token), false, 'code destroyed after too many guesses');
});

function response() {
    const res: any = { statusCode: 200, headers: {} as Record<string, string>, body: undefined };
    res.status = (code: number) => { res.statusCode = code; return res; };
    res.json = (body: unknown) => { res.body = body; return res; };
    res.setHeader = (name: string, value: string) => { res.headers[name] = value; };
    return res;
}

function authHarness(sendResult: boolean) {
    const otpCache = new Map<string, OtpState>();
    const mails: Array<{ email: string; otp: string; purpose: string }> = [];
    const prisma: any = { user: {
        findUnique: async () => ({ email: 'Host@Acme.com', role: 'HOST', username: 'host' }),
        update: async () => ({}),
    } };
    const controller = createAuthController({
        prisma, otpCache, withRetry: (fn: any) => fn(), JWT_SECRET: 'x'.repeat(32), signToken: () => 't',
        generateOTP: () => '482913',
        sendOTPEmail: async (email: string, otp: string, purpose: any) => { mails.push({ email, otp, purpose }); return sendResult; },
    } as any);
    return { controller, otpCache, mails };
}
const hostRequest = (body: object) => ({ body, user: { id: 1, username: 'host', role: 'HOST' }, headers: {} }) as any;

test('forgot password: OTP is never returned or logged, and a failed send is an error', async t => {
    const logs: unknown[] = [];
    t.mock.method(console, 'log', (...args: unknown[]) => logs.push(args));
    t.mock.method(console, 'error', () => {});
    const failed = authHarness(false);
    const res = response();
    await failed.controller.postAuthForgotPassword(hostRequest({ email: 'host@acme.com' }), res);
    assert.equal(res.statusCode, 502);
    assert.ok(!JSON.stringify(res.body).includes('482913'), 'no OTP in the response');
    assert.equal(failed.otpCache.size, 0, 'undelivered code discarded');
    assert.ok(!JSON.stringify(logs).includes('482913'), 'no OTP in the logs');

    const mismatch = response();
    await failed.controller.postAuthForgotPassword(hostRequest({ email: 'other@acme.com' }), mismatch);
    assert.equal(mismatch.statusCode, 400);
    assert.ok(!JSON.stringify(mismatch.body).toLowerCase().includes('host@acme.com'), 'registered email not disclosed');
});

test('forgot password -> verify -> reset: cooldown, wrong-code limit and single use', async () => {
    const { controller, otpCache, mails } = authHarness(true);
    const sent = response();
    await controller.postAuthForgotPassword(hostRequest({ email: ' HOST@acme.com ' }), sent);
    assert.equal(sent.statusCode, 200);
    assert.deepEqual(mails, [{ email: 'Host@Acme.com', otp: '482913', purpose: 'host_secret_reset' }]);
    const { token } = sent.body;
    assert.equal(sent.body.otp, undefined);

    const again = response();
    await controller.postAuthForgotPassword(hostRequest({ email: 'host@acme.com' }), again);
    assert.equal(again.statusCode, 429, 'resend cooldown');
    assert.ok(Number(again.headers['Retry-After']) > 0);

    const wrong = response();
    await controller.postAuthVerifyOtp(hostRequest({ email: 'host@acme.com', otp: '000000', token }), wrong);
    assert.equal(wrong.statusCode, 400);
    const right = response();
    await controller.postAuthVerifyOtp(hostRequest({ email: 'host@acme.com', otp: '482913', token }), right);
    assert.equal(right.statusCode, 200);

    const reset = response();
    await controller.postAuthResetPassword(hostRequest({ email: 'host@acme.com', otp: '482913', token, newPassword: 'new-secret' }), reset);
    assert.equal(reset.statusCode, 200);
    const reuse = response();
    await controller.postAuthResetPassword(hostRequest({ email: 'host@acme.com', otp: '482913', token, newPassword: 'other-secret' }), reuse);
    assert.equal(reuse.statusCode, 400, 'single use');
    assert.equal(otpCache.size, 0);
});

test('verify OTP destroys the code after too many wrong guesses', async () => {
    const { controller } = authHarness(true);
    const sent = response();
    await controller.postAuthForgotPassword(hostRequest({ email: 'host@acme.com' }), sent);
    let last: any;
    for (let i = 0; i < OTP_MAX_ATTEMPTS; i++) {
        last = response();
        await controller.postAuthVerifyOtp(hostRequest({ email: 'host@acme.com', otp: String(100000 + i), token: sent.body.token }), last);
    }
    assert.match(last.body.error, /Too many incorrect attempts/);
    const correctTooLate = response();
    await controller.postAuthVerifyOtp(hostRequest({ email: 'host@acme.com', otp: '482913', token: sent.body.token }), correctTooLate);
    assert.equal(correctTooLate.statusCode, 400);
});

test('special-admin recovery has no built-in secret: unconfigured means 503', async t => {
    const saved = { secret: process.env.SPECIAL_ADMIN_SECRET, email: process.env.SPECIAL_ADMIN_EMAIL };
    t.after(() => {
        if (saved.secret === undefined) delete process.env.SPECIAL_ADMIN_SECRET; else process.env.SPECIAL_ADMIN_SECRET = saved.secret;
        if (saved.email === undefined) delete process.env.SPECIAL_ADMIN_EMAIL; else process.env.SPECIAL_ADMIN_EMAIL = saved.email;
    });
    delete process.env.SPECIAL_ADMIN_SECRET;
    delete process.env.SPECIAL_ADMIN_EMAIL;
    const { controller, mails } = authHarness(true);
    for (const handler of ['postAuthSpecialAdminVerifySecret', 'postAuthSpecialAdminRequestOtp'] as const) {
        const res = response();
        await controller[handler]({ body: { secret: 'REMOVED', email: 'x@acme.com' }, headers: {} } as any, res);
        assert.equal(res.statusCode, 503, handler);
    }
    process.env.SPECIAL_ADMIN_SECRET = 'REMOVED';
    process.env.SPECIAL_ADMIN_EMAIL = 'x@acme.com';
    const placeholder = response();
    await controller.postAuthSpecialAdminRequestOtp({ body: { secret: 'REMOVED', email: 'x@acme.com' }, headers: {} } as any, placeholder);
    assert.equal(placeholder.statusCode, 503, 'the example-file placeholder is not a usable secret');
    assert.equal(mails.length, 0);
});
