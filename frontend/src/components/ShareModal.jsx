import { ActionButton } from './AsyncAction';
import Dialog, { DialogHeader } from './Dialog';
import React from 'react';
import useShareLink from '../hooks/useShareLink';
import ShareChannels from './ShareChannels';

const ShareModal = ({ isOpen, onClose }) => {
  const { shareUrl, isGenerating, generate: generateShareLink, copy: copyToClipboard, reset } = useShareLink('/share/create-link');

  // Enter moves the dialog forward even when focus is not on a button.
  const handleKeyDown = (e) => {
    if (e.key !== 'Enter' || e.repeat || e.target.closest('button')) return;
    e.preventDefault();
    if (shareUrl) onClose();
    else generateShareLink();
  };

  if (!isOpen) return null;

  return (
    <Dialog onClose={onClose} onKeyDown={handleKeyDown} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-3 sm:p-4 animate-in fade-in duration-150">
      <div className="crm-dialog-surface crm-panel bg-white rounded-lg shadow-xl w-full max-w-md max-h-[95vh] overflow-y-auto border border-stroke">
        <DialogHeader>
          <h2>Share Call Form</h2>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-canvas-alt hover:bg-brand-light hover:text-brand flex items-center justify-center transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </DialogHeader>

        {!shareUrl ? (
          <div className="py-6">
            <div className="text-center mb-5">
              <div className="w-12 h-12 bg-brand-light text-brand rounded-full flex items-center justify-center mx-auto mb-3">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15V4m0 0L8 8m4-4l4 4M5 13v5a2 2 0 002 2h10a2 2 0 002-2v-5" />
                </svg>
              </div>
              <h3 className="text-base font-bold text-charcoal mb-1">Generate Share Link</h3>
              <p className="text-sm text-charcoal-muted">
                Create a one-time use link that allows anyone to submit a call directly to your system.
              </p>
            </div>

            <div className="flex gap-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg p-4 mb-5 text-sm">
              <svg className="w-5 h-5 mt-0.5 flex-shrink-0 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v4m0 3h.01M10.3 4.3L2.8 17.5A2 2 0 004.5 20.5h15a2 2 0 001.7-3L13.7 4.3a2 2 0 00-3.4 0z" />
              </svg>
              <div>
                <p className="font-semibold mb-1">Important Notes:</p>
                <ul className="list-disc pl-4 space-y-1">
                  <li>Link expires after 24 hours</li>
                  <li>Can only be used once</li>
                  <li>Automatically deleted after use</li>
                  <li>No authentication required</li>
                </ul>
              </div>
            </div>

            <div>
              <ActionButton
                key="generate"
                type="button"
                autoFocus
                onClick={generateShareLink}
                aria-busy={isGenerating}
                className={`w-full py-3 px-4 rounded-lg font-semibold text-sm text-white bg-brand hover:bg-brand-hover transition-colors ${isGenerating ? 'cursor-wait' : ''}`}
              >
                {isGenerating ? 'Generating...' : 'Generate Share Link'}
              </ActionButton>
            </div>
          </div>
        ) : (
          <div className="py-6">
            <div className="text-center mb-5">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-3 border border-emerald-200">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h3 className="text-base font-bold text-charcoal mb-1">Link Generated Successfully!</h3>
              <p className="text-sm text-charcoal-muted">
                Share this link with anyone who needs to submit a call. It will expire in 24 hours.
              </p>
            </div>

            <div className="mb-5">
              <label htmlFor="share-call-link" className="block text-sm font-medium text-charcoal mb-1.5">Share Link:</label>
              <div className="flex gap-2">
                <input
                  id="share-call-link"
                  type="text"
                  value={shareUrl}
                  readOnly
                  onFocus={(e) => e.target.select()}
                  className="flex-1 min-w-0 px-3 py-2 border border-stroke rounded-lg bg-canvas text-sm text-charcoal focus:outline-none"
                />
                <ActionButton
                  type="button"
                  onClick={copyToClipboard}
                  className="px-4 py-2 bg-charcoal hover:bg-charcoal-dark text-white rounded-lg text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  Copy Link
                </ActionButton>
              </div>
            </div>

            <ShareChannels url={shareUrl} onCopy={copyToClipboard} formName="Service Call Form" />

            <div className="flex gap-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg p-4 mb-5 text-sm">
              <svg className="w-5 h-5 mt-0.5 flex-shrink-0 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 16v-4m0-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <p className="font-semibold mb-1">How it works:</p>
                <ul className="list-disc pl-4 space-y-1">
                  <li>Anyone can open this link</li>
                  <li>They'll see a simple call form</li>
                  <li>After submission, the link becomes invalid</li>
                  <li>The call appears in your dashboard</li>
                </ul>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={reset}
                className="flex-1 py-2.5 px-3 border border-stroke bg-white text-charcoal rounded-lg hover:bg-canvas font-semibold text-sm transition-colors"
              >
                Generate New
              </button>
              <button
                key="close"
                type="button"
                autoFocus
                onClick={onClose}
                className="flex-1 py-2.5 px-3 bg-brand text-white rounded-lg hover:bg-brand-hover font-semibold text-sm transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
};

export default ShareModal;
