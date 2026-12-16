import 'dotenv/config';
import { metaErrorDetails } from './lib/metaError.mjs';

const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
const account = process.env.WHATSAPP_BUSINESS_ACCOUNT_ID?.trim();
const phone = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
const version = process.env.WHATSAPP_API_VERSION?.trim() || 'v27.0';
if (!token || !/^\d+$/.test(account || '') || !/^\d+$/.test(phone || '') || !/^v\d+\.\d+$/.test(version)) {
    console.error('Configure valid WhatsApp credentials in backend/.env.');
    process.exit(1);
}
const secrets = [token, account, phone];
async function get(path, label) {
    try {
        const response = await fetch(`https://graph.facebook.com/${version}/${path}`, {
            headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20_000),
        });
        const result = await response.json();
        if (!response.ok) {
            console.error(`${label}: HTTP ${response.status}, code ${Number(result.error?.code) || 0}`);
            console.error(metaErrorDetails(result, secrets));
            return null;
        }
        return result;
    } catch {
        console.error(`${label}: network failure or unreadable response.`);
        return null;
    }
}
// Read-only. Never print phone numbers, IDs, tokens or pagination URLs.
const numbers = await get(`${account}/phone_numbers?fields=id&limit=100`, 'Phone account access');
if (numbers) {
    console.log(numbers.data?.some(item => item.id === phone)
        ? 'Configured Phone Number ID belongs to the configured WhatsApp Business Account.'
        : 'Configured Phone Number ID was NOT found in the first 100 numbers of the configured WhatsApp Business Account. Verify both IDs.');
}
const permissions = await get('me/permissions', 'Token permission lookup');
if (permissions?.data) {
    const relevant = permissions.data.filter(item => ['whatsapp_business_messaging', 'whatsapp_business_management', 'business_management'].includes(item.permission));
    for (const item of relevant) console.log(`${item.permission}: ${item.status}`);
    if (!relevant.length) console.log('No WhatsApp/business permissions were reported by this endpoint.');
}
