import { createContext, useContext, useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

const DialogDepth = createContext(0);

export function DialogHeader({ children, className = '', ...props }) {
  return <header {...props} className={`crm-dialog-heading ${className}`}>{children}</header>;
}

/** Shared presentation for existing dialogs. Submission and dismissal stay with callers. */
export default function Dialog({ children, onClose, className = '', ...props }) {
  const rootRef = useRef(null);
  const headingId = useId();
  const depth = useContext(DialogDepth);

  useEffect(() => {
    const root = rootRef.current;
    const previousFocus = document.activeElement;
    const heading = root.querySelector('h1, h2, h3');
    if (heading) {
      if (!heading.id) heading.id = headingId;
      root.setAttribute('aria-labelledby', heading.id);
    }
    const focusable = () => [...root.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]')].filter(el => el.getClientRects().length);
    const frame = requestAnimationFrame(() => {
      if (!root.contains(document.activeElement)) (focusable()[0] || root).focus();
    });
    const onKey = (event) => {
      // Only the front dialog owns keyboard events when a flow nests confirmations.
      const dialogs = [...document.querySelectorAll('.crm-dialog-overlay')];
      const top = dialogs.reduce((front, dialog) => !front || Number(dialog.dataset.dialogDepth) >= Number(front.dataset.dialogDepth) ? dialog : front, null);
      if (top !== root) return;
      if (event.key === 'Escape' && closeRef.current) { event.preventDefault(); event.stopPropagation(); closeRef.current(); }
      // A held Enter must not run through the next step's button as well.
      if (event.key === 'Enter' && event.repeat && event.target.closest?.('button')) event.preventDefault();
      if (event.key === 'Tab') {
        const elements = focusable(), first = elements[0], last = elements.at(-1);
        if (!first) { event.preventDefault(); root.focus(); }
        else if (event.shiftKey && (document.activeElement === first || !root.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && (document.activeElement === last || !root.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKey);
      if (previousFocus?.isConnected && !root.contains(previousFocus)) previousFocus.focus();
    };
  }, [headingId]);

  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);

  return createPortal(
    <div className="crm-main" style={{ display: 'contents' }}>
      <DialogDepth.Provider value={depth + 1}>
        <div {...props} ref={rootRef} role="dialog" aria-modal="true" aria-label="Dialog" tabIndex={-1} data-dialog-depth={depth} style={{ ...props.style, zIndex: 100 + depth }} className={`crm-dialog-overlay ${className}`}>{children}</div>
      </DialogDepth.Provider>
    </div>,
    document.body,
  );
}
