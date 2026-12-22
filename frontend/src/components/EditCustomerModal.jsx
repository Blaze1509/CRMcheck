import { ActionButton, ActionForm } from './AsyncAction';
import Dialog, { DialogHeader } from './Dialog';
import React, { useState, useEffect } from 'react';
import useCallStore from '../store/callStore';

const EditCustomerModal = ({ customer, isOpen, onClose, onSaved }) => {
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    address: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { updateCustomer } = useCallStore();

  useEffect(() => {
    if (customer && isOpen) {
      setFormData({
        name: customer.name || '',
        phone: customer.phone || '',
        email: customer.email || '',
        address: customer.address || ''
      });
    }
  }, [customer, isOpen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    try {
      const updated = await updateCustomer(customer.id, formData);
      onSaved?.(updated);
      onClose();
    } catch (error) {
      // Error handled in store
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <Dialog onClose={onClose} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-150" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="crm-dialog-surface crm-panel bg-white rounded-lg shadow-xl w-full max-w-md border border-stroke">
        <DialogHeader className="flex justify-between items-center pb-3 mb-4 border-b border-stroke">
          <h2 className="text-base font-bold text-charcoal">Edit Customer Record</h2>
          <button aria-label="Close dialog" onClick={onClose} className="w-7 h-7 rounded-lg bg-canvas-alt hover:bg-brand-light hover:text-brand text-charcoal-muted flex items-center justify-center transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </DialogHeader>
        
        <ActionForm onSubmit={handleSubmit} className="crm-dialog-form crm-structured-form space-y-3.5"><div className="crm-dialog-form-body">
          <div>
            <label htmlFor="field-editcustomermodal-2291" className="block text-xs font-medium text-charcoal mb-1">Name <span className="text-brand">*</span></label>
            <input id="field-editcustomermodal-2291"
              type="text"
              value={formData.name}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
              className="w-full px-3 py-2 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
              required
            />
          </div>
          
          <div>
            <label htmlFor="field-editcustomermodal-2874" className="block text-xs font-medium text-charcoal mb-1">Phone <span className="text-brand">*</span></label>
            <input id="field-editcustomermodal-2874"
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
              className="w-full px-3 py-2 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
              required
            />
          </div>
          
          <div>
            <label htmlFor="field-editcustomermodal-3420" className="block text-xs font-medium text-charcoal mb-1">Email</label>
            <input id="field-editcustomermodal-3420"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
              className="w-full px-3 py-2 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
            />
          </div>
          
          <div>
            <label htmlFor="field-editcustomermodal-3946" className="block text-xs font-medium text-charcoal mb-1">Address</label>
            <textarea id="field-editcustomermodal-3946"
              value={formData.address}
              onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
              className="w-full px-3 py-2 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
              rows="3"
            />
          </div>
          
          </div><div className="crm-dialog-form-footer"><div className="flex gap-2 pt-2 border-t border-stroke">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas-alt text-xs font-semibold transition-colors"
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <ActionButton
              type="submit"
              className="flex-1 bg-brand hover:bg-brand-dark text-white py-2 rounded-lg font-semibold text-xs shadow-xs transition-colors disabled:opacity-50"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Updating...' : 'Save Changes'}
            </ActionButton>
          </div></div></ActionForm>
      </div>
    </Dialog>
  );
};

export default EditCustomerModal;