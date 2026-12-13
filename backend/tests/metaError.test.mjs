import test from 'node:test';
import assert from 'node:assert/strict';
import { metaErrorDetails } from '../scripts/lib/metaError.mjs';

test('Meta diagnostics retain actionable fields and redact credentials and account IDs', () => {
    const text = metaErrorDetails({ error: {
        message: 'Unsupported request for 123456 using fixture-secret', error_subcode: 33,
        error_user_msg: 'Object does not exist or cannot be loaded',
        error_data: { details: 'access_token=another-secret&field=BODY' }, fbtrace_id: 'fixture-trace',
    } }, ['fixture-secret', '123456']);
    assert.match(text, /Unsupported request/);
    assert.match(text, /Subcode: 33/);
    assert.match(text, /fixture-trace/);
    assert.ok(!text.includes('fixture-secret'));
    assert.ok(!text.includes('another-secret'));
    assert.ok(!text.includes('123456'));
});
