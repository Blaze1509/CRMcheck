import { ActionButton, ActionForm } from './AsyncAction';
import { useLocation } from 'react-router-dom';
import usePermissions, { pagesByPath, isCustomRole } from '../store/permissionsStore';
import useAuthStore from '../store/authStore';
import Dialog, { DialogHeader } from './Dialog';
import React, { useState, useEffect } from 'react';
import useClickOutside from '../hooks/useClickOutside';
import { animateModalSpring } from '../utils/animations';

const ExportModal = ({ isOpen, onClose, onExport, totalCount, filteredCount, title = "Export Data" }) => {
  const { pathname } = useLocation();
  const role = useAuthStore(state => state.user?.role);
  const canExport = usePermissions(state => state.permissions?.[pagesByPath[pathname]]?.includes('Export'));
  const [step, setStep] = useState(1);
  const [exportType, setExportType] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const modalRef = useClickOutside(() => onClose());

  useEffect(() => {
    if (isOpen && modalRef.current) {
      animateModalSpring(modalRef.current);
    }
  }, [isOpen, step]);

  if (!isOpen || (isCustomRole(role) && !canExport)) return null;

  const handleContinue = (e) => {
    e.preventDefault();
    if (!exportType) {
      setError('Please select an export option');
      return;
    }
    setError('');
    setStep(2);
  };

  const handleExport = (e) => {
    e.preventDefault();
    if (!password.trim()) {
      setError('Please enter your secret password');
      return;
    }
    return onExport(exportType, password);
  };

  return (
    <Dialog onClose={onClose} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-150">
      <ActionForm ref={modalRef} onSubmit={step === 1 ? handleContinue : handleExport} className="crm-dialog-surface crm-panel bg-white rounded-lg w-full max-w-md border border-stroke shadow-xl">
        {step === 1 ? (
          <>
            <DialogHeader className="flex justify-between items-center mb-4 pb-3 border-b border-stroke">
              <div>
                <span className="inline-flex items-center text-[11px] font-bold uppercase tracking-wider text-brand bg-brand-light px-2 py-0.5 rounded-md mb-1 border border-brand/20">
                  Excel Reporting
                </span>
                <h2 className="text-base font-bold text-charcoal">{title}</h2>
              </div>
              <button type="button" aria-label="Close dialog"
                onClick={onClose}
                className="w-7 h-7 rounded-lg bg-canvas-alt hover:bg-brand-light hover:text-brand text-charcoal-muted flex items-center justify-center transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </DialogHeader>
            
            <p className="text-xs text-charcoal-muted mb-3.5">Choose which dataset scope to generate into Excel:</p>
            
            <div className="space-y-2.5 mb-5">
              <label className={`flex items-start p-3.5 border rounded-lg cursor-pointer transition-all ${
                exportType === 'filtered' ? 'border-brand bg-brand-light/20 shadow-xs' : 'border-stroke hover:border-gray-300'
              }`}>
                <input
                  type="radio"
                  name="exportType"
                  value="filtered"
                  checked={exportType === 'filtered'}
                  onChange={(e) => {
                    setExportType(e.target.value);
                    setError('');
                  }}
                  className="mt-0.5 mr-3 text-brand focus:ring-brand accent-brand"
                />
                <div>
                  <div className="font-semibold text-xs text-charcoal">Export Filtered Data</div>
                  <div className="text-[11px] text-charcoal-muted mt-0.5">
                    Exports current view with applied filters ({filteredCount} items)
                  </div>
                </div>
              </label>

              <label className={`flex items-start p-3.5 border rounded-lg cursor-pointer transition-all ${
                exportType === 'all' ? 'border-brand bg-brand-light/20 shadow-xs' : 'border-stroke hover:border-gray-300'
              }`}>
                <input
                  type="radio"
                  name="exportType"
                  value="all"
                  checked={exportType === 'all'}
                  onChange={(e) => {
                    setExportType(e.target.value);
                    setError('');
                  }}
                  className="mt-0.5 mr-3 text-brand focus:ring-brand accent-brand"
                />
                <div>
                  <div className="font-semibold text-xs text-charcoal">Export All Data</div>
                  <div className="text-[11px] text-charcoal-muted mt-0.5">
                    Exports complete dataset ({totalCount} items)
                  </div>
                </div>
              </label>
            </div>

            {error && (
              <div className="mb-3.5 p-2.5 bg-brand-light border border-brand/30 rounded-lg text-brand text-xs font-medium">
                {error}
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2 px-3 bg-canvas-alt hover:bg-stroke text-charcoal rounded-lg font-semibold text-xs transition-colors"
              >
                Cancel
              </button>
              <ActionButton
                type="submit"
                className="flex-1 py-2 px-3 bg-brand hover:bg-brand-dark text-white rounded-lg font-semibold text-xs shadow-xs transition-colors"
              >
                Next Step →
              </ActionButton>
            </div>
          </>
        ) : (
          <>
            <DialogHeader className="flex justify-between items-center mb-4 pb-3 border-b border-stroke">
              <div>
                <span className="inline-flex items-center text-[11px] font-bold uppercase tracking-wider text-brand bg-brand-light px-2 py-0.5 rounded-md mb-1 border border-brand/20">
                  Authorization
                </span>
                <h2 className="text-base font-bold text-charcoal">Security Verification</h2>
              </div>
              <button type="button" aria-label="Close dialog"
                onClick={onClose}
                className="w-7 h-7 rounded-lg bg-canvas-alt hover:bg-brand-light hover:text-brand text-charcoal-muted flex items-center justify-center transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </DialogHeader>

            <p className="text-xs text-charcoal-muted mb-3.5">
              Enter your master security password to authorize downloading confidential data.
            </p>

            <div className="mb-4">
              <label htmlFor="field-exportmodal-6988" className="block text-xs font-medium text-charcoal mb-1.5">
                Secret Password
              </label>
              <input  id="field-exportmodal-6988"
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                placeholder="••••••••"
                className="w-full px-3 py-2 border border-stroke rounded-lg text-sm bg-white focus:ring-2 focus:ring-brand/20 focus:border-brand text-charcoal transition-all"
                autoFocus
              />
            </div>

            {error && (
              <div className="mb-3.5 p-2.5 bg-brand-light border border-brand/30 rounded-lg text-brand text-xs font-medium">
                {error}
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => { setError(''); setStep(1); }}
                className="flex-1 py-2 px-3 bg-canvas-alt hover:bg-brand-dark hover:text-white text-charcoal rounded-lg font-semibold text-xs transition-colors"
              >
                ← Back
              </button>
              <ActionButton
                type="submit"
                className="flex-1 py-2 px-3 bg-brand hover:bg-brand-dark text-white rounded-lg font-semibold text-xs shadow-xs transition-colors"
              >
                Download Excel
              </ActionButton>
            </div>
          </>
        )}
      </ActionForm>
    </Dialog>
  );
};

export default ExportModal;
