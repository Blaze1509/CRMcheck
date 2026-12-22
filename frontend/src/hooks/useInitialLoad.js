import { useEffect, useState } from 'react';

// Key the result to the current loader so a new request never shows the old page's ready state.
export default function useInitialLoad(load, enabled = true) {
  const [finishedLoader, setFinishedLoader] = useState(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const finish = () => { if (active) setFinishedLoader(() => load); };
    load().then(finish, finish);
    return () => { active = false; };
  }, [load, enabled]);

  return enabled && finishedLoader !== load;
}
