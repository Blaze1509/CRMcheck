/** Display selected Meta diagnostics while excluding configured credentials and identifiers. */
export function metaErrorDetails(result, secrets = []) {
    const error = result?.error || {};
    const redact = value => {
        let text = String(value ?? '').replace(/[\r\n\t]+/g, ' ');
        for (const secret of secrets.filter(Boolean).sort((a, b) => b.length - a.length)) {
            text = text.split(secret).join('[REDACTED]');
        }
        return text.replace(/Bearer\s+\S+/gi, 'Bearer [REDACTED]')
            .replace(/access_token[=:]\s*[^\s&,"}]+/gi, 'access_token=[REDACTED]')
            .slice(0, 1500);
    };
    return [
        ['Message', error.message], ['Type', error.type], ['Subcode', error.error_subcode],
        ['Title', error.error_user_title], ['Reason', error.error_user_msg],
        ['Details', error.error_data?.details], ['Trace ID', error.fbtrace_id],
    ].filter(([, value]) => value !== undefined && value !== null && value !== '')
        .map(([label, value]) => `${label}: ${redact(value)}`).join('\n');
}
