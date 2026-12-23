import Dialog, { DialogHeader } from './Dialog';
import React from 'react';
import useClickOutside from '../hooks/useClickOutside';
import { parseOrderRemark } from './OrderRemarkDisplay';

// Read-only order record, laid out like the call and workshop detail dialogs (RecordDetails): lead with status
// chips, a facts grid, the item list, remarks as notes, and a "who did what, when" strip. Empty values are left out.
const STATUS_CHIP = {
  PENDING: { label: 'Pending', tone: 'warning' },
  ON_HOLD: { label: 'On hold', tone: 'warning' },
  BILLED: { label: 'Billed', tone: 'brand' },
  COMPLETED: { label: 'Transported', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'danger' },
};

const money = value => `₹${Number(value || 0).toLocaleString('en-IN')}`;
const dateTime = value => {
  if (!value) return null;
  const date = new Date(value);
  return `${date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} · ${date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }).toUpperCase()}`;
};
const stamp = (by, at) => [by && `By ${by}`, dateTime(at)].filter(Boolean).join(', ');

function OrderItems({ items, grandTotal }) {
  return (
    <div className="od-items">
      <table>
        <thead>
          <tr><th scope="col">Code</th><th scope="col">Configuration</th><th scope="col" className="is-num">Price</th><th scope="col" className="is-num">Qty</th><th scope="col" className="is-num">Total</th></tr>
        </thead>
        <tbody>
          {items.map((item, index) => (
            <tr key={index}>
              <td className="od-items-code">{item.code}</td>
              <td>{item.configuration || '—'}</td>
              <td className="is-num">{money(item.price)}</td>
              <td className="is-num">{item.qty}</td>
              <td className="is-num od-items-total">{money(item.total)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr><th scope="row" colSpan={4}>Grand total</th><td className="is-num">{money(grandTotal)}</td></tr>
        </tfoot>
      </table>
    </div>
  );
}

const OrderDetailModal = ({ order, onClose }) => {
  const modalRef = useClickOutside(onClose);
  const firm = order.salesEntry || {};
  const items = parseOrderRemark(order.orderRemark);
  const status = STATUS_CHIP[order.status] || { label: order.status?.replace('_', ' ') };
  const contact = [firm.contactPerson1Name, firm.contactPerson1Number].filter(Boolean).join(' · ');
  const location = [firm.city, firm.area].filter(Boolean).join(' · ');
  const dispatch = order.dispatchFrom?.split(',').map(hub => hub.trim()).filter(Boolean).join(', ');

  const facts = [['GST number', firm.gstNo], ['Contact', contact], ['City / Area', location], ['Caller', order.calledBy], ['Dispatch hub', dispatch]]
    .filter(([, value]) => value);
  const notes = [
    !items && ['Order remark', order.orderRemark],
    ['Billing remark', order.billingRemark, stamp(order.billedBy, order.billedAt)],
    ['Transport remark', order.completionRemark, stamp(order.completedBy, order.completedAt)],
    ['Revert remark', order.revertRemark],
  ].filter(note => note && note[1]);
  const steps = [
    { label: 'Created', by: order.createdBy, at: order.createdAt },
    { label: 'Billed', by: order.billedBy, at: order.billedAt },
    { label: 'Transported', by: order.completedBy, at: order.completedAt },
    { label: 'Cancelled', by: order.cancelledBy, at: order.cancelledAt },
  ].filter(step => step.by || step.at);

  return (
    <Dialog onClose={onClose} onClick={event => event.target === event.currentTarget && onClose()} className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
      <div ref={modalRef} className="crm-dialog-surface crm-panel bg-white w-full max-w-3xl max-h-[90vh] overflow-y-auto border border-stroke">
        <DialogHeader>
          <h2>Order #{order.id}</h2>
          <button type="button" aria-label="Close dialog" onClick={onClose} className="w-8 h-8 rounded-lg bg-canvas-alt hover:bg-brand-light flex items-center justify-center transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </DialogHeader>

        <div className="rd-body">
          <div className="rd-lead">
            <h3>{firm.firmName || '—'}</h3>
            <div className="rd-chips">
              <span className={`rd-chip rd-chip--${status.tone || 'neutral'}`}>{status.label}</span>
              {order.brandName && <span className="rd-chip rd-chip--neutral">{order.brandName}</span>}
              {items && <span className="rd-chip rd-chip--neutral">{items.items.length} item{items.items.length === 1 ? '' : 's'} · {money(items.grandTotal)}</span>}
            </div>
          </div>

          {facts.length > 0 && <dl className="rd-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}

          {items && <section className="od-section">
            <h4>Order items</h4>
            <OrderItems items={items.items} grandTotal={items.grandTotal} />
          </section>}

          {order.holds?.length > 0 && <section className="rd-note">
            <h4>Hold history ({order.holds.length})</h4>
            <ol className="od-holds">
              {order.holds.map((hold, index) => <li key={hold.id ?? index}>
                <p>{hold.remark}</p>
                {stamp(hold.heldBy, hold.heldAt) && <small>{stamp(hold.heldBy, hold.heldAt)}</small>}
              </li>)}
            </ol>
          </section>}

          {notes.map(([label, text, detail]) => <section key={label} className="rd-note">
            <h4>{label}</h4>
            {String(text).split('\n').map((line, index) => <p key={index}>{line}</p>)}
            {detail && <small>{detail}</small>}
          </section>)}

          {steps.length > 0 && <ol className="rd-steps">{steps.map(step => <li key={step.label}>
            <span>{step.label}</span><b>{step.by || '—'}</b>{step.at && <time dateTime={new Date(step.at).toISOString()}>{dateTime(step.at)}</time>}
          </li>)}</ol>}
        </div>
      </div>
    </Dialog>
  );
};

export default OrderDetailModal;
