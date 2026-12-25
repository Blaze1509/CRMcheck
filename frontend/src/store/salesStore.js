import { serverReason } from '../utils/serverReason';
import { registerSessionReset } from '../utils/sessionScope';
import { create } from 'zustand';
import apiClient from '../api/apiClient';
import toast from 'react-hot-toast';
import { createLatestRequest, isAbortError } from '../utils/latestRequest';
import { createLiveRefresh, createViewerGate } from '../utils/sharedRequests';

export const SALES_PAGE_SIZE = 50;
const entriesRequest = createLatestRequest();
let lastQuery = null;
const viewers = createViewerGate();
const scheduleRefresh = createLiveRefresh(() => (viewers.active ? useSalesStore.getState().refreshEntries() : undefined));

const useSalesStore = create((set, get) => ({
  entries: [],
   salesLogs: [],
  loaded: false,
  loading: false,
  loadingMore: false,
  failed: false,
  total: 0,
  scopeTotal: 0,
  stats: { totalEntries: 0, totalVisits: 0, totalCalls: 0, filteredVisits: 0, filteredCalls: 0 },
  cities: [],
  areas: [],
  creators: [],
  options: [],
  optionsField: null,
  optionsPartial: false,

  // A01/A04: one bounded page with server-side activity summaries (no full entry or log download).
  // query: { field, q, city, area, entryFilter, exec, from, to }.
  fetchEntryPage: async (query, { append = false, limit = SALES_PAGE_SIZE } = {}) => {
    const request = entriesRequest.begin();
    lastQuery = query;
    const offset = append ? get().entries.length : 0;
    set(append ? { loadingMore: true } : { loading: true });
    try {
      const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
      for (const [key, value] of Object.entries(query)) if (value) params.append(key, value);
      // Suggestions: the first matches for the search text; asked again while the directory holds more of them.
      if (!append && (get().optionsField !== query.field || get().optionsPartial)) {
        params.append('withOptions', '1');
        params.append('suggest', '1');
      }
      // "Load more" needs only rows + total; stats and filter lists stay from the first page.
      if (append) params.append('rowsOnly', '1');
      const response = await apiClient.get(`/sales-entries?${params}`, { signal: request.signal });
      if (!request.isLatest()) return;
      const { items, total, scopeTotal, stats, cities, areas, creators, options, optionsPartial = false, rowsOnly } = response.data;
      const optionsUpdate = options ? { options, optionsField: query.field, optionsPartial } : {};
      set(state => ({
        entries: append ? [...state.entries, ...items.filter(e => !state.entries.some(existing => existing.id === e.id))] : items,
        total, ...(rowsOnly ? { stats: { ...state.stats, totalEntries: total } } : { scopeTotal, stats, cities, areas, creators }), ...optionsUpdate, loaded: true, loading: false, loadingMore: false, failed: false,
      }));
    } catch (error) {
      if (!request.isLatest() || isAbortError(error)) return;
      toast.error('Failed to fetch sales entries');
      set({ loading: false, loadingMore: false, failed: true });
    }
  },

  // Pages call this on mount (returns the detach function for unmount).
  attachView: () => viewers.attach(),

  refreshEntries: () => {
    if (!lastQuery) return Promise.resolve();
    const shown = get().entries.length;
    return get().fetchEntryPage(lastQuery, { limit: Math.min(100, Math.max(SALES_PAGE_SIZE, shown)) });
  },

  // Exports: complete legacy lists, returned without replacing the loaded page.
  fetchAllEntries: async () => (await apiClient.get('/sales-entries')).data,
  fetchAllSalesLogs: async () => (await apiClient.get('/sales-logs')).data,

  // Whether a new entry belongs on the current filters/page is decided by the server.
  handleSalesEntryCreated: () => {
    scheduleRefresh();
  },

  handleSalesEntryUpdated: (entry) => {
    set(state => ({
      entries: state.entries.map(e => e.id === entry.id ? { ...e, ...entry } : e)
    }));
    scheduleRefresh();
  },

  // Visit/call counts and salesperson/date activity are recomputed by the server once per burst.
  handleSalesLogCreated: () => {
    scheduleRefresh();
  },

  fetchEntries: async (dateRange = null) => {
    set({ loading: true });
    try {
      let url = '/sales-entries';
      const params = new URLSearchParams();
      if (dateRange?.startDate) params.append('startDate', dateRange.startDate);
      if (dateRange?.endDate) params.append('endDate', dateRange.endDate);
      if (params.toString()) url += `?${params.toString()}`;
      const response = await apiClient.get(url);
      set({ entries: response.data, loading: false });
    } catch {
      toast.error('Failed to fetch sales entries');
      set({ loading: false });
    }
  },

  fetchSalesLogs: async () => {
    try {
      const response = await apiClient.get('/sales-logs');
      if (Array.isArray(response.data)) set({ salesLogs: response.data });
    } catch (error) {
      console.error('Failed to fetch sales logs', error);
    }
  },

  addEntry: async (entryData) => {
    try {
      const response = await apiClient.post('/sales-entries', entryData);
      toast.success('Entry added successfully');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.error || 'Failed to add entry';
      toast.error(message);
      throw error;
    }
  },

  updateEntry: async (entryId, entryData) => {
    try {
      const response = await apiClient.put(`/sales-entries/${entryId}`, entryData);
      toast.success('Entry updated successfully');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.error || 'Failed to update entry';
      toast.error(message);
      throw error;
    }
  },

  logVisit: async (entryId, remark, location) => {
    try {
      const payload = { remark };
      if (location) {
        payload.latitude = location.latitude;
        payload.longitude = location.longitude;
        payload.locationAccuracy = location.accuracy;
      }
      const response = await apiClient.post(`/sales-entries/${entryId}/visit`, payload);
      toast.success('Visit logged successfully');
      return response.data;
    } catch (error) {
      toast.error(serverReason(error, 'Failed to log visit'));
      throw error;
    }
  },

  logCall: async (entryId, callType, remark) => {
    try {
      const response = await apiClient.post(`/sales-entries/${entryId}/call`, { callType, remark });
      toast.success('Call logged successfully');
      return response.data;
    } catch (error) {
      toast.error(serverReason(error, 'Failed to log call'));
      throw error;
    }
  },

  // A09: the details modal loads its activity history in pages (logCursor = last log id shown).
  getEntryDetails: async (entryId, { logLimit = 50, logCursor } = {}) => {
    try {
      const params = new URLSearchParams({ logLimit: String(logLimit), ...(logCursor ? { logCursor: String(logCursor) } : {}) });
      const response = await apiClient.get(`/sales-entries/${entryId}?${params}`);
      return response.data;
    } catch (error) {
      toast.error('Failed to fetch entry details');
      throw error;
    }
  }
}));

registerSessionReset('salesStore', () => {
  entriesRequest.cancel();
  scheduleRefresh.cancel();
  lastQuery = null;
  useSalesStore.setState(useSalesStore.getInitialState(), true);
});

export default useSalesStore;
