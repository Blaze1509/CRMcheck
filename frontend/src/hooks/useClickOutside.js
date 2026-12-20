import { useRef, useEffect } from 'react';

const useClickOutside = (callback) => {
  const ref = useRef();
  const latestCallback = useRef(callback);
  useEffect(() => { latestCallback.current = callback; }, [callback]);
  useEffect(() => {
    const handleClick = (event) => {
      if (!ref.current || ref.current.contains(event.target)) return;
      const owner = ref.current.closest('.crm-dialog-overlay');
      if (owner) {
        const dialogs = [...document.querySelectorAll('.crm-dialog-overlay')];
        const top = dialogs.reduce((front, dialog) => !front || Number(dialog.dataset.dialogDepth) >= Number(front.dataset.dialogDepth) ? dialog : front, null);
        if (top !== owner) return;
      }
      latestCallback.current();
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);
  return ref;
};

export default useClickOutside;
