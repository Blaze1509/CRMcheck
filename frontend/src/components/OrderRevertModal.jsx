import { ActionButton, ActionForm } from './AsyncAction';
import Dialog, { DialogHeader } from './Dialog';
import React, { useState } from 'react';
import useOrderStore from '../store/orderStore';
import useClickOutside from '../hooks/useClickOutside';

const REMARK_CONFIG = {
  ON_HOLD:  { label: 'Hold Remark',       placeholder: 'Enter hold reason...', required: true },
  BILLED:   { label: 'Billing Remark',    placeholder: 'Enter billing details...', required: true },
  PENDING:  { label: 'Revert Remark',     placeholder: 'Optional note...', required: false },
};

const OrderRevertModal = ({ order, onClose }) => {
  const [secretPassword, setSecretPassword] = useState('');
  const [targetStatus, setTargetStatus] = useState('PENDING');
  const [remark, setRemark] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { revertOrder } = useOrderStore();
  const modalRef = useClickOutside(onClose);

  const config = REMARK_CONFIG[targetStatus];
  const canSubmit = secretPassword.trim() && (!config.required || remark.trim()) && !isSubmitting;

  const handleStatusChange = (s) => {
    setTargetStatus(s);
    setRemark('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setIsSubmitting(true);
    try {
      await revertOrder(order.id, secretPassword, targetStatus, remark.trim() || undefined);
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
            <span className="w-2 h-2 rounded-full bg-brand"></span>
            <h3 className="text-base font-bold text-charcoal">Revert Cancelled Order</h3>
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
          <div className="bg-canvas border border-stroke rounded-lg p-3 mb-3 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase text-charcoal-muted tracking-wider">Target Firm</span>
            <span className="text-xs font-bold text-charcoal">{order.salesEntry?.firmName}</span>
          </div>

          <div className="bg-brand-light/50 border border-brand/20 rounded-lg p-2.5 mb-4 text-xs text-brand">
            <span className="font-bold">Cancelled by {order.cancelledBy || 'System'}</span> on{' '}
            {order.cancelledAt ? new Date(order.cancelledAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
          </div>

          <ActionForm onSubmit={handleSubmit} className="crm-dialog-form space-y-3.5"><div className="crm-dialog-form-body">
            <div>
              <label className="block text-xs font-medium text-charcoal mb-1.5">
                Revert to Status <span className="text-brand">*</span>
              </label>
              <div className="grid grid-cols-3 gap-2">
                {['PENDING', 'ON_HOLD', 'BILLED'].map(s => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleStatusChange(s)}
                    className={`py-1.5 px-2 text-xs font-semibold rounded-lg border transition-all text-center ${
                      targetStatus === s
                        ? 'bg-charcoal text-white border-charcoal shadow-xs'
                        : 'bg-white text-charcoal border-stroke hover:bg-canvas'
                    }`}
                  >
                    {s.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="field-orderrevertmodal-4725" className="block text-xs font-medium text-charcoal mb-1">
                {config.label} {config.required && <span className="text-brand">*</span>}
              </label>
              <textarea id="field-orderrevertmodal-4725"
                value={remark}
                onChange={e => setRemark(e.target.value)}
                rows={2}
                placeholder={config.placeholder}
                className="w-full px-3 py-2 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all placeholder:text-gray-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-charcoal mb-1">
                Secret Password <span className="text-brand">*</span>
              </label>
              <div className="relative">
                <input aria-label="Enter secret authorization password"
                  type={showPassword ? 'text' : 'password'}
                  value={secretPassword}
                  onChange={e => setSecretPassword(e.target.value)}
                  placeholder="Enter secret authorization password"
                  autoFocus
                  className="w-full px-3 py-2 pr-12 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(p => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal-muted hover:text-charcoal text-xs font-semibold"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            </div><div className="crm-dialog-form-footer"><div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="flex-1 py-2 px-3 bg-canvas-alt text-charcoal rounded-lg hover:bg-brand-dark hover:text-white text-xs font-semibold transition-colors"
              >
                Cancel
              </button>
              <ActionButton
                type="submit"
                disabled={!canSubmit}
                className="flex-1 py-2 px-3 bg-brand text-white rounded-lg hover:bg-brand-dark disabled:opacity-50 text-xs font-semibold transition-colors shadow-xs"
              >
                {isSubmitting ? 'Reverting...' : 'Revert Order'}
              </ActionButton>
            </div></div></ActionForm>
        </div>
      </div>
    </Dialog>
  );
};

export default OrderRevertModal;
