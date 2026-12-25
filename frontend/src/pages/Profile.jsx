import PageSkeleton from '../components/LoadingSkeleton';
import { ActionButton } from '../components/AsyncAction';
import { PageHeader } from '../components/WorkspaceUI';
import React, { useEffect, useState } from 'react';
import useAuthStore from '../store/authStore';
import useCallStore from '../store/callStore';
import apiClient from '../api/apiClient';

const Profile = () => {
  const { user } = useAuthStore();
  // Custom roles are stored as custom:<id>; their names are only readable by user managers.
  const roleLabel = user?.role?.startsWith('custom:') ? 'Custom role' : user?.role?.replace(/_/g, ' ');
  const fetchMyCallCounts = useCallStore(state => state.fetchMyCallCounts);
  // Counted by the server over every call in this user's scope (no longer depends on a list loaded elsewhere).
  const [loadingStats, setLoadingStats] = useState(true);
  const [userStats, setUserStats] = useState({ created: 0, assigned: 0, completed: 0, pending: 0 });
  const [metaAvailable, setMetaAvailable] = useState(false);
  const [linkCommand, setLinkCommand] = useState('');
  const [linkStatus, setLinkStatus] = useState('');
  const [linkBusy, setLinkBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setMetaAvailable(false);
    setLinkCommand('');
    setLinkStatus('');
    apiClient.get('/meta/link', { signal: controller.signal, headers: { 'X-Silent-404': 'true' } })
      .then(({ data }) => setMetaAvailable(data.enabled === true))
      .catch(() => {});
    return () => controller.abort();
  }, [user?.id]);

  async function generateLink() {
    setLinkBusy(true);
    setLinkStatus('');
    setLinkCommand('');
    try {
      const { data } = await apiClient.post('/meta/link');
      setLinkCommand(data.command);
    } catch {
      setLinkStatus('Could not generate a link. Check your profile phone number or contact your administrator.');
    } finally {
      setLinkBusy(false);
    }
  }
  useEffect(() => {
    let active = true;
    fetchMyCallCounts().then(stats => { if (active && stats) setUserStats(stats); }).catch(() => {}).finally(() => { if (active) setLoadingStats(false); });
    return () => { active = false; };
  }, [fetchMyCallCounts, user?.id]);

  if (loadingStats) return <PageSkeleton pathname="/profile" />;

  return (
    <div className="crm-page ">
      {/* Header */}
      <PageHeader className="cf-page-header">
        <div>
          <span className="cf-eyebrow">Account overview</span>
          <h1>User <em>profile</em></h1>
          <p>Review your account details and service activity.</p>
        </div>
      </PageHeader>
      
      {/* Profile Card */}
      <div className="crm-profile-layout"><aside className="crm-profile-identity"><div className="crm-panel bg-white rounded-lg border border-gray-200 shadow-xs p-6 mb-6">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
          <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gray-900 text-white rounded-lg flex items-center justify-center text-2xl sm:text-3xl font-bold border border-gray-800 shadow-xs shrink-0">
            {user?.username?.charAt(0).toUpperCase()}
          </div>
          
          <div className="flex-1 text-center sm:text-left min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 mb-2">
              <h2 className="text-xl font-bold text-gray-900 truncate">{user?.username}</h2>
              <div className="flex items-center justify-center sm:justify-start gap-2">
                <span className={`inline-flex items-center px-2.5 py-0.5 text-xs font-semibold rounded-md border ${
                  user?.role === 'HOST' ? 'bg-brand-light text-brand border-brand/20' :
                  user?.role === 'ADMIN' ? 'bg-gray-900 text-white border-gray-900' :
                  'bg-gray-100 text-gray-800 border-gray-200'
                }`}>
                  {roleLabel}
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full mr-1.5"></span>
                  Active
                </span>
              </div>
            </div>
            <p className="text-xs text-gray-500">
              Account registered on {user?.createdAt ? new Date(user.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'N/A'}
            </p>
          </div>
        </div>
      </div><dl className="crm-profile-metrics"><div><dt>Calls created</dt><dd>{userStats.created}</dd></div><div><dt>Total assigned</dt><dd>{userStats.assigned}</dd></div><div><dt>Completed</dt><dd>{userStats.completed}</dd></div><div><dt>Pending / open</dt><dd>{userStats.pending}</dd></div></dl></aside><section className="crm-profile-account"><div className="crm-panel bg-white rounded-lg border border-gray-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50/50">
          <h3 className="text-sm font-semibold text-gray-900">Account Credentials & System Attributes</h3>
        </div>
        <dl className="divide-y divide-gray-100 text-sm">
          <div className="px-6 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <dt className="text-xs font-medium text-gray-500 uppercase tracking-wider">Username</dt>
            <dd className="sm:col-span-2 font-medium text-gray-900">{user?.username}</dd>
          </div>
          <div className="px-6 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <dt className="text-xs font-medium text-gray-500 uppercase tracking-wider">System Role</dt>
            <dd className="sm:col-span-2 font-medium text-gray-900">{roleLabel}</dd>
          </div>
          <div className="px-6 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <dt className="text-xs font-medium text-gray-500 uppercase tracking-wider">Email Address</dt>
            <dd className="sm:col-span-2 font-medium text-gray-900">{user?.email || '—'}</dd>
          </div>
          <div className="px-6 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <dt className="text-xs font-medium text-gray-500 uppercase tracking-wider">Contact Phone</dt>
            <dd className="sm:col-span-2 font-mono text-gray-900">{user?.phone || '—'}</dd>
          </div>
          <div className="px-6 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <dt className="text-xs font-medium text-gray-500 uppercase tracking-wider">Created Timestamp</dt>
            <dd className="sm:col-span-2 text-gray-700">
              {user?.createdAt ? new Date(user.createdAt).toLocaleString('en-IN', { dateStyle: 'full', timeStyle: 'short' }) : '—'}
            </dd>
          </div>
        </dl>
      </div></section></div>
      {metaAvailable && (
        <section className="crm-panel p-6 mt-6">
          <h2 className="text-lg font-semibold">WhatsApp assistant</h2>
          <p className="my-2 text-sm">Link the WhatsApp number shown on your profile for 24 hours.</p>
          <ActionButton type="button" className="px-3 py-2 rounded bg-gray-900 text-white" disabled={linkBusy} onClick={generateLink}>
            {linkBusy ? 'Generating…' : 'Generate link command'}
          </ActionButton>
          {linkStatus && <p role="status" className="mt-2 text-sm">{linkStatus}</p>}
          {linkCommand && (
            <label className="block mt-3 text-sm">
              Copy this command into the CallFlow WhatsApp chat within five minutes.
              <textarea className="block w-full mt-2 border rounded p-2" readOnly value={linkCommand}
                onFocus={event => event.target.select()} rows={3} />
            </label>
          )}
        </section>
      )}
    </div>
  );
};

export default Profile;
