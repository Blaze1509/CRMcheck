import { useState } from 'react';
import Dialog, { DialogHeader } from './Dialog';

function roleTitle(role) {
  if (role.beforeName === null) return `Added role: ${role.afterName}`;
  if (role.afterName === null) return `Removed role: ${role.beforeName}`;
  if (role.beforeName !== role.afterName) return `Renamed role: ${role.beforeName} → ${role.afterName}`;
  return `Updated permissions: ${role.afterName}`;
}

function changeSummary(changes) {
  if (!changes) return ['Configuration saved'];
  return [
    changes.name && `Organisation renamed to ${changes.name.after}`,
    changes.logo && `Logo ${changes.logo}`,
    ...changes.roles.map(roleTitle),
  ].filter(Boolean);
}

function PermissionChange({ permission }) {
  return (
    <li className="space-y-2 px-3 py-2.5 sm:px-4">
      <p className="font-semibold">{permission.page}</p>
      <dl className="grid gap-2 text-xs sm:grid-cols-2">
        <div className="min-w-0"><dt className="font-medium text-charcoal-muted">Before</dt><dd className="mt-0.5 break-words">{permission.before.join(', ') || 'No access'}</dd></div>
        <div className="min-w-0"><dt className="font-medium text-charcoal-muted">After</dt><dd className="mt-0.5 break-words">{permission.after.join(', ') || 'No access'}</dd></div>
      </dl>
      <div className="flex flex-wrap gap-1.5 text-xs font-medium">
        {permission.granted.map(action => <span key={action} className="rounded-md bg-emerald-50 px-2 py-1 text-emerald-800">Granted {action}</span>)}
        {permission.revoked.map(action => <span key={action} className="rounded-md bg-red-50 px-2 py-1 text-red-800">Revoked {action}</span>)}
      </div>
    </li>
  );
}

function RevisionDetails({ entry, onClose }) {
  const { changes } = entry;
  const hasBranding = changes?.name || changes?.logo;
  return (
    <Dialog onClose={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }}
      className="fixed inset-0 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-sm sm:p-6">
      <div className="crm-dialog-surface crm-panel flex max-h-[calc(100dvh-24px)] w-full max-w-2xl flex-col overflow-hidden shadow-brand-lg">
        <DialogHeader className="flex shrink-0 items-start justify-between gap-3 border-b border-stroke px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs font-semibold text-brand">Change history</p>
            <h2 className="text-xl font-bold">Revision {entry.revision}</h2>
          </div>
          <button type="button" className="btn-brand-secondary" onClick={onClose}>Close</button>
        </DialogHeader>
        <div className="min-h-0 space-y-5 overflow-y-auto px-4 py-4 sm:px-6" tabIndex={0} role="region" aria-label="Revision details">
          <dl className="grid gap-3 rounded-lg border border-stroke bg-canvas/80 p-3 text-sm sm:grid-cols-2">
            <div className="min-w-0">
              <dt className="text-xs font-medium text-charcoal-muted">Saved by</dt>
              <dd className="break-words font-semibold">{entry.actor}</dd>
              {entry.actorId != null && <dd className="text-xs text-charcoal-muted">User ID {entry.actorId}</dd>}
            </div>
            <div>
              <dt className="text-xs font-medium text-charcoal-muted">Saved at</dt>
              <dd className="font-semibold"><time dateTime={entry.at}>{new Date(entry.at).toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'long' })}</time></dd>
            </div>
          </dl>
          {!changes && <p className="rounded-lg bg-canvas-alt p-3 text-sm text-charcoal-muted">This revision was saved before field-level history was recorded.</p>}
          {changes && !hasBranding && !changes.roles.length && <p className="rounded-lg bg-canvas-alt p-3 text-sm text-charcoal-muted">This save made no changes to branding, roles or permissions.</p>}
          {hasBranding && (
            <section>
              <h3 className="mb-2 text-base font-bold">Organisation details</h3>
              <dl className="divide-y divide-stroke rounded-lg border border-stroke text-sm">
                {changes.name && <div className="p-3">
                  <dt className="font-semibold">Organisation name</dt>
                  <dd className="mt-2 grid gap-2 sm:grid-cols-2">
                    <div className="min-w-0 break-words"><span className="block text-xs font-medium text-charcoal-muted">Before</span>{changes.name.before}</div>
                    <div className="min-w-0 break-words"><span className="block text-xs font-medium text-charcoal-muted">After</span>{changes.name.after}</div>
                  </dd>
                </div>}
                {changes.logo && <div className="flex flex-wrap items-center justify-between gap-2 p-3"><dt className="font-semibold">Organisation logo</dt><dd className="capitalize text-charcoal-muted">{changes.logo}</dd></div>}
              </dl>
            </section>
          )}
          {changes?.roles.length > 0 && (
            <section>
              <h3 className="mb-2 text-base font-bold">Roles and permissions</h3>
              <div className="space-y-3">
                {changes.roles.map(role => (
                  <div className="overflow-hidden rounded-lg border border-stroke text-sm" key={role.id}>
                    <header className="border-b border-stroke bg-canvas px-3 py-2.5 sm:px-4">
                      <h4 className="break-words font-semibold">{roleTitle(role)}</h4>
                      <p className="mt-0.5 break-all text-xs text-charcoal-muted">Role ID {role.id}</p>
                    </header>
                    {role.permissions.length ? <ul className="divide-y divide-stroke">{role.permissions.map(permission => <PermissionChange key={permission.page} permission={permission} />)}</ul>
                      : <p className="p-3 text-xs text-charcoal-muted sm:px-4">No permissions changed.</p>}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </Dialog>
  );
}

export default function ConfigurationHistory({ entries }) {
  const [selectedEntry, setSelectedEntry] = useState(null);
  if (!entries.length) return <p className="p-4 text-sm text-charcoal-muted sm:p-5">No changes recorded yet.</p>;

  return (
    <>
      <ol className="max-h-60 divide-y divide-stroke overflow-y-auto" aria-label="Recent saves">
        {[...entries].reverse().map(entry => {
          const summary = changeSummary(entry.changes);
          return (
            <li key={entry.revision}>
              <button type="button" aria-haspopup="dialog" onClick={() => setSelectedEntry(entry)} className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-3 text-left transition-colors hover:bg-brand-light/70 focus-visible:outline-offset-[-3px] sm:px-5">
                <span className="min-w-0 space-y-1">
                  <span className="block break-words text-sm font-semibold leading-snug">{summary[0] || 'No changes'}</span>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-charcoal-muted">
                    <span className="break-all font-medium">{entry.actor}</span>
                    <time dateTime={entry.at}>{new Date(entry.at).toLocaleString()}</time>
                  </span>
                  {summary.length > 1 && <span className="block text-xs font-medium text-brand">+{summary.length - 1} more {summary.length === 2 ? 'change' : 'changes'}</span>}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="rounded-full bg-canvas-alt px-2 py-1 text-xs font-semibold text-charcoal-muted">Revision {entry.revision}</span>
                  <svg className="h-4 w-4 text-brand transition-transform motion-safe:group-hover:translate-x-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {selectedEntry && <RevisionDetails entry={selectedEntry} onClose={() => setSelectedEntry(null)} />}
    </>
  );
}
