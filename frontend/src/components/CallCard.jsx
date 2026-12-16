import Dialog, { DialogHeader } from './Dialog';
import React, { useState, useEffect } from 'react';
import useCallStore from '../store/callStore';
import useAuthStore from '../store/authStore';
import useCategoryStore from '../store/categoryStore';

const CallCard = ({ call, selectedCalls = [], onSelectCall, showCheckboxes = false }) => {
  const [showAssign, setShowAssign] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showComplete, setShowComplete] = useState(false);
  const [showDCSelection, setShowDCSelection] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [isActionModalOpen, setIsActionModalOpen] = useState(false);
  const [completeAction, setCompleteAction] = useState('complete');
  const [selectedWorker, setSelectedWorker] = useState('');
  const [remark, setRemark] = useState('');
  const [visitedRemark, setVisitedRemark] = useState('');
  const [engineerRemark, setEngineerRemark] = useState('');
  const [dcRequired, setDcRequired] = useState(true);
  const [dcRemark, setDcRemark] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [isAssigning, setIsAssigning] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [formData, setFormData] = useState({
    customerName: '',
    phone: '',
    email: '',
    address: '',
    problem: '',
    category: ''
  });
  
  const { updateCall, assignCall, completeCall, visitCall } = useCallStore();
  const { user, users } = useAuthStore();
  const { categories, fetchCategories } = useCategoryStore();

  const handleModalBackdropClick = (e, modalType) => {
    if (e.target === e.currentTarget) {
      if (modalType === 'assign' && !isAssigning) {
        setShowAssign(false);
        setSelectedWorker('');
        setEngineerRemark('');
      } else if (modalType === 'edit' && !isUpdating) {
        setShowEdit(false);
      } else if (modalType === 'complete' && !isCompleting) {
        setShowComplete(false);
        setRemark('');
      }
    }
  };
  
  const canAssign = ['HOST', 'ADMIN'].includes(user?.role) && call.status !== 'COMPLETED';
  const canEdit = ['HOST', 'ADMIN'].includes(user?.role) && call.status !== 'COMPLETED';
  const canComplete = call.assignedTo === user?.username || ['HOST', 'ADMIN'].includes(user?.role);

  useEffect(() => {
    if (categories.length === 0) {
      fetchCategories();
    }
  }, [categories.length, fetchCategories]);

  useEffect(() => {
    if (showEdit) {
      setFormData({
        customerName: call?.customerName || '',
        phone: call?.phone || '',
        email: call?.email || '',
        address: call?.address || '',
        problem: call?.problem || '',
        category: call?.category || ''
      });
    }
  }, [showEdit, call]);

  useEffect(() => {
    if (showAssign && call.engineerRemark) {
      setEngineerRemark(call.engineerRemark);
    }
  }, [showAssign, call.engineerRemark]);

  const handleAssign = async () => {
    if (selectedWorker && !isAssigning) {
      setIsAssigning(true);
      try {
        await assignCall(call.id, selectedWorker, engineerRemark);
        setShowAssign(false);
        setSelectedWorker('');
        setEngineerRemark('');
        setIsActionModalOpen(false);
      } catch (error) {
        // Handled in store
      } finally {
        setIsAssigning(false);
      }
    }
  };

  const handleComplete = async () => {
    if (isCompleting) return;
    setIsCompleting(true);
    
    try {
      if (completeAction === 'complete') {
        if (!showDCSelection) {
          setShowDCSelection(true);
          setIsCompleting(false);
          return;
        }
        await completeCall(call.id, remark, dcRequired, dcRemark);
      } else {
        await visitCall(call.id, visitedRemark);
      }
      setShowComplete(false);
      setShowDCSelection(false);
      setRemark('');
      setVisitedRemark('');
      setDcRequired(false);
      setDcRemark('');
      setCompleteAction('complete');
      setIsActionModalOpen(false);
    } catch (error) {
      // Handled in store
    } finally {
      setIsCompleting(false);
    }
  };

  const handleCompleteClick = () => {
    setShowComplete(true);
  };

  const handleCompleteConfirm = () => {
    handleComplete();
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    if (isUpdating) return;
    setIsUpdating(true);
    
    try {
      const allData = {
        customerName: formData.customerName,
        phone: formData.phone,
        email: formData.email || null,
        address: formData.address || null,
        problem: formData.problem,
        category: formData.category
      };
      
      await updateCall(call.id, allData);
      setShowEdit(false);
      setIsActionModalOpen(false);
    } catch (error) {
      // Handled in store
    } finally {
      setIsUpdating(false);
    }
  };

  const handleEditOpen = () => {
    setShowEdit(true);
  };

  const getStatusTags = (call) => {
    const tags = [];
    if (call.status === 'PENDING') {
      tags.push({ label: 'PENDING', className: 'bg-brand-light text-brand border border-brand/30' });
    } else if (call.status === 'ASSIGNED') {
      tags.push({ label: 'PENDING', className: 'bg-brand-light text-brand border border-brand/30' });
      tags.push({ label: 'ASSIGNED', className: 'bg-canvas-alt text-charcoal border border-stroke' });
    } else if (call.status === 'VISITED') {
      tags.push({ label: 'PENDING', className: 'bg-brand-light text-brand border border-brand/30' });
      tags.push({ label: 'VISITED', className: 'bg-brand-light text-brand' });
    } else if (call.status === 'COMPLETED') {
      tags.push({ label: 'COMPLETED', className: 'bg-emerald-50 text-emerald-700 border border-emerald-200' });
      if (call.dcRequired) {
        if (call.dcStatus === 'COMPLETED') {
          tags.push({ label: 'DC✓', className: 'bg-emerald-50 text-emerald-700 border border-emerald-200' });
        } else {
          tags.push({ label: 'DC⏳', className: 'bg-brand-light text-brand border border-brand/30' });
        }
      }
    }
    return tags;
  };

  return (
    <div 
      className="crm-panel bg-white rounded-lg shadow-[0_2px_8px_rgba(0,0,0,0.06)] p-5 border border-stroke hover:border-brand/40 transition-all cursor-pointer relative"
      onClick={() => !isActionModalOpen && setShowDetails(true)}
    >
      {showCheckboxes && call.status === 'COMPLETED' && (
        <div className="flex justify-end mb-2" onClick={(e) => e.stopPropagation()}>
          <input aria-label="Select record"
            type="checkbox"
            checked={selectedCalls.includes(call.id)}
            onChange={(e) => {
              e.stopPropagation();
              onSelectCall(call.id);
            }}
            className="w-4 h-4 text-brand rounded focus:ring-brand cursor-pointer"
          />
        </div>
      )}
      <div className="flex flex-col sm:flex-row justify-between items-start mb-3 gap-2">
        <div className="flex-1 min-w-0">
          <h3 className="font-extrabold text-base sm:text-lg text-charcoal break-words"><button type="button" className="crm-record-title" onClick={(event) => { event.stopPropagation(); if (!isActionModalOpen) setShowDetails(true); }}>{call?.customerName}</button></h3>
          <p className="text-charcoal-muted text-xs sm:text-sm font-semibold mt-0.5">{call?.phone}</p>
          {call?.email && <p className="text-charcoal-muted text-xs break-all">{call?.email}</p>}
        </div>
        <div className="flex flex-wrap gap-1.5 items-center">
          {getStatusTags(call).map((tag, index) => (
            <span 
              key={index}
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${tag.className}`}
            >
              {tag.label}
            </span>
          ))}
          {call.callCount > 1 && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-brand-light text-brand">
              {call.callCount}x Calls
            </span>
          )}
        </div>
      </div>

      <div className="space-y-1 text-xs sm:text-sm text-charcoal-muted mb-3">
        <p><strong className="text-charcoal">Category:</strong> {call.category}</p>
        <p><strong className="text-charcoal">Problem:</strong> {call.problem}</p>
        {call?.address && <p><strong className="text-charcoal">Address:</strong> {call?.address}</p>}
      </div>

      <div className="text-[11px] text-charcoal-muted mb-4 space-y-0.5 pt-2 border-t border-stroke/50">
        <p>Created by: {call.createdBy} • {new Date(call.createdAt).toLocaleDateString()}</p>
        {call.assignedTo && (
          <p>Assigned: <strong className="text-charcoal">{call.assignedTo}</strong></p>
        )}
      </div>

      <div className="flex gap-2 flex-wrap">
        {canEdit && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsActionModalOpen(true);
              handleEditOpen();
            }}
            className="flex-1 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-charcoal border border-gray-200 text-xs font-semibold rounded-md transition-colors text-center"
          >
            Edit
          </button>
        )}
        
        {canAssign && call.status !== 'COMPLETED' && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsActionModalOpen(true);
              setShowAssign(true);
            }}
            className="flex-1 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-semibold rounded-md transition-colors text-center"
          >
            {call.assignedTo ? 'Reassign' : 'Assign'}
          </button>
        )}
        
        {canComplete && call.status !== 'COMPLETED' && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsActionModalOpen(true);
              handleCompleteClick();
            }}
            className="flex-1 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold rounded-md transition-colors text-center"
          >
            Complete
          </button>
        )}
      </div>

      {/* Assign Modal */}
      {showAssign && (
        <Dialog onClose={() => {
                  setShowAssign(false);
                  setSelectedWorker('');
                  setEngineerRemark('');
                  setIsActionModalOpen(false);
                }} className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-150" onClick={(e) => handleModalBackdropClick(e, 'assign')}>
          <div className="crm-dialog-surface crm-panel bg-white rounded-lg w-full max-w-md shadow-2xl border border-stroke">
            <DialogHeader className="flex justify-between items-center pb-4 mb-4 border-b border-stroke">
              <h2 className="text-xl font-bold text-charcoal">{call.assignedTo ? 'Reassign Call' : 'Assign Call'}</h2>
              <button aria-label="Close dialog"
                onClick={() => {
                  setShowAssign(false);
                  setSelectedWorker('');
                  setEngineerRemark('');
                  setIsActionModalOpen(false);
                }}
                className="text-charcoal-muted hover:text-charcoal text-xl font-bold leading-none p-1"
              >
                ✕
              </button>
            </DialogHeader>
            
            <div className="mb-4">
              <label htmlFor="field-callcard-11714" className="block text-xs font-medium text-charcoal mb-1.5">Select Engineer *</label>
              <select  id="field-callcard-11714"
                value={selectedWorker}
                onChange={(e) => setSelectedWorker(e.target.value)}
                className="w-full px-4 py-2.5 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
              >
                <option value="">— Choose staff member —</option>
                {users.filter(u => u.role === 'ENGINEER' || u.role === 'ADMIN').map(u => (
                  <option key={u.id} value={u.username}>{u.username} ({u.role})</option>
                ))}
              </select>
            </div>
            
            {['HOST', 'ADMIN'].includes(user?.role) && (
              <div className="mb-4">
                <label htmlFor="field-callcard-12610" className="block text-xs font-medium text-charcoal mb-1.5">Special Instructions (optional)</label>
                <textarea  id="field-callcard-12610"
                  value={engineerRemark}
                  onChange={(e) => setEngineerRemark(e.target.value)}
                  className="w-full px-4 py-2.5 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
                  rows="3"
                  placeholder="Notes for engineer..."
                />
              </div>
            )}
            
            <div className="flex gap-3 pt-2">
              <button
                onClick={() => {
                  setShowAssign(false);
                  setSelectedWorker('');
                  setEngineerRemark('');
                  setIsActionModalOpen(false);
                }}
                className="flex-1 py-2.5 border border-stroke rounded-full text-charcoal hover:bg-canvas-alt text-sm font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleAssign}
                disabled={isAssigning || !selectedWorker}
                className={`flex-1 py-2.5 rounded-full font-semibold text-sm shadow-[0_4px_14px_rgba(255,46,70,0.25)] transition-all ${
                  isAssigning || !selectedWorker
                    ? 'bg-brand-hover text-white cursor-not-allowed opacity-60'
                    : 'bg-brand text-white hover:bg-brand-dark'
                }`}
              >
                {isAssigning ? 'Saving...' : 'Assign'}
              </button>
            </div>
          </div>
        </Dialog>
      )}

      {/* Edit Modal */}
      {showEdit && (
        <Dialog onClose={(e) => {
                  e.stopPropagation();
                  setShowEdit(false);
                  setIsActionModalOpen(false);
                }} key={`edit-${call.id}`} className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-150" onClick={(e) => handleModalBackdropClick(e, 'edit')}>
          <div className="crm-dialog-surface crm-panel bg-white rounded-lg w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl border border-stroke">
            <DialogHeader className="flex justify-between items-center pb-4 mb-4 border-b border-stroke">
              <h2 className="text-xl font-bold text-charcoal">Edit Call Information</h2>
              <button aria-label="Close dialog"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowEdit(false);
                  setIsActionModalOpen(false);
                }}
                className="text-charcoal-muted hover:text-charcoal text-xl font-bold leading-none p-1"
              >
                ✕
              </button>
            </DialogHeader>
            
            <form onSubmit={handleEditSave} className="crm-dialog-form crm-structured-form space-y-4"><div className="crm-dialog-form-body">
              <div>
                <label htmlFor="field-callcard-15638" className="block text-xs font-medium text-charcoal mb-1.5">Customer Name *</label>
                <input id="field-callcard-15638"
                  type="text"
                  value={formData.customerName || ''}
                  onChange={(e) => setFormData({...formData, customerName: e.target.value})}
                  className="w-full px-4 py-2 bg-white border border-stroke rounded-lg text-sm"
                  required
                />
              </div>

              <div>
                <label htmlFor="field-callcard-16131" className="block text-xs font-medium text-charcoal mb-1.5">Phone *</label>
                <input id="field-callcard-16131"
                  type="tel"
                  value={formData.phone || ''}
                  onChange={(e) => setFormData({...formData, phone: e.target.value})}
                  className="w-full px-4 py-2 bg-white border border-stroke rounded-lg text-sm"
                  required
                />
              </div>

              <div>
                <label htmlFor="field-callcard-16612" className="block text-xs font-medium text-charcoal mb-1.5">Category *</label>
                <select id="field-callcard-16612"
                  value={formData.category || ''}
                  onChange={(e) => setFormData({...formData, category: e.target.value})}
                  className="w-full px-4 py-2 bg-white border border-stroke rounded-lg text-sm"
                  required
                >
                  {categories.map(cat => (
                    <option key={cat.id} value={cat.name}>{cat.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="field-callcard-17241" className="block text-xs font-medium text-charcoal mb-1.5">Problem *</label>
                <textarea id="field-callcard-17241"
                  value={formData.problem || ''}
                  onChange={(e) => setFormData({...formData, problem: e.target.value})}
                  className="w-full px-4 py-2 bg-white border border-stroke rounded-lg text-sm"
                  rows="3"
                  required
                />
              </div>

              </div><div className="crm-dialog-form-footer"><div className="flex gap-3 pt-4 border-t border-stroke">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowEdit(false);
                    setIsActionModalOpen(false);
                  }}
                  className="flex-1 py-2.5 border border-stroke rounded-full text-charcoal hover:bg-canvas-alt text-sm font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="flex-1 bg-brand hover:bg-brand-dark text-white py-2.5 rounded-full font-semibold text-sm shadow-[0_4px_14px_rgba(255,46,70,0.25)] transition-all"
                >
                  {isUpdating ? 'Saving...' : 'Save Changes'}
                </button>
              </div></div></form>
          </div>
        </Dialog>
      )}

      {/* Complete Modal */}
      {showComplete && !showDCSelection && (
        <Dialog onClose={() => {
                  setShowComplete(false);
                  setRemark('');
                  setVisitedRemark('');
                  setCompleteAction('complete');
                  setIsActionModalOpen(false);
                }} className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-150" onClick={(e) => handleModalBackdropClick(e, 'complete')}>
          <div className="crm-dialog-surface crm-panel bg-white rounded-lg w-full max-w-md shadow-2xl border border-stroke">
            <DialogHeader className="flex justify-between items-center pb-4 mb-4 border-b border-stroke">
              <h2 className="text-xl font-bold text-charcoal">Resolve Call</h2>
              <button aria-label="Close dialog"
                onClick={() => {
                  setShowComplete(false);
                  setRemark('');
                  setVisitedRemark('');
                  setCompleteAction('complete');
                  setIsActionModalOpen(false);
                }}
                className="text-charcoal-muted hover:text-charcoal text-xl font-bold leading-none p-1"
              >
                ✕
              </button>
            </DialogHeader>
            
            <div className="flex gap-4 mb-4 p-3 bg-canvas rounded-lg border border-stroke">
              <label className="flex items-center cursor-pointer text-xs font-medium text-charcoal">
                <input
                  type="radio"
                  name="completeAction"
                  value="complete"
                  checked={completeAction === 'complete'}
                  onChange={(e) => setCompleteAction(e.target.value)}
                  className="mr-2 text-brand focus:ring-brand"
                />
                Completed
              </label>
              <label className="flex items-center cursor-pointer text-xs font-medium text-charcoal">
                <input
                  type="radio"
                  name="completeAction"
                  value="visited"
                  checked={completeAction === 'visited'}
                  onChange={(e) => setCompleteAction(e.target.value)}
                  className="mr-2 text-brand focus:ring-brand"
                />
                Visited (In Progress)
              </label>
            </div>
            
            <div className="mb-4">
              <label htmlFor="field-callcard-21317" className="block text-xs font-medium text-charcoal mb-1.5">
                {completeAction === 'complete' ? 'Completion Remark' : 'Visit Notes'}
              </label>
              <textarea id="field-callcard-21317"
                value={completeAction === 'complete' ? remark : visitedRemark}
                onChange={(e) => completeAction === 'complete' ? setRemark(e.target.value) : setVisitedRemark(e.target.value)}
                className="w-full px-4 py-2.5 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
                rows="3"
                placeholder={completeAction === 'complete' ? 'Resolution summary...' : 'Notes about this visit...'}
                required={completeAction === 'visited'}
              />
            </div>
            
            <div className="flex gap-3 pt-2">
              <button
                onClick={() => {
                  setShowComplete(false);
                  setRemark('');
                  setVisitedRemark('');
                  setCompleteAction('complete');
                  setIsActionModalOpen(false);
                }}
                className="flex-1 py-2.5 border border-stroke rounded-full text-charcoal hover:bg-canvas-alt text-sm font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleCompleteConfirm}
                disabled={isCompleting || (completeAction === 'visited' && !visitedRemark.trim())}
                className="flex-1 bg-brand hover:bg-brand-dark text-white py-2.5 rounded-full font-semibold text-sm shadow-[0_4px_14px_rgba(255,46,70,0.25)] transition-all"
              >
                {isCompleting ? 'Processing...' : (completeAction === 'complete' ? 'Next →' : 'Save Visit')}
              </button>
            </div>
          </div>
        </Dialog>
      )}

      {/* DC Selection Modal */}
      {showComplete && showDCSelection && (
        <Dialog onClose={() => {
                  setShowDCSelection(false);
                  setDcRequired(true);
                  setDcRemark('');
                }} className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-150">
          <div className="crm-panel bg-white rounded-lg p-6 sm:p-8 w-full max-w-md shadow-2xl border border-stroke">
            <h2 className="text-xl font-bold text-charcoal mb-2">Delivery Challan Required?</h2>
            <p className="text-xs text-charcoal-muted mb-4">Select whether physical challan paperwork is needed for this resolution</p>
            
            <div className="flex gap-4 mb-4 p-3 bg-canvas rounded-lg border border-stroke">
              <label className="flex items-center cursor-pointer text-xs font-medium text-charcoal">
                <input
                  type="radio"
                  name="dcSelection"
                  value="dc"
                  checked={dcRequired === true || dcRequired === undefined}
                  onChange={() => setDcRequired(true)}
                  className="mr-2 text-brand focus:ring-brand"
                />
                DC Required
              </label>
              <label className="flex items-center cursor-pointer text-xs font-medium text-charcoal">
                <input
                  type="radio"
                  name="dcSelection"
                  value="nodc"
                  checked={dcRequired === false}
                  onChange={() => setDcRequired(false)}
                  className="mr-2 text-brand focus:ring-brand"
                />
                No DC
              </label>
            </div>
            
            {dcRequired && (
              <div className="mb-4">
                <label htmlFor="field-callcard-25149" className="block text-xs font-medium text-charcoal mb-1.5">DC Notes (optional)</label>
                <textarea  id="field-callcard-25149"
                  value={dcRemark}
                  onChange={(e) => setDcRemark(e.target.value)}
                  className="w-full px-4 py-2.5 bg-white border border-stroke rounded-lg text-sm"
                  rows="3"
                  placeholder="Parts or items involved..."
                />
              </div>
            )}
            
            <div className="flex gap-3 pt-2">
              <button
                onClick={() => {
                  setShowDCSelection(false);
                  setDcRequired(true);
                  setDcRemark('');
                }}
                className="flex-1 py-2.5 border border-stroke rounded-full text-charcoal hover:bg-canvas-alt text-sm font-semibold transition-colors"
              >
                Back
              </button>
              <button
                onClick={handleComplete}
                disabled={isCompleting}
                className="flex-1 bg-brand hover:bg-brand-dark text-white py-2.5 rounded-full font-semibold text-sm shadow-[0_4px_14px_rgba(255,46,70,0.25)] transition-all"
              >
                {isCompleting ? 'Saving...' : 'Finalize Complete'}
              </button>
            </div>
          </div>
        </Dialog>
      )}

      {/* Details Modal */}
      {showDetails && (
        <Dialog onClose={() => setShowDetails(false)} className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-150" onClick={(e) => e.target === e.currentTarget && setShowDetails(false)}>
          <div className="crm-dialog-surface crm-panel bg-white rounded-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl border border-stroke">
            <DialogHeader className="flex justify-between items-center pb-4 mb-6 border-b border-stroke">
              <h2 className="text-xl font-bold text-charcoal">Service Call Details</h2>
              <button aria-label="Close dialog"
                onClick={() => setShowDetails(false)} 
                className="text-charcoal-muted hover:text-charcoal text-xl font-bold leading-none p-1"
              >
                ✕
              </button>
            </DialogHeader>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="bg-canvas p-4 rounded-lg border border-stroke">
                <label className="block text-xs font-medium text-charcoal-muted mb-1">Customer</label>
                <div className="font-bold text-charcoal">{call.customerName}</div>
              </div>
              <div className="bg-canvas p-4 rounded-lg border border-stroke">
                <label className="block text-xs font-medium text-charcoal-muted mb-1">Phone</label>
                <div className="font-bold text-charcoal">{call.phone}</div>
              </div>
              <div className="bg-canvas p-4 rounded-lg border border-stroke">
                <label className="block text-xs font-medium text-charcoal-muted mb-1">Category</label>
                <div className="font-semibold text-charcoal">{call.category}</div>
              </div>
              <div className="bg-canvas p-4 rounded-lg border border-stroke">
                <label className="block text-xs font-medium text-charcoal-muted mb-1">Status</label>
                <div className="font-bold text-brand">{call.status}</div>
              </div>
              <div className="bg-canvas p-4 rounded-lg border border-stroke sm:col-span-2">
                <label className="block text-xs font-medium text-charcoal-muted mb-1">Problem</label>
                <div className="text-charcoal">{call.problem}</div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-stroke flex justify-end">
              <button
                onClick={() => setShowDetails(false)}
                className="bg-charcoal hover:bg-charcoal-dark text-white px-6 py-2.5 rounded-full text-xs font-semibold transition-all"
              >
                Close
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
};

export default CallCard;
