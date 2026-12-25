import PageSkeleton from '../components/LoadingSkeleton';
import { ActionButton, BusyIndicator } from '../components/AsyncAction';
import { useEffect, useState } from 'react';
import api from '../api/apiClient';
import ConfigurationHistory from '../components/ConfigurationHistory';
import useBrandingStore from '../store/brandingStore';
import LogoEditor from '../components/LogoEditor';
import { BrandMark } from '../components/WorkspaceUI';
import { loadOrganisationImage } from '../utils/organisationImage';

const pages = ['Dashboard', 'Sales dashboard', 'Orders', 'Profile', 'Team & access', 'Engineer performance', 'Customers', 'Carry-in service', 'Challans', 'Categories', 'Brands', 'Locations'];
const actions = ['View', 'Create', 'Edit', 'Delete', 'Export'];
const defaultSettings = { name: 'My Organisation', logo: '', roles: [] };
const icons = {
  building: 'M4 21V5l8-3 8 3v16 M9 9h1m4 0h1m-6 4h1m4 0h1m-5 8v-4h4v4',
  roles: 'M12 22s7-3 7-10V5l-7-3-7 3v7c0 7 7 10 7 10Z M9 12l2 2 4-4',
  history: 'M3 12a9 9 0 1 1 2.6 6.4M3 5v7h7m2-5v5l3 2',
  save: 'M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12l4 4v12a2 2 0 0 1-2 2Z M7 21v-7h10v7M7 3v5h9',
  plus: 'M12 5v14M5 12h14',
};

function Icon({ name, className = 'h-5 w-5' }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[name]} /></svg>;
}

function SectionHeading({ id, icon, title, description, children }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-stroke px-4 py-4 sm:px-5">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-light text-brand"><Icon name={icon} /></span>
        <div>
          <h2 className="text-base font-bold" id={id}>{title}</h2>
          <p className="text-sm text-charcoal-muted">{description}</p>
        </div>
      </div>
      {children}
    </header>
  );
}

function PermissionCheckbox({ checked, partial, ...props }) {
  return (
    <input type="checkbox" className="h-4 w-4 cursor-pointer align-middle disabled:cursor-not-allowed" checked={checked}
      ref={input => { if (input) input.indeterminate = Boolean(partial && !checked); }} {...props} />
  );
}

