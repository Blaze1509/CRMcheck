import { SalesIcon, sinceLabel } from '../utils/salesUi';

const digits = value => String(value || '').replace(/[^0-9]/g, '');
const count = (value, word) => `${(Number(value) || 0).toLocaleString('en-IN')} ${word}${Number(value) === 1 ? '' : 's'}`;
const activity = source => `${count(source?.visitCount, 'visit')} · ${count(source?.callCount, 'call')}`;

/** Table view of the sales directory. The rows are the ones the list view shows; `filtered` adds the counts for the active filters. */
export default function SalesEntryTable({ entries, canEdit, filtered, onOpen, onLogVisit, onLogCall, onEdit }) {
  return (
    <div className="overflow-x-auto">
      <table className="crm-table crm-table--sales w-full">
        <thead><tr><th scope="col">Firm &amp; tax details</th><th scope="col">Contact</th><th scope="col">Location</th><th scope="col">Activity</th><th scope="col">Last activity</th><th scope="col">Actions</th></tr></thead>
        <tbody className="divide-y divide-stroke">
          {entries.map(entry => {
            const whatsapp = digits(entry.whatsappNumber || entry.contactPerson1Number);
            return (
              <tr key={entry.id}>
                <td className="crm-record-customer">
                  <button type="button" className="font-semibold text-left text-charcoal hover:text-brand" onClick={() => onOpen(entry)}>{entry.firmName}</button>
                  <span className="crm-record-tax">GST · {entry.gstNo || '-'}</span>
                </td>
                <td>
                  <div className="font-semibold">{entry.contactPerson1Name || '-'}</div>
                  {entry.contactPerson1Number && <a className="crm-record-location hover:text-brand" href={`tel:${entry.contactPerson1Number}`}>{entry.contactPerson1Number}</a>}
                </td>
                <td>{[entry.area, entry.city].filter(Boolean).join(', ') || '-'}</td>
                <td>
                  <div>{activity(entry)}</div>
                  {filtered && <span className="crm-record-location">In filter: {activity(entry.activity)}</span>}
                </td>
                <td>{entry.lastLoggedAt
                  ? <>{entry.lastLogType === 'VISIT' ? 'Visit' : 'Call'} <time dateTime={entry.lastLoggedAt}>{sinceLabel(entry.lastLoggedAt)}</time></>
                  : 'No activity yet'}</td>
                <td>
                  <div className="sa-table-actions">
                    <button type="button" title="Log visit" aria-label={`Log visit for ${entry.firmName}`} onClick={() => onLogVisit(entry)}><SalesIcon name="pin" size={15} /></button>
                    <button type="button" title="Log call" aria-label={`Log call for ${entry.firmName}`} onClick={() => onLogCall(entry)}><SalesIcon name="phone" size={15} /></button>
                    {canEdit && <button type="button" title="Edit firm" aria-label={`Edit ${entry.firmName}`} onClick={() => onEdit(entry)}><SalesIcon name="edit" size={15} /></button>}
                    {whatsapp && <a title="WhatsApp" aria-label={`WhatsApp ${entry.firmName}`} href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer"><SalesIcon name="chat" size={15} /></a>}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
