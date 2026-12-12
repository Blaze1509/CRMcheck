import { useRef, useEffect } from 'react';

const useClickOutside = (callback) => {
  const ref = useRef();
  const latestCallback = useRef(callback);
  useEffect(() => { latestCallback.current = callback; }, [callback]);
  useEffect(() => {
    const handleClick = (event) => {
      if (ref.current && !ref.current.contains(event.target)) latestCallback.current();
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);
  return ref;
};

export default useClickOutside;
