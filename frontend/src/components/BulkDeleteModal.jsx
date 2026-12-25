import { ActionButton } from './AsyncAction';
import Dialog from './Dialog';
import React, { useState, useEffect } from 'react';
import useClickOutside from '../hooks/useClickOutside';
import { animateModalSpring } from '../utils/animations';

const BulkDeleteModal = ({ isOpen, onClose, onConfirm, selectedCount, itemName = 'completed call' }) => {
  const [step, setStep] = useState(1);
  const [secretPassword, setSecretPassword] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  
  const modalRef = useClickOutside(() => {
    if (!isDeleting) {
      handleClose();
    }
  });

  useEffect(() => {
    if (isOpen && modalRef.current) {
      animateModalSpring(modalRef.current);
    }
  }, [isOpen, step]);

  const handleClose = () => {
    setStep(1);
    setSecretPassword('');
    setIsDeleting(false);
    onClose();
  };

  const handleFirstConfirm = () => {
    setStep(2);
  };

  const handleFinalConfirm = async () => {
    if (!secretPassword.trim()) return;
    setIsDeleting(true);
    try {
      await onConfirm(secretPassword);
      handleClose();
    } catch {
      setIsDeleting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <Dialog onClose={() => { if (!isDeleting) handleClose(); }} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-150">
      <div ref={modalRef} className="crm-panel bg-white rounded-lg p-5 sm:p-6 w-full max-w-md shadow-xl border border-stroke">
        {step === 1 ? (
          <>
            <div className="text-center mb-5">
              <div className="w-12 h-12 bg-brand-light text-brand rounded-lg flex items-center justify-center mx-auto mb-3 border border-brand/20">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <h2 className="text-base font-bold text-charcoal mb-1">Confirm Bulk Deletion</h2>
              <p className="text-xs text-charcoal-muted">
                You are about to permanently delete <span className="font-bold text-brand">{selectedCount}</span> {itemName}{selectedCount > 1 ? 's' : ''}.
              </p>
              <p className="text-[11px] text-brand mt-1 font-bold uppercase tracking-wider">
                This action is irreversible
              </p>
            </div>

            <div className="bg-canvas border border-stroke rounded-lg p-3 mb-5">
              <p className="text-xs text-charcoal-muted leading-relaxed text-center">
                An Excel archive backup will be automatically downloaded before deletion starts.
              </p>
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleClose}
                className="flex-1 bg-canvas-alt text-charcoal py-2 px-3 rounded-lg hover:bg-stroke text-xs font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleFirstConfirm}
                className="flex-1 bg-brand text-white py-2 px-3 rounded-lg hover:bg-brand-dark text-xs font-semibold transition-colors shadow-xs"
              >
                Continue
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="text-center mb-5">
              <div className="w-12 h-12 bg-canvas-alt text-charcoal rounded-lg flex items-center justify-center mx-auto mb-3 border border-stroke">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <h2 className="text-base font-bold text-charcoal mb-1">Authorization Password</h2>
              <p className="text-xs text-charcoal-muted">
                Enter your secret password to authorize permanent deletion
              </p>
            </div>

            <div className="mb-5">
              <input aria-label="Secret Password"
                type="password"
                value={secretPassword}
                onChange={(e) => setSecretPassword(e.target.value)}
                placeholder="Secret Password"
                className="w-full px-3 py-2 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all placeholder:text-gray-400"
                disabled={isDeleting}
                onKeyPress={(e) => e.key === 'Enter' && handleFinalConfirm()}
                autoFocus
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleClose}
                disabled={isDeleting}
                className="flex-1 bg-canvas-alt text-charcoal py-2 px-3 rounded-lg hover:bg-stroke text-xs font-semibold transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <ActionButton
                onClick={handleFinalConfirm}
                disabled={!secretPassword.trim() || isDeleting}
                className="flex-1 bg-red-600 text-white py-2 px-3 rounded-lg hover:bg-red-700 disabled:opacity-50 text-xs font-semibold transition-colors shadow-xs"
              >
                {isDeleting ? 'Deleting...' : 'Delete Permanently'}
              </ActionButton>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
};

export default BulkDeleteModal;
