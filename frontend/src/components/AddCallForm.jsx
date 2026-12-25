import { ActionButton, ActionForm } from './AsyncAction';
import Dialog, { DialogHeader } from './Dialog';
import React, { useState, useEffect, useRef } from 'react';
import useCallStore from '../store/callStore';
import useAuthStore from '../store/authStore';
import useCategoryStore from '../store/categoryStore';
import useClickOutside from '../hooks/useClickOutside';
import apiClient from '../api/apiClient';
import toast from 'react-hot-toast';
import { applyCallIncrement } from '../utils/callUpdates';
import { createLatestRequest } from '../utils/latestRequest';

const AddCallForm = ({ onClose }) => {
  const [formData, setFormData] = useState({
    customerName: '',
    phone: '',
    email: '',
    address: '',
    problem: '',
    category: '',
    assignedTo: '',
    engineerRemark: ''
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [customerFound, setCustomerFound] = useState(false);
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [duplicateCall, setDuplicateCall] = useState(null);
  
  const { addCall, findCustomerByPhone } = useCallStore();
  const { user, users } = useAuthStore();
  const { categories, fetchCategories } = useCategoryStore();
  const canAssign = user?.role === 'HOST' || user?.role === 'ADMIN';

  const modalRef = useClickOutside(() => {
    if (!showDuplicateModal) onClose();
  });
  const duplicateModalRef = useClickOutside(() => {
    setShowDuplicateModal(false);
    setIsSubmitting(false);
  });

  useEffect(() => {
    if (categories.length === 0) {
      fetchCategories();
    }
  }, [categories.length, fetchCategories]);

  const [phoneLookup] = useState(createLatestRequest);
  useEffect(() => () => phoneLookup.cancel(), [phoneLookup]);

  // Removes details that belong to a previously matched customer, never what the user typed.
  const filledCustomer = useRef(false);
  const clearFilledCustomer = () => {
    setCustomerFound(false);
    if (!filledCustomer.current) return;
    filledCustomer.current = false;
    setFormData(prev => ({ ...prev, customerName: '', email: '', address: '' }));
  };

  const handlePhoneChange = async (phone) => {
    setFormData(prev => ({ ...prev, phone }));

    if (phone.length >= 10) {
      const lookup = phoneLookup.begin();
      const existingCustomer = await findCustomerByPhone(phone, { signal: lookup.signal });
      // Only the lookup for the phone currently typed may fill (or clear) the customer fields.
      if (!lookup.isLatest()) return;
      if (existingCustomer) {
        setFormData(prev => ({
          ...prev,
          customerName: existingCustomer.name || '',
          email: existingCustomer.email || '',
          address: existingCustomer.address || ''
        }));
        filledCustomer.current = true;
        setCustomerFound(true);
      } else {
        clearFilledCustomer();
      }
    } else {
      phoneLookup.cancel();
      clearFilledCustomer();
    }
  };

  const checkForDuplicate = async () => {
    try {
      const response = await apiClient.post('/calls/check-duplicate', {
        phone: formData.phone,
        category: formData.category
      });
      
      if (response.data.duplicate) {
        setDuplicateCall(response.data.existingCall);
        setShowDuplicateModal(true);
        return true;
      }
      return false;
    } catch (error) {
      console.error('Error checking duplicate:', error);
      return false;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    
    setIsSubmitting(true);
    
    try {
      const isDuplicate = await checkForDuplicate();
      if (isDuplicate) {
        setIsSubmitting(false);
        return;
      }
      
      await addCall({
        ...formData,
        createdBy: user.username,
        status: 'PENDING'
      });

      onClose();
    } catch (error) {
      console.error('Error adding call:', error);
      setIsSubmitting(false);
    }
  };

  const handleUpdateExisting = async () => {
    try {
      const response = await apiClient.put(`/calls/${duplicateCall.id}/increment`);
      // The response is authoritative for this change; no fixed wait or full call-list reload is needed.
      useCallStore.setState(state => ({ calls: applyCallIncrement(state.calls, response.data) }));
      const isVisited = duplicateCall.status === 'VISITED';
      const message = isVisited
        ? 'Existing visited call updated - marked as called again'
        : 'Existing call updated - marked as called again';
      toast.success(message);
      setShowDuplicateModal(false);
      onClose();
    } catch {
      toast.error('Failed to update existing call');
    }
  };

  const handleAddNew = async () => {
    try {
      await addCall({
        ...formData,
        createdBy: user.username,
        status: 'PENDING'
      });
      setShowDuplicateModal(false);
      onClose();
    } catch (error) {
      console.error('Error adding call:', error); // addCall already told the user
    }
  };

  return (
    <Dialog onClose={onClose} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-150">
      <div ref={modalRef} className="crm-dialog-surface crm-panel bg-white rounded-lg w-full max-w-3xl max-h-[90vh] overflow-y-auto border border-stroke shadow-xl">
        <DialogHeader className="flex justify-between items-center mb-5 pb-3 border-b border-stroke">
          <div>
            <span className="inline-flex items-center text-[11px] font-bold uppercase tracking-wider text-brand bg-brand-light px-2 py-0.5 rounded-md mb-1 border border-brand/20">
              New Ticket
            </span>
            <h2 className="text-lg font-bold text-charcoal">Add New Call</h2>
          </div>
          <button aria-label="Close dialog"
            onClick={onClose}
            className="w-7 h-7 rounded-lg bg-canvas-alt hover:bg-brand-light hover:text-brand text-charcoal-muted flex items-center justify-center transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </DialogHeader>

        <ActionForm onSubmit={handleSubmit} className="crm-dialog-form crm-structured-form space-y-3.5"><div className="crm-dialog-form-body"><fieldset className="crm-form-section"><legend><span>01</span>Customer details</legend><div className="crm-form-grid"><div>
            <label htmlFor="field-addcallform-5912" className="block text-xs font-medium text-charcoal mb-1">
              Phone Number <span className="text-brand">*</span>
            </label>
            <input  id="field-addcallform-5912"
              type="tel"
              value={formData.phone}
              onChange={(e) => handlePhoneChange(e.target.value)}
              placeholder="e.g. 9876543210"
              className="w-full px-3 py-2 border border-stroke rounded-lg text-sm bg-white focus:ring-2 focus:ring-brand/20 focus:border-brand text-charcoal transition-all"
              required
            />
            {customerFound && (
              <p className="text-emerald-600 text-xs font-medium mt-1 flex items-center gap-1">
                ✓ Customer found! Fields auto-filled (editable).
              </p>
            )}
          </div>
<div>
            <label htmlFor="field-addcallform-6758" className="block text-xs font-medium text-charcoal mb-1">
              Customer Name <span className="text-brand">*</span>
            </label>
            <input  id="field-addcallform-6758"
              type="text"
              value={formData.customerName}
              onChange={(e) => setFormData(prev => ({ ...prev, customerName: e.target.value }))}
              placeholder="Full name or company name"
              className="w-full px-3 py-2 border border-stroke rounded-lg text-sm bg-white focus:ring-2 focus:ring-brand/20 focus:border-brand text-charcoal transition-all"
              required
            />
          </div>
<div>
            <label htmlFor="field-addcallform-7383" className="block text-xs font-medium text-charcoal mb-1">
              Email Address
            </label>
            <input  id="field-addcallform-7383"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
              placeholder="customer@domain.com"
              className="w-full px-3 py-2 border border-stroke rounded-lg text-sm bg-white focus:ring-2 focus:ring-brand/20 focus:border-brand text-charcoal transition-all"
            />
          </div></div></fieldset>
<fieldset className="crm-form-section"><legend><span>02</span>Service request</legend><div className="crm-form-grid"><div>
            <label htmlFor="field-addcallform-7997" className="block text-xs font-medium text-charcoal mb-1">
              Address <span className="text-brand">*</span>
            </label>
            <textarea  id="field-addcallform-7997"
              value={formData.address}
              onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
              placeholder="Full customer address..."
              className="w-full px-3 py-2 border border-stroke rounded-lg text-sm bg-white focus:ring-2 focus:ring-brand/20 focus:border-brand text-charcoal transition-all"
              rows="2"
              required
            />
          </div>
<div>
            <label htmlFor="field-addcallform-8652" className="block text-xs font-medium text-charcoal mb-1">
              Problem Category <span className="text-brand">*</span>
            </label>
            <select  id="field-addcallform-8652"
              value={formData.category}
              onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
              className="w-full px-3 py-2 border border-stroke rounded-lg text-sm bg-white focus:ring-2 focus:ring-brand/20 focus:border-brand text-charcoal transition-all"
              required
            >
              <option value="">Select Category</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.name}>{cat.name}</option>
              ))}
            </select>
          </div>
<div>
            <label htmlFor="field-addcallform-9445" className="block text-xs font-medium text-charcoal mb-1">
              Problem Description <span className="text-brand">*</span>
            </label>
            <textarea  id="field-addcallform-9445"
              value={formData.problem}
              onChange={(e) => setFormData(prev => ({ ...prev, problem: e.target.value }))}
              placeholder="Describe issue, device model, or symptoms..."
              className="w-full px-3 py-2 border border-stroke rounded-lg text-sm bg-white focus:ring-2 focus:ring-brand/20 focus:border-brand text-charcoal transition-all"
              rows="3"
              required
            />
          </div></div></fieldset>
{(canAssign || formData.assignedTo) && <fieldset className="crm-form-section"><legend><span>03</span>Assignment</legend><div className="crm-form-grid">{canAssign && (
            <div>
              <label htmlFor="field-addcallform-10123" className="block text-xs font-medium text-charcoal mb-1">
                Assign To (Optional)
              </label>
              <select  id="field-addcallform-10123"
                value={formData.assignedTo}
                onChange={(e) => setFormData(prev => ({ ...prev, assignedTo: e.target.value }))}
                className="w-full px-3 py-2 border border-stroke rounded-lg text-sm bg-white focus:ring-2 focus:ring-brand/20 focus:border-brand text-charcoal transition-all"
              >
                <option value="">Select Engineer</option>
                {users.filter(u => u.role === 'ENGINEER' || u.role === 'ADMIN').map(u => (
                  <option key={u.id} value={u.username}>{u.username} ({u.role})</option>
                ))}
              </select>
            </div>
          )}
{formData.assignedTo && (
            <div>
              <label htmlFor="field-addcallform-11004" className="block text-xs font-medium text-charcoal mb-1">
                Engineer Instructions
              </label>
              <textarea  id="field-addcallform-11004"
                value={formData.engineerRemark}
                onChange={(e) => setFormData(prev => ({ ...prev, engineerRemark: e.target.value }))}
                className="w-full px-3 py-2 border border-stroke rounded-lg text-sm bg-white focus:ring-2 focus:ring-brand/20 focus:border-brand text-charcoal transition-all"
                rows="2"
                placeholder="Optional instructions for the assigned engineer..."
                readOnly={!canAssign}
              />
            </div>
          )}</div></fieldset>}</div><div className="crm-dialog-form-footer"><div className="flex gap-2.5 pt-3 border-t border-stroke">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 py-2 bg-canvas-alt hover:bg-stroke text-charcoal rounded-lg font-semibold text-xs transition-colors"
            >
              Cancel
            </button>
            <ActionButton
              type="submit"
              disabled={isSubmitting}
              className="flex-1 bg-brand hover:bg-brand-dark text-white py-2 rounded-lg font-semibold text-xs shadow-xs disabled:opacity-50 transition-colors"
            >
              {isSubmitting ? 'Registering Call...' : 'Create Call Ticket'}
            </ActionButton>
          </div></div></ActionForm>
        
        {/* Duplicate Detection Modal */}
        {showDuplicateModal && duplicateCall && (
          <Dialog onClose={() => {
                    setShowDuplicateModal(false);
                    setIsSubmitting(false);
                  }} className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-60 p-4">
            <div ref={duplicateModalRef} className="crm-panel bg-white rounded-lg p-5 w-full max-w-lg border border-stroke shadow-xl animate-in fade-in duration-150">
              <div className="inline-flex items-center text-[11px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md mb-2">
                Duplicate Detected
              </div>
              <h3 className="text-base font-bold text-charcoal mb-3">Similar Call Found</h3>
              
              <div className="mb-4 p-3.5 bg-canvas border border-stroke rounded-lg text-xs space-y-1 text-charcoal">
                <p><strong>Call ID:</strong> #{duplicateCall.id}</p>
                <p><strong>Customer:</strong> {duplicateCall.customerName}</p>
                <p><strong>Phone:</strong> {duplicateCall.phone}</p>
                <p><strong>Category:</strong> {duplicateCall.category}</p>
                <p><strong>Problem:</strong> {duplicateCall.problem}</p>
                <p><strong>Status:</strong> {duplicateCall.status}</p>
                <p><strong>Created:</strong> {new Date(duplicateCall.createdAt).toLocaleString()}</p>
                {duplicateCall.assignedTo && <p><strong>Assigned To:</strong> {duplicateCall.assignedTo}</p>}
                {duplicateCall.callCount > 1 && (
                  <p className="text-brand font-bold">Called {duplicateCall.callCount}x</p>
                )}
              </div>
              
              <p className="text-xs text-charcoal-muted mb-4">
                A similar call exists for this customer in the same category. What would you like to do?
              </p>
              
              <div className="flex gap-2">
                <ActionButton
                  onClick={handleUpdateExisting}
                  className="flex-1 bg-charcoal hover:bg-charcoal-dark text-white py-2 px-3 rounded-lg font-semibold text-xs transition-colors"
                >
                  Update Existing
                </ActionButton>
                <ActionButton
                  onClick={handleAddNew}
                  className="flex-1 bg-brand hover:bg-brand-dark text-white py-2 px-3 rounded-lg font-semibold text-xs shadow-xs transition-colors"
                >
                  Add New Ticket
                </ActionButton>
                <button
                  onClick={() => {
                    setShowDuplicateModal(false);
                    setIsSubmitting(false);
                  }}
                  className="px-3 py-2 bg-canvas-alt hover:bg-stroke text-charcoal rounded-lg font-semibold text-xs transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </Dialog>
        )}
      </div>
    </Dialog>
  );
};

export default AddCallForm;