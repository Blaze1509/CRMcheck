import { ActionButton } from './AsyncAction';
import React from 'react';
import toast from 'react-hot-toast';
import useBrandingStore from '../store/brandingStore';

/**
 * "Instant Channels" row shared by every share-link dialog: WhatsApp, Messenger and the device share sheet ("More").
 * Messages name the organisation from the branding settings: "<organisation> - <formName>".
 */
export default function ShareChannels({ url, formName, onCopy }) {
  const organisation = useBrandingStore(state => state.name);
  const title = `${organisation} - ${formName}`;
  const text = `Please fill out our ${formName.toLowerCase()}`;
  const message = `${title}\n\n${text}:`;
  const shareViaWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(`${message}\n${url}\n\nSecure link - expires in 24 hours.`)}`, '_blank', 'noopener');
    toast.success('WhatsApp opened!');
  };

  const openMessenger = () => {
    window.open(`https://www.messenger.com/new?text=${encodeURIComponent(url)}`, '_blank', 'noopener');
    toast.success('Messenger opened!');
  };

  const shareViaMessenger = () => {
    if (!navigator.share) return openMessenger();
    navigator.share({ title, text, url })
      .then(() => toast.success('Shared successfully!'))
      .catch(openMessenger);
  };

  const shareViaNativeAPI = async () => {
    if (!navigator.share) return onCopy();
    try {
      await navigator.share({ title, text: `${text} using this secure link`, url });
      toast.success('Shared successfully!');
    } catch (error) {
      if (error.name !== 'AbortError') toast.error('Share failed');
    }
  };

  return (
    <div className="mb-5">
      <span className="block text-xs font-medium text-charcoal mb-2">Instant Channels:</span>
      <div className="grid grid-cols-3 gap-2">
        <button type="button" onClick={shareViaWhatsApp}
          className="flex flex-col items-center justify-center p-2.5 border border-emerald-200 rounded-lg hover:bg-emerald-50 transition-colors">
          <img src="/whatsapp.png" alt="" className="w-5 h-5 mb-1" />
          <span className="text-[11px] font-semibold text-charcoal">WhatsApp</span>
        </button>

        <button type="button" onClick={shareViaMessenger}
          className="flex flex-col items-center justify-center p-2.5 border border-sky-200 rounded-lg hover:bg-sky-50 transition-colors">
          <div className="w-5 h-5 bg-sky-500 rounded-full flex items-center justify-center mb-1 text-white">
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 0C5.373 0 0 4.975 0 11.111c0 3.497 1.745 6.616 4.472 8.652V24l4.086-2.242c1.09.301 2.246.464 3.442.464 6.627 0 12-4.974 12-11.111C24 4.975 18.627 0 12 0zm1.193 14.963l-3.056-3.259-5.963 3.259L10.732 8.1l3.13 3.259L19.752 8.1l-6.559 6.863z"/>
            </svg>
          </div>
          <span className="text-[11px] font-semibold text-charcoal">Messenger</span>
        </button>

        <ActionButton type="button" onClick={shareViaNativeAPI}
          className="flex flex-col items-center justify-center p-2.5 border border-stroke rounded-lg hover:bg-canvas-alt transition-colors">
          <svg className="w-5 h-5 text-charcoal mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.367 2.684 3 3 0 00-5.367-2.684z" />
          </svg>
          <span className="text-[11px] font-semibold text-charcoal">More</span>
        </ActionButton>
      </div>
    </div>
  );
}
