import { useEffect, useState } from 'react';
import { ActionButton, ActionForm } from '../components/AsyncAction';
import LinkPageShell from '../components/LinkPageShell';
import PageSkeleton from '../components/LoadingSkeleton';
import { callPlatform } from '../utils/platformApi';

const fieldClass = 'w-full px-3.5 py-2.5 bg-white border border-stroke rounded-lg text-sm text-charcoal placeholder:text-gray-400 focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-colors';
const labelClass = 'block text-sm font-medium text-charcoal mb-1.5';

const callReview = body => callPlatform('review', body);

export default function ReviewDemo() {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => {
    let active = true;
    callReview().then(result => {
      if (!active) return;
      setData(result);
      setName(result.request.businessName);
      setSlug(result.suggestedSlug);
    }).catch(failure => { if (active) setLoadError(failure.message); });
    return () => { active = false; };
  }, []);

  const creating = data?.request.organization?.status === 'CREATING';
  useEffect(() => {
    if (!creating) return;
    const timer = window.setInterval(() => { callReview().then(setData).catch(() => {}); }, 3000);
    return () => window.clearInterval(timer);
  }, [creating]);

  const decide = async (body) => {
    setBusy(true);
    setError('');
    try {
      await callReview(body);
      setData(await callReview());
    } catch (failure) {
      setError(failure.message);
      // The other co-founder may have decided first; show that instead of a stale form.
      await callReview().then(setData).catch(() => {});
    } finally {
      setBusy(false);
    }
  };

  if (loadError) return <LinkPageShell title="Demo request"><p role="alert" className="text-sm text-charcoal">{loadError}</p></LinkPageShell>;
  if (!data) return <PageSkeleton pathname="/review-demo" />;

  const { request, reviewer } = data;
  const org = request.organization;
  const stuck = org?.status === 'CREATING' && (!org.lockedUntil || new Date(org.lockedUntil) < new Date());
  const secondary = 'mt-3 py-2 px-4 border border-stroke bg-white text-charcoal rounded-lg text-sm font-semibold disabled:opacity-60';
  const details = [
    ['Contact', request.contactName], ['Phone', request.phone], ['Email', request.email], ['City', request.city],
    ['Team size', request.teamSize], ['Plan', request.plan], ['Preferred time', `${request.preferredDate}, ${request.preferredSlot}`], ['Note', request.note],
  ].filter(([, value]) => value);

  return (
    <LinkPageShell title={request.businessName}>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {details.map(([label, value]) => (
          <div key={label} className={label === 'Note' ? 'sm:col-span-2' : ''}>
            <dt className="text-xs text-charcoal-muted">{label}</dt>
            <dd className="text-sm font-semibold text-charcoal break-words">{value}</dd>
          </div>
        ))}
      </dl>

      {request.status === 'APPROVED' && org && (
        <div role="status" className={`rounded-lg border p-4 text-sm text-charcoal ${org.status === 'READY' ? 'border-emerald-200 bg-emerald-50' : 'border-stroke bg-canvas'}`}>
          <p className="font-semibold">Accepted by {request.decidedBy}</p>
          {org.status === 'CREATING' && !stuck && <p className="mt-1">Creating the database for {org.name}. This usually takes under a minute; you can close this page.</p>}
          {org.status === 'READY' && <>
            <p className="mt-1">{org.name} is ready at <strong className="break-all">{org.loginUrl}</strong></p>
            <p className="mt-1">{org.activatedAt ? 'The customer has set up their login.' : org.inviteError || (org.invitedAt ? `The login email was sent to ${request.email}.` : 'Sending the login email.')}</p>
            {!org.activatedAt && (org.inviteError || org.invitedAt) && <ActionButton type="button" disabled={busy} onClick={() => decide({ decision: 'resend' })} className={secondary}>Send the login email again</ActionButton>}
          </>}
          {(org.status === 'FAILED' || stuck) && <>
            <p className="mt-1">{org.name} could not be created yet. {org.lastError || 'The server stopped before it finished.'} The customer has not been emailed.</p>
            <ActionButton type="button" disabled={busy} onClick={() => decide({ decision: 'retry' })} className={secondary}>Retry</ActionButton>
          </>}
          {error && <p role="alert" className="mt-2 font-medium text-red-600">{error}</p>}
        </div>
      )}
      {request.status === 'REJECTED' && (
        <div role="status" className="rounded-lg border border-stroke bg-canvas p-4 text-sm text-charcoal">
          <p className="font-semibold">Rejected by {request.decidedBy}</p>
          {request.rejectReason && <p className="mt-1">{request.rejectReason}</p>}
        </div>
      )}

      {request.status === 'PENDING' && (
        <ActionForm className="space-y-5" onSubmit={async event => {
          event.preventDefault();
          await decide(rejecting ? { decision: 'reject', reason } : { decision: 'accept', name, slug });
        }}>
          {rejecting ? (
            <div>
              <label htmlFor="review-reason" className={labelClass}>Reason (optional, only for your records)</label>
              <textarea id="review-reason" rows={3} maxLength={500} value={reason} onChange={event => setReason(event.target.value)} className={fieldClass} />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="review-name" className={labelClass}>Organisation name</label>
                <input id="review-name" required maxLength={120} value={name} onChange={event => setName(event.target.value)} className={fieldClass} />
              </div>
              <div>
                <label htmlFor="review-slug" className={labelClass}>Address</label>
                <input id="review-slug" required maxLength={40} value={slug} aria-describedby="review-slug-help" autoCapitalize="none" spellCheck={false}
                  onChange={event => setSlug(event.target.value.toLowerCase())} className={fieldClass} />
                <p id="review-slug-help" className="mt-1.5 text-xs text-charcoal-muted">Lowercase letters, numbers and hyphens. Their staff will use it to sign in.</p>
              </div>
            </div>
          )}
          {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}
          <div className="flex flex-wrap gap-3">
            <ActionButton type="submit" disabled={busy} className="py-3 px-6 bg-brand text-white rounded-lg hover:bg-brand-hover disabled:opacity-60 text-sm font-semibold transition-colors">
              {busy ? 'Saving...' : rejecting ? 'Reject request' : 'Accept and create organisation'}
            </ActionButton>
            <button type="button" disabled={busy} onClick={() => { setRejecting(value => !value); setError(''); }}
              className="py-3 px-6 border border-stroke bg-white text-charcoal rounded-lg text-sm font-semibold disabled:opacity-60">
              {rejecting ? 'Back' : 'Reject'}
            </button>
          </div>
        </ActionForm>
      )}
      <p className="text-xs text-charcoal-muted">Reviewing as {reviewer}</p>
    </LinkPageShell>
  );
}
