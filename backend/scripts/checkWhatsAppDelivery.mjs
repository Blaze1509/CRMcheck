import 'dotenv/config';
import { metaErrorDetails } from './lib/metaError.mjs';

const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
const phone = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
const account = process.env.WHATSAPP_BUSINESS_ACCOUNT_ID?.trim();
const version = process.env.WHATSAPP_API_VERSION?.trim() || 'v27.0';
if (!token || !/^\d+$/.test(phone || '') || !/^\d+$/.test(account || '') || !/^v\d+\.\d+$/.test(version)) {
    console.error('Configure valid WhatsApp credentials in .env.'); process.exit(1);
}
const secrets = [token, phone, account];
async function get(path, label) {
    try {
        const response = await fetch(`https://graph.facebook.com/${version}/${path}`, {
            headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20_000),
        });
        const result = await response.json();
        if (!response.ok) {
            console.error(`${label}: HTTP ${response.status}; ${metaErrorDetails(result, secrets)}`);
            return null;
        }
        return result;
    } catch { console.error(`${label}: network error or unreadable response`); return null; }
}
function healthSummary(result, label) {
    if (!result?.health_status) return;
    const health = result.health_status;
    console.log(`${label}: ${health.can_send_message || 'not reported'}`);
    for (const entity of health.entities || []) {
        console.log(`Entity ${entity.entity_type || 'unknown'}: ${entity.can_send_message || 'not reported'}`);
        for (const error of entity.errors || []) {
            console.log(metaErrorDetails({ error: { message: error.error_description || error.message, error_subcode: error.error_code, error_user_msg: error.possible_solution } }, secrets));
        }
    }
}
const sender = await get(`${phone}?fields=display_phone_number,status,quality_rating,code_verification_status,platform_type`, 'Sender status');
if (sender) {
    const digits = String(sender.display_phone_number || '').replace(/\D/g, '');
    console.log(JSON.stringify({ senderEndsWith: digits.slice(-4), senderEqualsTestRecipient: digits === '919265900554',
        status: sender.status, quality: sender.quality_rating, verification: sender.code_verification_status, platform: sender.platform_type }));
}
healthSummary(await get(`${phone}?fields=health_status`, 'Sender health'), 'Sender health');
healthSummary(await get(`${account}?fields=health_status`, 'Account health'), 'Account health');
const billing = await get(`${account}?fields=primary_funding_id`, 'Billing configuration');
if (billing) console.log(`Payment funding ID present: ${Boolean(billing.primary_funding_id)}`);
const subscriptions = await get(`${account}/subscribed_apps`, 'Webhook app subscription');
if (subscriptions) console.log(`Subscribed apps: ${subscriptions.data?.length || 0}`);
