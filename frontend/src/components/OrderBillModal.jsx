import { ActionButton } from './AsyncAction';
import Dialog, { DialogHeader } from './Dialog';
import React, { useState } from 'react';
import useOrderStore from '../store/orderStore';
import useClickOutside from '../hooks/useClickOutside';
import OrderRemarkDisplay from './OrderRemarkDisplay';

const OrderBillModal = ({ order, onClose }) => {
  const [step, setStep] = useState(1);
  const [billingRemark, setBillingRemark] = useState('');
  const [completionRemark, setCompletionRemark] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { billOrder, completeOrder } = useOrderStore();
  const modalRef = useClickOutside(onClose);

  const handleBill = async () => {
    if (!billingRemark.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await billOrder(order.id, billingRemark.trim());
      setIsSubmitting(false);
      onClose();
    } catch {
      setIsSubmitting(false);
    }
  };

  const handleComplete = async () => {
    if (!completionRemark.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await completeOrder(order.id, completionRemark.trim());
      onClose();
    } catch {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog onClose={onClose} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-150">
      <div ref={modalRef} className="crm-dialog-surface crm-panel bg-white rounded-lg w-full max-w-md shadow-xl border border-stroke">
        <DialogHeader className="flex items-center justify-between pb-3 mb-4 border-b border-stroke">
          <h3 className="text-base font-bold text-charcoal">
            {step === 1 ? 'Bill Order' : 'Transport Order'}
          </h3>
          <button aria-label="Close dialog" onClick={onClose} className="w-7 h-7 rounded-lg bg-canvas-alt hover:bg-brand-light hover:text-brand text-charcoal-muted flex items-center justify-center transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </DialogHeader>

        <div className="space-y-3.5">
          <p className="text-xs text-charcoal-muted">
            Firm: <strong className="text-charcoal">{order.salesEntry?.firmName}</strong>
          </p>
          {order.orderRemark && (
            <div className="bg-canvas border border-stroke rounded-lg p-3">
              <p className="text-[10px] font-bold text-charcoal-muted uppercase tracking-wider mb-1">Order Remark</p>
              <OrderRemarkDisplay remark={order.orderRemark} />
            </div>
          )}

          {/* Step indicator */}
          <div className="flex items-center gap-2 text-xs">
            <span className={`px-2.5 py-0.5 rounded-md font-semibold text-[11px] ${step === 1 ? 'bg-brand text-white shadow-xs' : 'bg-charcoal text-white'}`}>
              1. Billing
            </span>
            <span className="text-stroke">→</span>
            <span className={`px-2.5 py-0.5 rounded-md font-semibold text-[11px] ${step === 2 ? 'bg-brand text-white shadow-xs' : 'bg-canvas-alt text-charcoal-muted'}`}>
              2. Transport
            </span>
          </div>

          {step === 1 && (
            <div className="space-y-3 pt-1">
              <div>
                <label htmlFor="field-orderbillmodal-3631" className="block text-xs font-medium text-charcoal mb-1">
                  Billing Remark <span className="text-brand">*</span>
                </label>
                <textarea  id="field-orderbillmodal-3631"
                  value={billingRemark}
                  onChange={e => setBillingRemark(e.target.value)}
                  rows={3}
                  placeholder="Enter invoice number / billing details..."
                  autoFocus
                  className="w-full px-3 py-2 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas-alt text-xs font-semibold transition-colors"
                >
                  Cancel
                </button>
                <ActionButton
                  onClick={handleBill}
                  disabled={!billingRemark.trim() || isSubmitting}
                  className="flex-1 py-2 bg-brand hover:bg-brand-dark text-white rounded-lg font-semibold text-xs shadow-xs transition-colors disabled:opacity-50"
                >
                  {isSubmitting ? 'Billing...' : 'Save & Continue'}
                </ActionButton>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3 pt-1">
              <div className="bg-brand-light border border-brand/20 rounded-lg p-2.5 text-xs font-semibold text-brand">
                Order Billed — enter transport tracking details
              </div>
              <div>
                <label htmlFor="field-orderbillmodal-5468" className="block text-xs font-medium text-charcoal mb-1">
                  Transport Remark <span className="text-brand">*</span>
                </label>
                <textarea  id="field-orderbillmodal-5468"
                  value={completionRemark}
                  onChange={e => setCompletionRemark(e.target.value)}
                  rows={3}
                  placeholder="Courier name, LR number, vehicle number..."
                  autoFocus
                  className="w-full px-3 py-2 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas-alt text-xs font-semibold transition-colors"
                >
                  Close
                </button>
                <ActionButton
                  onClick={handleComplete}
                  disabled={!completionRemark.trim() || isSubmitting}
                  className="flex-1 py-2 bg-brand hover:bg-brand-dark text-white rounded-lg font-semibold text-xs shadow-xs transition-colors disabled:opacity-50"
                >
                  {isSubmitting ? 'Completing...' : 'Finalize Transport'}
                </ActionButton>
              </div>
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
};

export default OrderBillModal;
