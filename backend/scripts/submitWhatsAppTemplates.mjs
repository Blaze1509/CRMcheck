import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { metaErrorDetails } from './lib/metaError.mjs';

const account = process.env.WHATSAPP_BUSINESS_ACCOUNT_ID?.trim();
const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
const version = process.env.WHATSAPP_API_VERSION?.trim() || 'v27.0';
if (!account || !/^\d+$/.test(account) || !token || !/^v\d+\.\d+$/.test(version)) {
    console.error('Set WHATSAPP_BUSINESS_ACCOUNT_ID, WHATSAPP_ACCESS_TOKEN and a valid WHATSAPP_API_VERSION in backend/.env');
    process.exit(1);
}
const secrets = [token, account, process.env.WHATSAPP_PHONE_NUMBER_ID].filter(Boolean);
if (process.argv.includes('--check')) {
    try {
        const response = await fetch(`https://graph.facebook.com/${version}/${account}/message_templates?fields=name,status,language&limit=10`, {
            headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(30_000),
        });
        const result = await response.json();
        if (!response.ok) {
            console.error(`WhatsApp account check failed (HTTP ${response.status}, Meta code ${Number(result.error?.code) || 0}).`);
            console.error(metaErrorDetails(result, secrets));
            console.error('WHATSAPP_BUSINESS_ACCOUNT_ID must be the WhatsApp Business Account ID, not the phone number ID, app ID or business portfolio ID. The token must have access to that WhatsApp account.');
            process.exitCode = 1;
        } else {
            console.log('WhatsApp account template access confirmed. Existing templates (up to 10):');
            for (const item of result.data || []) console.log(`${item.name}: ${item.status} (${item.language})`);
        }
    } catch {
        console.error('WhatsApp account check failed: network error or non-JSON response.');
        process.exitCode = 1;
    }
    process.exit(process.exitCode || 0);
}
const templates = JSON.parse(await readFile(new URL('../whatsapp/templates.json', import.meta.url), 'utf8'));
for (const template of templates) {
    template.name = process.env[template.name.includes('assignment') ? 'WHATSAPP_ASSIGNMENT_TEMPLATE' : 'WHATSAPP_DELETION_TEMPLATE'] || template.name;
    template.language = process.env.WHATSAPP_TEMPLATE_LANGUAGE || template.language;
    try {
        const response = await fetch(`https://graph.facebook.com/${version}/${account}/message_templates`, {
            method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
            signal: AbortSignal.timeout(30_000), body: JSON.stringify(template),
        });
        const result = await response.json();
        if (!response.ok) {
            console.error(`${template.name}: submission failed (HTTP ${response.status}, Meta code ${Number(result.error?.code) || 0}). Check WhatsApp Manager for details or an existing template with this name.`);
            console.error(metaErrorDetails(result, secrets));
            process.exitCode = 1;
        } else console.log(`${template.name}: ${result.status || 'submitted'} (ID ${result.id || 'unavailable'}). Approval is required before sending.`);
    } catch {
        console.error(`${template.name}: network failure. Check WhatsApp Manager before submitting again.`);
        process.exitCode = 1;
    }
}
