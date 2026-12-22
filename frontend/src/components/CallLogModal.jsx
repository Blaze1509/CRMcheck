import { ActionButton, ActionForm } from './AsyncAction';
import Dialog, { DialogHeader } from './Dialog';
import React, { useState } from 'react';
import useSalesStore from '../store/salesStore';
import useClickOutside from '../hooks/useClickOutside';

const CallLogModal = ({ entry, onClose }) => {
  const [callType, setCallType] = useState('OUTGOING');
  const [remark, setRemark] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { logCall } = useSalesStore();
  const modalRef = useClickOutside(onClose);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await logCall(entry.id, callType, remark);
      onClose();
    } catch (error) {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog onClose={onClose} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-150">
      <div ref={modalRef} className="crm-dialog-surface crm-panel bg-white rounded-lg w-full max-w-md shadow-2xl border border-stroke overflow-hidden">
        <DialogHeader className="flex items-center justify-between px-5 py-4 border-b border-stroke bg-canvas">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-brand-light text-brand flex items-center justify-center">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
              </svg>
            </div>
            <div>
              <span className="text-[10px] font-bold text-brand tracking-wider uppercase">COMMUNICATIONS</span>
              <h3 className="text-base font-bold text-charcoal">Log Call Activity</h3>
            </div>
          </div>
          <button aria-label="Close dialog"
            onClick={onClose} 
            className="w-8 h-8 rounded-lg bg-white text-gray-500 hover:text-charcoal hover:bg-gray-100 flex items-center justify-center text-sm transition-colors border border-gray-200"
          >
            ✕
          </button>
        </DialogHeader>
        <div className="p-5">
          <div className="bg-canvas border border-stroke rounded-lg p-3 mb-4 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-gray-500 tracking-wider">Target Firm</span>
            <span className="text-sm font-bold text-charcoal">{entry.firmName}</span>
          </div>

          <ActionForm onSubmit={handleSubmit} className="crm-dialog-form space-y-4"><div className="crm-dialog-form-body">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">
                Call Direction <span className="text-brand">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setCallType('OUTGOING')}
                  className={`py-2 px-3 rounded-lg border text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
                    callType === 'OUTGOING'
                      ? 'bg-charcoal text-white border-charcoal shadow-xs'
                      : 'bg-white text-gray-700 border-stroke hover:bg-gray-50'
                  }`}
                >
                  <svg className="w-3.5 h-3.5 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                  Outgoing
                </button>
                <button
                  type="button"
                  onClick={() => setCallType('RECEIVED')}
                  className={`py-2 px-3 rounded-lg border text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
                    callType === 'RECEIVED'
                      ? 'bg-charcoal text-white border-charcoal shadow-xs'
                      : 'bg-white text-gray-700 border-stroke hover:bg-gray-50'
                  }`}
                >
                  <svg className="w-3.5 h-3.5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                  </svg>
                  Incoming
                </button>
              </div>
            </div>
            <div>
              <label htmlFor="field-calllogmodal-4974" className="block text-xs font-medium text-gray-600 mb-1.5">
                Call Remark <span className="text-gray-400 font-normal text-xs">(optional)</span>
              </label>
              <textarea  id="field-calllogmodal-4974"
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:bg-white focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-all placeholder:text-gray-400"
                rows="3"
                placeholder="Notes about discussion, customer response, action items..."
              />
            </div>
            </div><div className="crm-dialog-form-footer"><div className="flex gap-2.5 pt-2 border-t border-stroke">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="flex-1 py-2 px-4 bg-white border border-stroke text-charcoal rounded-lg hover:bg-canvas text-xs font-bold transition-colors"
              >
                Cancel
              </button>
              <ActionButton
                type="submit"
                disabled={isSubmitting}
                className="flex-1 py-2 px-4 bg-brand text-white rounded-lg hover:bg-brand-dark disabled:opacity-50 text-xs font-bold transition-all shadow-xs"
              >
                {isSubmitting ? 'Logging...' : 'Confirm Call'}
              </ActionButton>
            </div></div></ActionForm>
        </div>
      </div>
    </Dialog>
  );
};

export default CallLogModal;
