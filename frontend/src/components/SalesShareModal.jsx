import { ActionButton } from './AsyncAction';
import Dialog, { DialogHeader } from './Dialog';
import React from 'react';
import useShareLink from '../hooks/useShareLink';
import ShareChannels from './ShareChannels';

const SalesShareModal = ({ isOpen, onClose }) => {
  const { shareUrl, isGenerating, generate: generateShareLink, copy: copyToClipboard, reset } = useShareLink('/share/create-sales-link');

  if (!isOpen) return null;

  return (
    <Dialog onClose={onClose} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-150">
      <div className="crm-dialog-surface crm-panel bg-white rounded-lg shadow-xl border border-stroke w-full max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-brand"></span>
              <h2 className="text-base font-bold text-charcoal">Share Sales Form</h2>
            </div>
            <button
              type="button"
              aria-label="Close dialog"
              onClick={onClose}
              className="w-7 h-7 rounded-lg bg-canvas-alt hover:bg-brand-light hover:text-brand text-charcoal-muted flex items-center justify-center transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
        </DialogHeader>
        <div className="py-6">
          {!shareUrl ? (
            <div className="text-center">
              <div className="mb-5">
                <div className="w-11 h-11 bg-brand-light text-brand rounded-lg flex items-center justify-center mx-auto mb-2.5">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                  </svg>
                </div>
                <h3 className="text-sm font-bold text-charcoal mb-1">Generate Public Link</h3>
                <p className="text-xs text-charcoal-muted leading-relaxed">
                  Create a secure one-time link that allows partners and dealers to submit entries directly to your CallFlow database.
                </p>
              </div>

              <div className="bg-canvas border border-stroke rounded-lg p-3.5 mb-5 text-left">
                <h4 className="font-bold text-charcoal mb-1 text-xs uppercase tracking-wider">Security Notice:</h4>
                <ul className="text-xs text-charcoal-muted space-y-1">
                  <li>• Valid for 24 hours from generation</li>
                  <li>• Single-use only (invalidated on submit)</li>
                  <li>• No login credentials needed by client</li>
                </ul>
              </div>

              <ActionButton showIndicator={false}
                key="generate"
                autoFocus
                onClick={generateShareLink}
                disabled={isGenerating}
                className="w-full py-2.5 px-4 bg-brand text-white rounded-lg hover:bg-brand-dark disabled:opacity-50 text-xs font-semibold transition-colors shadow-xs"
              >
                {isGenerating ? (
                  <span className="flex items-center justify-center gap-2">
                    <div className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-white border-t-transparent"></div>
                    Generating Link...
                  </span>
                ) : (
                  'Generate Share Link'
                )}
              </ActionButton>
            </div>
          ) : (
            <div>
              <div className="text-center mb-5">
                <div className="w-11 h-11 bg-emerald-50 text-emerald-600 rounded-lg flex items-center justify-center mx-auto mb-2.5 border border-emerald-200">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h3 className="text-sm font-bold text-charcoal mb-1">Link Generated</h3>
                <p className="text-xs text-charcoal-muted">
                  Share this secure single-use link with your client.
                </p>
              </div>

              <div className="mb-4">
                <label className="block text-xs font-medium text-charcoal mb-1.5">Share Link:</label>
                <div className="flex gap-2">
                  <input aria-label="Share Link:"
                    type="text"
                    value={shareUrl}
                    readOnly
                    onFocus={(e) => e.target.select()}
                    className="flex-1 px-3 py-2 bg-canvas border border-stroke rounded-lg text-xs font-mono text-charcoal select-all"
                  />
                  <ActionButton
                    onClick={copyToClipboard}
                    className="px-3.5 py-2 bg-charcoal text-white rounded-lg hover:bg-charcoal-dark transition-colors text-xs font-semibold whitespace-nowrap shadow-xs"
                  >
                    Copy
                  </ActionButton>
                </div>
              </div>

              <ShareChannels url={shareUrl} onCopy={copyToClipboard} formName="Sales Entry Form" />

              <div className="flex gap-2.5">
                <button
                  onClick={reset}
                  className="flex-1 py-2 px-3 bg-canvas-alt text-charcoal rounded-lg hover:bg-stroke text-xs font-semibold transition-colors"
                >
                  Generate New
                </button>
                <button
                  key="close"
                  autoFocus
                  onClick={onClose}
                  className="flex-1 py-2 px-3 bg-charcoal text-white rounded-lg hover:bg-charcoal-dark text-xs font-semibold transition-colors shadow-xs"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
};

export default SalesShareModal;
