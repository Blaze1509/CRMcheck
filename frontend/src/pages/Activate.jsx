import { useEffect, useState } from 'react';
import { ActionButton, ActionForm } from '../components/AsyncAction';
import LinkPageShell from '../components/LinkPageShell';
import PageSkeleton from '../components/LoadingSkeleton';
import { callPlatform } from '../utils/platformApi';

const fieldClass = 'w-full px-3.5 py-2.5 bg-white border border-stroke rounded-lg text-sm text-charcoal placeholder:text-gray-400 focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-colors';
const labelClass = 'block text-sm font-medium text-charcoal mb-1.5';
const helpClass = 'mt-1.5 text-xs text-charcoal-muted';

export default function Activate() {
  const [organisation, setOrganisation] = useState('');
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loginUrl, setLoginUrl] = useState('');
  const [form, setForm] = useState({ username: '', password: '', confirm: '', secretPassword: '' });
  const change = event => setForm(current => ({ ...current, [event.target.name]: event.target.value }));

  useEffect(() => {
    let active = true;
    callPlatform('activate').then(data => { if (active) setOrganisation(data.organisation); })
      .catch(failure => { if (active) setLoadError(failure.message); });
    return () => { active = false; };
  }, []);

  const submit = async event => {
    event.preventDefault();
    if (form.password !== form.confirm) { setError('The two passwords do not match.'); return; }
    setBusy(true);
    setError('');
    try {
      const { username, password, secretPassword } = form;
      setLoginUrl((await callPlatform('activate', { username, password, secretPassword })).loginUrl);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  if (loadError) return <LinkPageShell title="Set up your login"><p role="alert" className="text-sm text-charcoal">{loadError}</p></LinkPageShell>;
  if (!organisation) return <PageSkeleton pathname="/activate" />;
  if (loginUrl) return (
    <LinkPageShell title="Your login is ready">
      <p role="status" className="text-sm text-charcoal">Sign in to {organisation} as <strong>{form.username.trim()}</strong>. Save this address and share it with your team:</p>
      <p className="break-all text-sm font-semibold text-charcoal">{loginUrl}</p>
      <a href={loginUrl} className="inline-block py-3 px-6 bg-brand text-white rounded-lg hover:bg-brand-hover text-sm font-semibold transition-colors">Go to sign in</a>
    </LinkPageShell>
  );
  return (
    <LinkPageShell title={`Set up your login for ${organisation}`}>
      <ActionForm onSubmit={submit} className="space-y-5">
        <div>
          <label htmlFor="activate-username" className={labelClass}>Username</label>
          <input id="activate-username" name="username" required minLength={3} maxLength={50} autoComplete="username" value={form.username} onChange={change} className={fieldClass} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label htmlFor="activate-password" className={labelClass}>Password</label>
            <input id="activate-password" name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" value={form.password} onChange={change} className={fieldClass} />
            <p className={helpClass}>At least 8 characters.</p>
          </div>
          <div>
            <label htmlFor="activate-confirm" className={labelClass}>Repeat password</label>
            <input id="activate-confirm" name="confirm" type="password" required maxLength={72} autoComplete="new-password" value={form.confirm} onChange={change} className={fieldClass} />
          </div>
        </div>
        <div>
          <label htmlFor="activate-secret" className={labelClass}>Secret password</label>
          <input id="activate-secret" name="secretPassword" type="password" required minLength={8} maxLength={72} autoComplete="off" value={form.secretPassword} onChange={change} className={fieldClass} />
          <p className={helpClass}>A second password, asked before managing users or deleting records. It must differ from the first.</p>
        </div>
        {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}
        <ActionButton type="submit" disabled={busy} className="py-3 px-6 bg-brand text-white rounded-lg hover:bg-brand-hover disabled:opacity-60 text-sm font-semibold transition-colors">
          {busy ? 'Saving...' : 'Save and continue'}
        </ActionButton>
      </ActionForm>
    </LinkPageShell>
  );
}
