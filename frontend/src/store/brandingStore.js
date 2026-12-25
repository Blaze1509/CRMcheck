import { apiUrl } from '../utils/orgScope';
import { create } from 'zustand';
import axios from 'axios';

const useBrandingStore = create((set) => ({
  name: 'My Organisation',
  logo: '',
  applyBranding(settings) {
    set({ name: settings.name?.trim() || 'My Organisation', logo: settings.logo || '' });
  },
  async loadBranding(token, signal) {
    try {
      const { data } = await axios.get(`${apiUrl}/branding${token ? "/me" : ""}`, { timeout: 15000, signal, headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (signal?.aborted) return;
      set({ name: data.name || 'My Organisation', logo: data.logo || '' });
    } catch { /* Keep the default identity while the server is unavailable. */ }
  },
}));

export default useBrandingStore;
