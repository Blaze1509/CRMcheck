import useBrandingStore from '../store/brandingStore';
import { useEffect, useState } from 'react';
import api from '../api/apiClient';
import { prepareOrganisationImage } from '../utils/organisationImage';

const pages = ['Dashboard', 'Sales dashboard', 'Orders', 'Profile', 'Team & access', 'Engineer performance', 'Customers', 'Carry-in service', 'Challans', 'Categories', 'Brands', 'Locations'];
const actions = ['View', 'Create', 'Edit', 'Delete', 'Export'];

export default function Configuration() {
  const [settings, setSettings] = useState({ name: 'My Organisation', logo: '', roles: [] });
  const [revision, setRevision] = useState(null);
  const [history, setHistory] = useState([]);
  const [editingRoleId, setEditingRoleId] = useState(null);
  const [role, setRole] = useState('');
  const [permissions, setPermissions] = useState({});
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [importingImage, setImportingImage] = useState(false);
  useEffect(() => {
    api.get('/configuration').then(({ data }) => {
      setSettings(previous => ({ ...previous, ...data.settings, name: data.settings?.name || previous.name }));
      setHistory(data.history || []);
      setRevision(data.revision);
    }).catch(() => setMessage('Could not load configuration. Refresh to retry.'));
  }, []);
  function update(fields) { setSettings(previous => ({ ...previous, ...fields })); }
  async function importImage(event) {
    const file = event.currentTarget.files[0];
    event.currentTarget.value = '';
    if (!file) return;

    setImportingImage(true);
    setMessage('Preparing image…');
    try {
      update({ logo: await prepareOrganisationImage(file) });
      setMessage('Image ready. Save configuration to apply it.');
    } catch (error) {
      setMessage(error.message || 'Could not import the image.');
    } finally {
      setImportingImage(false);
    }
  }
  function saveRole() {
    const name = role.trim();
    if (!name) return;
    if (settings.roles.some(item => item.id !== editingRoleId && item.name.toLowerCase() === name.toLowerCase())) {
      setMessage('A role with that name already exists.');
      return;
    }
    update({ roles: [...settings.roles.filter(item => editingRoleId ? item.id !== editingRoleId : item.name !== name), { id: editingRoleId || `custom:${crypto.randomUUID()}`, name, permissions }] });
    setMessage('');
    setEditingRoleId(null);
    setRole('');
    setPermissions({});
  }
  async function save() {
    setSaving(true);
    try {
      await api.put('/configuration', { revision, settings });
      useBrandingStore.getState().applyBranding(settings);
      setRevision(revision + 1);
      setMessage('Configuration saved.');
      const { data } = await api.get('/configuration');
      setHistory(data.history || []);
    } catch (error) {
      setMessage(error.response?.data?.error || (error.response?.status === 409 ? 'Another owner saved changes. Refresh before editing again.' : 'Could not save configuration.'));
    } finally { setSaving(false); }
  }
  return <div className="mx-auto max-w-4xl space-y-5 p-6">
    <header className="crm-page-header cf-page-header"><div><span className="cf-eyebrow">Organisation setup</span><h1>Workspace <em>configuration</em></h1><p>Set your organisation details, roles and permissions.</p></div></header>
    <section className="crm-panel space-y-4 rounded-lg p-5">
      <h2 className="font-bold">Organisation details</h2>
      <label className="block">Organisation name<input className="block w-full rounded border p-2" maxLength={160} value={settings.name} onChange={e => update({ name: e.target.value })}/></label>
      <label className="block">Import image<input className="block" type="file" accept="image/*" onChange={importImage} disabled={importingImage || saving || revision === null}/></label>
      {settings.logo && <><img className="h-16 object-contain" src={settings.logo} alt="Organisation logo"/><button type="button" disabled={importingImage || saving} onClick={() => update({ logo: '' })}>Remove image</button></>}
    </section>
    <section className="crm-panel space-y-4 rounded-lg p-5">
      <h2 className="font-bold">User roles</h2>
      {settings.roles.map(item => <div key={item.name} className="flex gap-4"><button onClick={() => { setEditingRoleId(item.id); setRole(item.name); setPermissions(item.permissions); }}>{item.name}</button><button onClick={() => update({ roles: settings.roles.filter(r => r !== item) })}>Remove</button></div>)}
      <label className="block">Role name<input className="block rounded border p-2" value={role} onChange={e => setRole(e.target.value)}/></label>
      {role.trim() && <>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={pages.every(page => actions.every(action => permissions[page]?.includes(action)))}
            ref={input => {
              if (input) {
                const selected = pages.some(page => permissions[page]?.length);
                const allSelected = pages.every(page => actions.every(action => permissions[page]?.includes(action)));
                input.indeterminate = Boolean(selected && !allSelected);
              }
            }}
            onChange={event => {
              const selected = event.target.checked;
              setPermissions(Object.fromEntries(pages.map(page => [page, selected ? [...actions] : []])));
            }}
          />
          Select all permissions
        </label>
        <div className="overflow-auto">
          <table className="w-full">
            <thead>
              <tr><th>Page</th><th>Select all</th>{actions.map(action => <th key={action}>{action}</th>)}</tr>
            </thead>
            <tbody>
              {pages.map(page => {
                const selectedActions = permissions[page] || [];
                const allSelected = actions.every(action => selectedActions.includes(action));
                return <tr key={page}>
                  <th scope="row" className="text-left">{page}</th>
                  <td className="text-center">
                    <input
                      type="checkbox"
                      aria-label={'Select all permissions for ' + page}
                      checked={allSelected}
                      ref={input => { if (input) input.indeterminate = selectedActions.length > 0 && !allSelected; }}
                      onChange={event => {
                        const selected = event.target.checked;
                        setPermissions(previous => ({ ...previous, [page]: selected ? [...actions] : [] }));
                      }}
                    />
                  </td>
                  {actions.map(action => <td className="text-center" key={action}>
                    <input
                      aria-label={action + ' ' + page}
                      type="checkbox"
                      checked={selectedActions.includes(action)}
                      onChange={event => {
                        const selected = event.target.checked;
                        setPermissions(previous => {
                          const current = previous[page] || [];
                          const next = selected
                            ? [...new Set([...current, 'View', action])]
                            : action === 'View' ? [] : current.filter(item => item !== action);
                          return { ...previous, [page]: next };
                        });
                      }}
                    />
                  </td>)}
                </tr>;
              })}
            </tbody>
          </table>
        </div>
        <button onClick={saveRole}>Apply role</button>
      </>}
    </section>
    <button className="rounded bg-brand px-4 py-2 text-white" disabled={saving || importingImage || revision === null || !settings.name.trim() || Boolean(role.trim())} onClick={save}>Save configuration</button>
    <section className="crm-panel rounded-lg p-5"><h2 className="font-bold">Change history</h2>{history.length ? [...history].reverse().map(entry => <p key={entry.revision}>{entry.actor} saved configuration · {new Date(entry.at).toLocaleString()}</p>) : <p>No changes recorded yet.</p>}</section>
    <p role="status">{message}</p>
  </div>;
}
