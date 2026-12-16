import 'dotenv/config';
import { metaErrorDetails } from './lib/metaError.mjs';

// Explicit one-recipient test. No website assignment, broadcast, queue drain or automatic retry.
const to = process.argv[2]?.replace(/[\s()+-]/g, '');
const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
const version = process.env.WHATSAPP_API_VERSION?.trim() || 'v27.0';
if (!to || !/^[1-9]\d{7,14}$/.test(to) || !token || !/^\d+$/.test(phoneId || '') || !/^v\d+\.\d+$/.test(version)) {
    console.error('Usage: node scripts/testWhatsAppMessage.mjs <country-code-and-number>. Configure the WhatsApp token and Phone Number ID in .env.');
    process.exit(1);
}
const website = process.env.WHATSAPP_WEBSITE_URL || process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
const values = [
    'TEST ONLY', 'CallFlow WhatsApp test', 'Not applicable - test message',
    'Not applicable - test message', 'Integration test',
    'Testing WhatsApp notifications. No real work has been assigned.',
    'Please confirm this test message arrived.', 'CallFlow test', 'Test recipient',
    new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }).format(new Date()) + ' IST',
    website,
];
try {
    const response = await fetch(`https://graph.facebook.com/${version}/${phoneId}/messages`, {
        method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(20_000),
        body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'template', template: {
            name: process.env.WHATSAPP_ASSIGNMENT_TEMPLATE || 'callflow_assignment_v1',
            language: { code: process.env.WHATSAPP_TEMPLATE_LANGUAGE || 'en' },
            components: [{ type: 'body', parameters: values.map(text => ({ type: 'text', text })) }],
        } }),
    });
    let result;
    try { result = await response.json(); } catch {
        console.error(`HTTP ${response.status}; response unreadable. Delivery acceptance is uncertain. Do not resend automatically.`);
        process.exit(1);
    }
    if (!response.ok) {
        console.error(`Test rejected (HTTP ${response.status}, Meta code ${Number(result.error?.code) || 0}).`);
        console.error(metaErrorDetails(result, [token, phoneId, process.env.WHATSAPP_BUSINESS_ACCOUNT_ID].filter(Boolean)));
        process.exitCode = 1;
    } else if (result.messages?.[0]?.id) {
        console.log(`Meta accepted one test message for +${to}.`);
        console.log(`Message ID: ${result.messages[0].id}`);
        console.log('Acceptance is not delivery confirmation. Check the recipient WhatsApp chat.');
    } else {
        console.error('No message ID returned. Acceptance is uncertain; do not resend automatically.');
        process.exitCode = 1;
    }
} catch {
    console.error('Request failed or timed out. Acceptance is uncertain; check the recipient chat before retrying.');
    process.exitCode = 1;
}
