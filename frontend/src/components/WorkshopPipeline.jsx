import { useRef } from 'react';
import { useListMotion } from '../hooks/useMotion';
// Board view of the loaded workshop tickets. Every button calls the page's own handlers,
// so permission checks and confirm dialogs behave exactly as in the list view.
const STAGES = [
  { key: 'PENDING', label: 'In repair', tone: 'warning' },
  { key: 'COMPLETED_NOT_COLLECTED', label: 'Ready for pickup', tone: 'brand' },
  { key: 'COMPLETED_AND_COLLECTED', label: 'Delivered', tone: 'teal' },
];

const shortDate = value => (value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '');
const daysSince = value => (value ? Math.floor((Date.now() - new Date(value).getTime()) / 86400000) : 0);

function TicketCard({ service, canEdit, canSelect, selected, onSelect, onView, onEdit, onComplete, onDeliver }) {
  const waiting = service.status === 'COMPLETED_NOT_COLLECTED' ? daysSince(service.completedAt) : 0;
  return <article className="cf-ticket">
    <header>
      {canSelect && <input type="checkbox" aria-label="Select ticket" checked={selected} onChange={onSelect} />}
      <span className="cf-ticket-date">{shortDate(service.createdAt)}</span>
      {service.warrantyRemark && <span className="cf-ticket-tag is-warranty">Warranty</span>}
      {service.repairingRemark && <span className="cf-ticket-tag is-repairing">Repairing</span>}
      {waiting >= 3 && <span className="cf-ticket-tag is-late">Waiting {waiting}d</span>}
    </header>
    <button type="button" className="cf-ticket-name" onClick={onView}>{service.customerName}</button>
    <p className="cf-ticket-problem"><b>{service.category}</b>{service.serviceDescription && <> · {service.serviceDescription}</>}</p>
    <dl className="cf-ticket-trail">
      <div><dt>Created</dt><dd>{service.createdBy || 'N/A'}</dd></div>
      {service.completedBy && <div><dt>Completed</dt><dd>{service.completedBy}</dd></div>}
      {service.deliveredBy && <div><dt>Delivered</dt><dd>{service.deliveredBy}</dd></div>}
    </dl>
    <footer>
      <button type="button" onClick={onView}>View</button>
      {canEdit && service.status === 'PENDING' && <button type="button" onClick={onEdit}>Edit</button>}
      {service.status === 'PENDING' && <button type="button" className="is-primary" onClick={onComplete}>Complete</button>}
      {service.status === 'COMPLETED_NOT_COLLECTED' && <button type="button" className="is-primary" onClick={onDeliver}>Deliver</button>}
    </footer>
  </article>;
}

export default function WorkshopPipeline({ services, canEdit, canSelect, selectedIds, onSelect, onView, onEdit, onComplete, onDeliver }) {
  const boardRef = useRef(null);
  useListMotion(boardRef, '.cf-pipeline-col, .cf-ticket', services.length);
  return <div ref={boardRef} className="cf-pipeline cf-pipeline--three">
    {STAGES.map(stage => {
      const rows = services.filter(service => service.status === stage.key);
      return <section key={stage.key} className="cf-pipeline-col" aria-label={`${stage.label}: ${rows.length}`}>
        <header><span className={`cf-dot cf-tone-${stage.tone}`} />{stage.label}<b>{rows.length}</b></header>
        <div className="cf-pipeline-cards">
          {rows.length === 0 ? <p className="cf-empty">Nothing here</p> : rows.map(service => <TicketCard key={service.id} service={service}
            canEdit={canEdit} canSelect={canSelect && service.status === 'COMPLETED_AND_COLLECTED'} selected={selectedIds.includes(service.id)}
            onSelect={() => onSelect(service.id)} onView={() => onView(service)} onEdit={() => onEdit(service)}
            onComplete={() => onComplete(service.id)} onDeliver={() => onDeliver(service.id)} />)}
        </div>
      </section>;
    })}
  </div>;
}
