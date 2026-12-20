import Dialog, { DialogHeader } from './Dialog';
import WorkTags from './WorkTags';
import { challanState } from '../utils/challan';

const dateTime = value => {
  if (!value) return null;
  const date = new Date(value);
  return `${date.toLocaleDateString('en-GB')} · ${date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }).toUpperCase()}`;
};

/** Read-only record dialog shared by service calls and workshop tickets. Empty values are left out. */
export function RecordDetails({ title, name, phone, email, address, chips, tags, people, notes, onClose, surfaceRef }) {
  const contact = [['Phone', phone], ['Email', email], ['Address', address]].filter(([, value]) => value);
  return (
    <Dialog onClose={onClose} onClick={event => event.target === event.currentTarget && onClose()} className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
      <div ref={surfaceRef} className="crm-dialog-surface crm-panel bg-white w-full max-w-2xl max-h-[90vh] overflow-y-auto border border-stroke">
        <DialogHeader>
          <h2>{title}</h2>
          <button type="button" aria-label="Close dialog" onClick={onClose} className="w-8 h-8 rounded-lg bg-canvas-alt hover:bg-brand-light flex items-center justify-center transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </DialogHeader>
        <div className="rd-body">
          <div className="rd-lead">
            <h3>{name}</h3>
            <div className="rd-chips">{chips.filter(Boolean).map(chip => <span key={chip.label} className={`rd-chip rd-chip--${chip.tone || 'neutral'}`}>{chip.label}</span>)}{tags}</div>
          </div>
          <dl className="rd-facts">{contact.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          {notes.filter(([, text]) => text).map(([label, text, detail, tone]) => <section key={label} className={`rd-note ${tone ? `ws-${tone}` : ''}`}>
            <h4>{label}</h4>
            {String(text).split('\n').map((line, index) => <p key={index}>{line}</p>)}
            {detail && <small>{detail}</small>}
          </section>)}
          <ol className="rd-steps">{people.filter(step => step.by || step.at).map(step => <li key={step.label}>
            <span>{step.label}</span><b>{step.by || '—'}</b>{step.at && <time dateTime={new Date(step.at).toISOString()}>{dateTime(step.at)}</time>}
          </li>)}</ol>
        </div>
      </div>
    </Dialog>
  );
}

const CALL_CHIPS = {
  PENDING: [{ label: 'Pending', tone: 'warning' }],
  ASSIGNED: [{ label: 'Pending', tone: 'warning' }, { label: 'Assigned', tone: 'brand' }],
  VISITED: [{ label: 'Pending', tone: 'warning' }, { label: 'Assigned', tone: 'brand' }, { label: 'Visited', tone: 'violet' }],
  COMPLETED: [{ label: 'Completed', tone: 'success' }],
};

/** Service call: the same content from the table and from the phone cards. */
export function CallDetails({ call, onClose, surfaceRef }) {
  const state = challanState(call);
  const challan = state ? { label: state.label, tone: state.done ? 'success' : 'warning' } : call.status === 'COMPLETED' && { label: 'No delivery challan' };
  return <RecordDetails title="Call Details" surfaceRef={surfaceRef} onClose={onClose}
    name={call.customerName} phone={call.phone} email={call.email} address={call.address}
    chips={[{ label: call.category }, ...(CALL_CHIPS[call.status] || [{ label: call.status }]), challan, call.callCount > 1 && { label: `Called ${call.callCount} times` }]}
    notes={[['Problem Description', call.problem], ['Engineer Instructions', call.engineerRemark], ['Visit History', call.visitedRemark], ['Completion Remark', call.remark], ['Delivery Challan Remark', call.dcRemark]]}
    people={[{ label: 'Created', by: call.createdBy, at: call.createdAt }, { label: 'Assigned to', by: call.assignedTo, at: call.assignedAt }, { label: 'Completed', by: call.completedBy, at: call.completedAt }]} />;
}

const TICKET_CHIPS = {
  PENDING: { label: 'Pending', tone: 'warning' },
  COMPLETED_NOT_COLLECTED: { label: 'Completed, not collected', tone: 'brand' },
  COMPLETED_AND_COLLECTED: { label: 'Delivered', tone: 'success' },
};

/** Workshop (carry-in) ticket. */
export function TicketDetails({ service, onClose, surfaceRef }) {
  const stamp = (by, at) => by && `By ${by}${at ? `, ${dateTime(at)}` : ''}`;
  return <RecordDetails title="Service Details" surfaceRef={surfaceRef} onClose={onClose}
    name={service.customerName} phone={service.phone} email={service.email} address={service.address}
    chips={[{ label: service.category }, TICKET_CHIPS[service.status] || { label: service.status }]}
    tags={<WorkTags service={service} />}
    notes={[['Service Description', service.serviceDescription], ['Check History', service.checkRemark, null, 'check'],
      ['Warranty Remark', service.warrantyRemark, stamp(service.warrantyBy, service.warrantyAt), 'warranty'],
      ['Repairing Remark', service.repairingRemark, stamp(service.repairingBy, service.repairingAt), 'repairing'],
      ['Complete Remark', service.completeRemark], ['Deliver Remark', service.deliverRemark]]}
    people={[{ label: 'Created', by: service.createdBy, at: service.createdAt }, { label: 'Completed', by: service.completedBy, at: service.completedAt }, { label: 'Delivered', by: service.deliveredBy, at: service.deliveredAt }]} />;
}
