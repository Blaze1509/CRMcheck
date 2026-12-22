import { ActionButton, ActionForm } from './AsyncAction';
import Dialog, { DialogHeader } from './Dialog';
import React, { useState } from 'react';
import useOrderStore from '../store/orderStore';
import useClickOutside from '../hooks/useClickOutside';

const OrderCompleteModal = ({ order, onClose }) => {
  const [completionRemark, setCompletionRemark] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { completeOrder } = useOrderStore();
  const modalRef = useClickOutside(onClose);

  const handleSubmit = async (e) => {
    e.preventDefault();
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
      <div ref={modalRef} className="crm-dialog-surface crm-panel bg-white rounded-lg w-full max-w-md shadow-xl border border-stroke overflow-hidden">
        <DialogHeader className="flex items-center justify-between px-5 py-4 border-b border-stroke bg-canvas">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            <h3 className="text-base font-bold text-charcoal">Transport Order</h3>
          </div>
          <button aria-label="Close dialog"
            onClick={onClose} 
            className="w-7 h-7 rounded-lg bg-white text-charcoal-muted hover:text-brand hover:bg-brand-light flex items-center justify-center transition-colors border border-stroke"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </DialogHeader>
        <div className="p-5">
          <div className="bg-canvas border border-stroke rounded-lg p-3 mb-4 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase text-charcoal-muted tracking-wider">Firm Name</span>
            <span className="text-xs font-bold text-charcoal">{order.salesEntry?.firmName}</span>
          </div>

          <ActionForm onSubmit={handleSubmit} className="crm-dialog-form space-y-3.5"><div className="crm-dialog-form-body">
            <div>
              <label htmlFor="field-ordercompletemodal-2606" className="block text-xs font-medium text-charcoal mb-1">
                Transport Remark / Tracking <span className="text-brand">*</span>
              </label>
              <textarea  id="field-ordercompletemodal-2606"
                value={completionRemark}
                onChange={e => setCompletionRemark(e.target.value)}
                rows={3}
                placeholder="Enter transport details, vehicle/tracking number..."
                autoFocus
                className="w-full px-3 py-2 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all placeholder:text-gray-400"
              />
            </div>
            <p className="text-[11px] text-charcoal-muted bg-canvas p-2 rounded-md border border-stroke">
              Timestamp will be automatically recorded upon confirmation.
            </p>
            </div><div className="crm-dialog-form-footer"><div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="flex-1 py-2 px-3 bg-canvas-alt text-charcoal rounded-lg hover:bg-stroke text-xs font-semibold transition-colors"
              >
                Cancel
              </button>
              <ActionButton
                type="submit"
                disabled={!completionRemark.trim() || isSubmitting}
                className="flex-1 py-2 px-3 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 text-xs font-semibold transition-colors shadow-xs"
              >
                {isSubmitting ? 'Transporting...' : 'Confirm Transport'}
              </ActionButton>
            </div></div></ActionForm>
        </div>
      </div>
    </Dialog>
  );
};

export default OrderCompleteModal;
