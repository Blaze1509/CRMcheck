import { useEffect, useState } from 'react';
import apiClient from '../api/apiClient';

export default function useCustomRoles(adminToken) {
  const [roles, setRoles] = useState([]);
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const { data } = await apiClient.get('/roles', adminToken ? { headers: { Authorization: `Bearer ${adminToken}` } } : {});
        if (active) setRoles(data);
      } catch { /* Existing built-in roles remain available on request failure. */ }
    };
    refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener('callflow:workspace-configuration-changed', refresh);
    window.addEventListener('callflow:reconnected', refresh);
    // Signed-in pages hear role changes through the socket (workspace_configuration_changed, reconnect); the special
    // admin screen (adminToken) has no socket, so only it polls.
    const timer = adminToken ? window.setInterval(refresh, 15000) : null;
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('callflow:workspace-configuration-changed', refresh);
      window.removeEventListener('callflow:reconnected', refresh);
    };
  }, [adminToken]);
  return roles;
}
