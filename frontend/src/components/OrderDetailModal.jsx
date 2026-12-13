import Dialog from './Dialog';
import React from 'react';
import useClickOutside from '../hooks/useClickOutside';
import OrderRemarkDisplay, { RemarkSummary, parseOrderRemark } from './OrderRemarkDisplay';

const STATUS_BADGE = {
  PENDING:   'bg-brand-light text-brand border border-brand/30',
  ON_HOLD:   'bg-canvas-alt text-charcoal border border-stroke',
  BILLED:    'bg-charcoal text-white',
  COMPLETED: 'bg-charcoal text-white',
  CANCELLED: 'bg-brand-light text-brand',
};

const STATUS_LABEL = {
  PENDING:   'Pending',
  ON_HOLD:   'On Hold',
  BILLED:    'Billed',
  COMPLETED: 'Transported',
  CANCELLED: 'Cancelled',
};

const formatDate = (d) =>
  d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

const Row = ({ label, value }) => value ? (
  <div className="flex gap-2 text-xs">
    <span className="font-bold text-charcoal-muted min-w-[120px] uppercase tracking-wider">{label}:</span>
    <span className="text-charcoal font-semibold">{value}</span>
  </div>
) : null;

const OrderDetailModal = ({ order, onClose }) => {
  const modalRef = useClickOutside(onClose);

  return (
    <Dialog onClose={onClose} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-150">
      <div ref={modalRef} className="crm-panel bg-white rounded-lg w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl border border-stroke">
        <div className="flex items-center justify-between p-5 sm:p-6 border-b border-stroke">
          <div>
            <span className="inline-block text-brand text-xs font-bold uppercase tracking-widest bg-brand-light px-2.5 py-0.5 rounded-md mb-1 border border-brand/20">
              ORDER #{order.id}
            </span>
            <h3 className="text-lg font-bold text-charcoal">{order.salesEntry?.firmName}</h3>
            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold mt-1.5 ${STATUS_BADGE[order.status]}`}>
              {STATUS_LABEL[order.status] || order.status?.replace('_', ' ')}
            </span>
          </div>
          <button aria-label="Close dialog" onClick={onClose} className="w-7 h-7 rounded-lg bg-canvas-alt hover:bg-brand-light hover:text-brand text-charcoal-muted flex items-center justify-center transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-3.5">
          {/* Firm Info */}
          <div className="bg-canvas rounded-lg p-3.5 space-y-2 border border-stroke">
            <p className="text-[11px] font-bold text-brand uppercase tracking-wider mb-1.5">Firm Details</p>
            <Row label="Firm" value={order.salesEntry?.firmName} />
            <Row label="Brand" value={order.brandName} />
            <Row label="GST No" value={order.salesEntry?.gstNo} />
            <Row label="Contact" value={`${order.salesEntry?.contactPerson1Name} (${order.salesEntry?.contactPerson1Number})`} />
            <Row label="City" value={`${order.salesEntry?.city}${order.salesEntry?.area ? ` · ${order.salesEntry.area}` : ''}`} />
          </div>

          {/* Order Info */}
          <div className="bg-canvas rounded-lg p-3.5 space-y-2 border border-stroke">
            <p className="text-[11px] font-bold text-charcoal uppercase tracking-wider mb-1.5">Order Specifications</p>
            {!parseOrderRemark(order.orderRemark) && (
              <div className="flex gap-2 text-xs">
                <span className="font-bold text-charcoal-muted min-w-[120px] uppercase tracking-wider">Remark:</span>
                <span className="text-charcoal font-semibold">{order.orderRemark}</span>
              </div>
            )}
            <Row label="Caller" value={order.calledBy} />
            <Row label="Dispatch Hub" value={order.dispatchFrom?.split(',').map(loc => loc.trim()).filter(Boolean).join(', ')} />
            <Row label="Created By" value={order.createdBy} />
            <Row label="Created At" value={formatDate(order.createdAt)} />
          </div>

          {/* Order Items (table format remark) */}
          {parseOrderRemark(order.orderRemark) && (
            <div className="bg-canvas rounded-lg p-3.5 border border-stroke">
              <p className="text-[11px] font-bold text-charcoal uppercase tracking-wider mb-2.5">Order Items</p>
              <OrderRemarkDisplay remark={order.orderRemark} />
            </div>
          )}

          {/* Hold History */}
          {order.holds?.length > 0 && (
            <div className="bg-brand-light/40 rounded-lg p-3.5 border border-brand/20">
              <p className="text-[11px] font-bold text-brand uppercase tracking-wider mb-1.5">Hold History ({order.holds.length})</p>
              <div className="space-y-2">
                {order.holds.map(h => (
                  <div key={h.id} className="text-xs border-l-2 border-brand pl-2.5">
                    <p className="text-charcoal font-semibold">{h.remark}</p>
                    <p className="text-[11px] text-charcoal-muted mt-0.5">{h.heldBy} · {formatDate(h.heldAt)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Billing Info */}
          {order.billingRemark && (
            <div className="bg-canvas rounded-lg p-3.5 space-y-2 border border-stroke">
              <p className="text-[11px] font-bold text-charcoal uppercase tracking-wider mb-1.5">Billing Information</p>
              <Row label="Billing Remark" value={order.billingRemark} />
              <Row label="Billed By" value={order.billedBy} />
              <Row label="Billed At" value={formatDate(order.billedAt)} />
            </div>
          )}

          {/* Transport Info */}
          {order.completionRemark && (
            <div className="bg-canvas rounded-lg p-3.5 space-y-2 border border-stroke">
              <p className="text-[11px] font-bold text-charcoal uppercase tracking-wider mb-1.5">Transport Details</p>
              <Row label="Transport Remark" value={order.completionRemark} />
              <Row label="Transported By" value={order.completedBy} />
              <Row label="Transported At" value={formatDate(order.completedAt)} />
            </div>
          )}
        </div>

        <div className="p-4 border-t border-stroke bg-canvas">
          <button onClick={onClose} className="w-full py-2 bg-charcoal hover:bg-charcoal-dark text-white rounded-lg text-xs font-semibold transition-colors">
            Close
          </button>
        </div>
      </div>
    </Dialog>
  );
};

export default OrderDetailModal;