function PermissionMatrix({ permissions, setPermissions }) {
  const allSelected = pages.every(page => actions.every(action => permissions[page]?.includes(action)));

  function toggleAction(page, action, selected) {
    setPermissions(previous => {
      const current = previous[page] || [];
      const next = selected ? [...new Set([...current, 'View', action])] : current.filter(item => item !== action);
      return { ...previous, [page]: !selected && action === 'View' ? [] : next };
    });
  }

  return (
    <div className="overflow-hidden rounded-lg border border-stroke bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stroke px-3 py-3 sm:px-4">
        <div>
          <h4 id="configuration-permissions" className="text-sm font-semibold">Page permissions</h4>
          <p className="text-xs text-charcoal-muted">Turning off View clears all permissions for that page.</p>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
          <PermissionCheckbox checked={allSelected} partial={pages.some(page => permissions[page]?.length)}
            onChange={event => {
              const selected = event.target.checked;
              setPermissions(Object.fromEntries(pages.map(page => [page, selected ? [...actions] : []])));
            }} />
          Select all permissions
        </label>
      </div>
      <p className="px-3 pt-2 text-xs text-charcoal-muted sm:hidden">Scroll across to see every action.</p>
      <div className="overflow-x-auto" role="region" aria-labelledby="configuration-permissions" tabIndex={0}>
        <table className="min-w-[34rem] text-center">
          <thead className="bg-canvas-alt">
            <tr>
              <th className="sticky left-0 z-10 w-36 border-r border-stroke bg-canvas-alt px-3 py-2.5 text-left sm:px-4" scope="col">Page</th>
              <th className="px-2 py-2.5" scope="col">All actions</th>
              {actions.map(action => <th className="px-2 py-2.5" key={action} scope="col">{action}</th>)}
            </tr>
          </thead>
          <tbody>
            {pages.map(page => {
              const selectedActions = permissions[page] || [];
              return (
                <tr key={page} className="last:border-0">
                  <th scope="row" className="sticky left-0 z-10 border-r border-stroke bg-white px-3 py-2 text-left text-charcoal sm:px-4">{page}</th>
                  <td className="bg-canvas/60">
                    <PermissionCheckbox aria-label={`Select all permissions for ${page}`}
                      checked={actions.every(action => selectedActions.includes(action))} partial={selectedActions.length > 0}
                      onChange={event => {
                        const selected = event.target.checked;
                        setPermissions(previous => ({ ...previous, [page]: selected ? [...actions] : [] }));
                      }} />
                  </td>
                  {actions.map(action => (
                    <td key={action}>
                      <PermissionCheckbox aria-label={`${action} ${page}`} checked={selectedActions.includes(action)}
                        onChange={event => toggleAction(page, action, event.target.checked)} />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function Configuration() {
  const [settings, setSettings] = useState(defaultSettings);
  const [revision, setRevision] = useState(null);
  const [history, setHistory] = useState([]);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [role, setRole] = useState('');
  const [permissions, setPermissions] = useState({});
  const [roleError, setRoleError] = useState('');
  const [message, setMessage] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [importingImage, setImportingImage] = useState(false);
  const [logoImage, setLogoImage] = useState(null);
  const busy = saving || importingImage;

  useEffect(() => {
    const controller = new AbortController();
    api.get('/configuration', { signal: controller.signal }).then(({ data }) => {
      if (!Number.isInteger(data?.revision)) throw new Error('Missing configuration revision');
      setSettings({ ...defaultSettings, ...data.settings, name: data.settings?.name || defaultSettings.name });
      setHistory(data.history || []);
      setRevision(data.revision);
    }).catch(() => {
      if (!controller.signal.aborted) setLoadError(true);
    });
    return () => controller.abort();
  }, [loadAttempt]);

  function update(fields) {
    setSettings(previous => ({ ...previous, ...fields }));
    setDirty(true);
    setMessage(null);
  }

  function chooseImage(event) {
    const file = event.currentTarget.files[0];
    event.currentTarget.value = '';
    if (file) openLogoEditor(file);
  }

  /** Opens a new file, or the stored logo, in the editor. */
  async function openLogoEditor(source) {
    setImportingImage(true);
    setMessage(null);
    try {
      setLogoImage(await loadOrganisationImage(source));
    } catch (error) {
      setMessage({ text: error.message || 'Could not import the image.', error: true });
    } finally {
      setImportingImage(false);
    }
  }

  function openRole(item = {}) {
    setEditingRole(item);
    setRole(item.name || '');
    setPermissions(item.permissions || {});
    setRoleError('');
  }

  function applyRole(event) {
    event.preventDefault();
    const name = role.trim();
    if (!name) return;
    if (settings.roles.some(item => item !== editingRole && item.name.toLowerCase() === name.toLowerCase())) {
      setRoleError('A role with that name already exists.');
      return;
    }

    const nextRole = { id: editingRole.id || `custom:${crypto.randomUUID()}`, name, permissions };
    const roles = settings.roles.includes(editingRole)
      ? settings.roles.map(item => item === editingRole ? nextRole : item)
      : [...settings.roles, nextRole];
    update({ roles });
    setEditingRole(null);
  }

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      await api.put('/configuration', { revision, settings });
      useBrandingStore.getState().applyBranding(settings);
      setRevision(revision + 1);
      setDirty(false);
      setMessage({ text: 'Configuration saved.' });
    } catch (error) {
      const fallback = error.response?.status === 409
        ? 'Another owner saved changes. Reload the page to get the latest configuration.'
        : 'Could not save configuration. Try again.';
      setMessage({ text: error.response?.data?.error || fallback, error: true });
      setSaving(false);
      return;
    }

    try {
      const { data } = await api.get('/configuration');
      setHistory(data.history || []);
    } catch {
      setMessage({ text: 'Configuration saved. Reload the page to refresh change history.' });
    } finally {
      setSaving(false);
    }
  }

  if (revision === null && !loadError) return <PageSkeleton pathname="/configuration" />;

  let status = 'All changes saved';
  if (editingRole) status = 'Apply or cancel the role draft to save.';
  else if (importingImage) status = 'Preparing logo…';
  else if (saving) status = 'Saving changes…';
  else if (dirty) status = 'Unsaved changes';

  return (
    <div className="crm-page mx-auto max-w-6xl">
      {logoImage && <LogoEditor image={logoImage} name={settings.name} onClose={() => setLogoImage(null)}
        onApply={logo => { update({ logo }); setLogoImage(null); }} />}
      <header className="crm-page-header cf-page-header">
        <div>
          <h1>Workspace configuration</h1>
          <p>Manage your organisation’s branding and custom roles.</p>
        </div>
        {revision !== null && (
          <div className="flex flex-wrap items-center gap-3">
            <span className={`inline-flex items-center gap-2 text-xs font-medium ${dirty || editingRole ? 'text-amber-800' : 'text-charcoal-muted'}`} role="status">
              <span className={`h-2 w-2 rounded-full ${dirty || editingRole ? 'bg-amber-500' : 'bg-emerald-500'}`} aria-hidden="true" />
              {status}
            </span>
            <ActionButton type="button" className="btn-brand-primary" onClick={save} disabled={busy || !dirty || !settings.name.trim() || Boolean(editingRole)}>
              <Icon name="save" className="h-4 w-4" /> Save configuration
            </ActionButton>
          </div>
        )}
      </header>

      {revision === null ? (
        <div className="crm-panel flex flex-wrap items-center gap-3 p-5">
          <p role="alert" className="text-red-700">Could not load configuration.</p>
          <button type="button" className="btn-brand-secondary" onClick={() => { setLoadError(false); setLoadAttempt(attempt => attempt + 1); }}>Retry</button>
        </div>
      ) : (
        <div className="space-y-5">
          {message && <div role={message.error ? 'alert' : 'status'} className={`rounded-lg border px-4 py-3 text-sm ${message.error ? 'border-red-200 bg-red-50 text-red-800' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`}>{message.text}</div>}
          <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <section className="crm-panel min-w-0" aria-labelledby="configuration-branding">
              <SectionHeading id="configuration-branding" icon="building" title="Organisation details" description="Name and logo shown across CallFlow." />
              <fieldset disabled={busy} className="min-w-0 space-y-4 p-4 sm:p-5">
                <label className="block text-sm font-semibold">
                  Organisation name
                  <input className="brand-input mt-1.5 block" required maxLength={160} value={settings.name} onChange={event => update({ name: event.target.value })} />
                </label>
                <div className="flex flex-wrap items-center gap-4 rounded-lg border border-dashed border-stroke bg-canvas/70 p-4">
                  <BrandMark name={settings.name} logo={settings.logo} className="lg-current" />
                  <div className="min-w-0 flex-1 basis-36">
                    <p className="text-sm font-semibold">Organisation logo</p>
                    <p className="text-xs text-charcoal-muted" id="configuration-logo-hint">Full logo with your company name: about 600 × 250 px, PNG with a see-through background. Icon only: 512 × 512 px.</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <label className={`btn-brand-secondary relative !px-3 !py-1.5 ${busy ? 'opacity-50' : 'cursor-pointer focus-within:ring-2 focus-within:ring-brand'}`}>
                        {importingImage ? <><BusyIndicator />Preparing logo…</> : settings.logo ? 'Replace logo' : 'Upload logo'}
                        <input type="file" className="sr-only" accept="image/*" onChange={chooseImage} aria-describedby="configuration-logo-hint" />
                      </label>
                      {settings.logo && <button type="button" className="btn-brand-secondary !px-3 !py-1.5" onClick={() => openLogoEditor(settings.logo)}>Adjust</button>}
                      {settings.logo && <button type="button" className="rounded-md px-2 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50" onClick={() => update({ logo: '' })}>Remove logo</button>}
                    </div>
                  </div>
                </div>
              </fieldset>
            </section>

            <section className="crm-panel min-w-0" aria-labelledby="configuration-history">
              <SectionHeading id="configuration-history" icon="history" title="Change history" description="Open a revision to see what changed." />
              <ConfigurationHistory entries={history} />
            </section>
          </div>

          <section className="crm-panel min-w-0" aria-labelledby="configuration-roles">
            <SectionHeading id="configuration-roles" icon="roles" title="Roles and permissions" description="Control which CRM pages and actions each custom role can use.">
              <button type="button" className="btn-brand-outline" disabled={busy || Boolean(editingRole)} onClick={() => openRole()}>
                <Icon name="plus" className="h-4 w-4" /> Add role
              </button>
            </SectionHeading>
            {settings.roles.length > 0 ? (
              <ul className="divide-y divide-stroke px-4 sm:px-5">
                {settings.roles.map(item => {
                  const pageCount = pages.filter(page => item.permissions?.[page]?.includes('View')).length;
                  return (
                    <li key={item.id || item.name} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div className="min-w-0">
                        <p className="break-words font-semibold">{item.name}</p>
                        <p className="text-xs text-charcoal-muted">{pageCount} of {pages.length} pages accessible</p>
                      </div>
                      <div className="flex gap-2">
                        <button type="button" className="btn-brand-secondary min-w-14 !px-3 !py-1.5" disabled={busy || Boolean(editingRole)} onClick={() => openRole(item)} aria-label={`Edit ${item.name}`}>Edit</button>
                        <button type="button" className="rounded-md px-2 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50" disabled={busy || Boolean(editingRole)} aria-label={`Remove ${item.name}`} onClick={() => update({ roles: settings.roles.filter(role => role !== item) })}>Remove</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : !editingRole && <p className="p-4 text-sm text-charcoal-muted sm:p-5">No custom roles yet. Add a role to define access for your team.</p>}

            {editingRole && (
              <form className="border-t border-stroke bg-canvas/70 p-4 sm:p-5" onSubmit={applyRole} aria-labelledby="configuration-role-editor">
                <fieldset disabled={busy} className="min-w-0 space-y-4">
                  <h3 id="configuration-role-editor" className="text-base font-bold">{editingRole.name ? `Edit ${editingRole.name}` : 'New custom role'}</h3>
                  <label className="block max-w-sm text-sm font-semibold">
                    Role name
                    <input autoFocus required className="brand-input mt-1.5 block" placeholder="e.g. Service coordinator" value={role}
                      aria-invalid={Boolean(roleError)} aria-describedby={roleError ? 'configuration-role-error' : undefined}
                      onChange={event => { setRole(event.target.value); setRoleError(''); }} />
                  </label>
                  {roleError && <p id="configuration-role-error" className="text-sm text-red-700" role="alert">{roleError}</p>}
                  <PermissionMatrix permissions={permissions} setPermissions={setPermissions} />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-charcoal-muted">Apply the role, then save the configuration to publish it.</p>
                    <div className="flex gap-2">
                      <button type="button" className="btn-brand-secondary" onClick={() => setEditingRole(null)}>Cancel</button>
                      <button type="submit" className="btn-brand-primary" disabled={!role.trim()}>Apply role</button>
                    </div>
                  </div>
                </fieldset>
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
