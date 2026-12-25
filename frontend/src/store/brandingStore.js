import { apiUrl } from '../utils/orgScope';
import { create } from 'zustand';
import axios from 'axios';
import { logoShape } from '../utils/organisationImage.js';

const useBrandingStore = create((set) => ({
  name: 'My Organisation',
  logo: '',
  logoShape: '',
  applyBranding(settings) {
    set({ name: settings.name?.trim() || 'My Organisation', logo: settings.logo || '', logoShape: '' });
  },
  /** Resolves to false when the server gave no answer, so the caller can try again. */
  async loadBranding(token, signal) {
    try {
      const { data } = await axios.get(`${apiUrl}/branding${token ? "/me" : ""}`, { timeout: 15000, signal, headers: token ? { Authorization: `Bearer ${token}` } : {} });
      // The shape is known before the logo is shown, so the header does not change layout after painting.
      const shape = await logoShape(data.logo);
      if (signal?.aborted) return true;
      set({ name: data.name || 'My Organisation', logo: shape ? data.logo : '', logoShape: shape });
      return true;
    } catch { return false; /* Keep the default identity while the server is unavailable. */ }
  },
}));

export default useBrandingStore;
