import { registerSessionReset } from '../utils/sessionScope';
import { create } from 'zustand';
import apiClient from '../api/apiClient';
import toast from 'react-hot-toast';
import { createLatestRequest, isAbortError } from '../utils/latestRequest';
import { createCoalescedTask, createViewerGate } from '../utils/sharedRequests';

// A01: the DC page loads bounded pages; tab, search and counters are applied by the server.
export const DC_PAGE_SIZE = 50;
const dcRequest = createLatestRequest();
let lastQuery = null;
const viewers = createViewerGate();
const scheduleRefresh = createCoalescedTask(() => (viewers.active ? useDCStore.getState().refreshDCCalls() : undefined));

const useDCStore = create((set, get) => ({
  dcCalls: [],
  total: 0,
  counts: { ALL: 0, PENDING: 0, COMPLETED: 0 },
  loaded: false,
  loading: false,
  loadingMore: false,
  failed: false,

  // query: { tab, q }; append loads the next page.
  fetchDCPage: async (query, { append = false, limit = DC_PAGE_SIZE } = {}) => {
    const request = dcRequest.begin();
    lastQuery = query;
    const offset = append ? get().dcCalls.length : 0;
    set(append ? { loadingMore: true } : { loading: true });
    try {
      const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
      for (const [key, value] of Object.entries(query)) if (value) params.append(key, value);
      const response = await apiClient.get(`/calls/dc?${params}`, { signal: request.signal });
      if (!request.isLatest()) return;
      const { items, total, counts } = response.data;
      set(state => ({
        dcCalls: append ? [...state.dcCalls, ...items.filter(c => !state.dcCalls.some(existing => existing.id === c.id))] : items,
        total, counts, loaded: true, loading: false, loadingMore: false, failed: false,
      }));
    } catch (error) {
      if (!request.isLatest() || isAbortError(error)) return;
      toast.error('Failed to load delivery challans');
      set({ loading: false, loadingMore: false, failed: true });
    }
  },

  // Pages call this on mount (returns the detach function for unmount).
  attachView: () => viewers.attach(),

  refreshDCCalls: () => {
    if (!lastQuery) return Promise.resolve();
    const shown = get().dcCalls.length;
    return get().fetchDCPage(lastQuery, { limit: Math.min(100, Math.max(DC_PAGE_SIZE, shown)) });
  },

  // DC insights: every pending challan (for backlog aging and per-engineer counts) and the most
  // recent completed ones (for closing speed and the 7-day trend). Bounded: 100 per request.
  fetchDCInsights: async () => {
    const pageAll = async (tab, maxPages) => {
      const rows = [];
      for (let page = 0; page < maxPages; page += 1) {
        const params = new URLSearchParams({ tab, limit: '100', offset: String(page * 100) });
        const { data } = await apiClient.get(`/calls/dc?${params}`);
        rows.push(...data.items);
        if (rows.length >= data.total || data.items.length === 0) break;
      }
      return rows;
    };
    const [pending, completed] = await Promise.all([pageAll('PENDING', 10), pageAll('COMPLETED', 3)]);
    return { pending, completed };
  },

  fetchDCCalls: async (status = 'all') => {
    set({ loading: true });
    try {
      const params = status !== 'all' ? { status } : {};
      const response = await apiClient.get('/calls/dc', { params });
      set({ dcCalls: response.data, loading: false });
    } catch (error) {
      console.error('Failed to fetch DC calls:', error);
      toast.error('Failed to load delivery challans');
      set({ loading: false });
    }
  },

  completeDC: async (callId) => {
    try {
      const response = await apiClient.post(`/calls/${callId}/complete-dc`);
      
      // Update local state
      set((state) => ({
        dcCalls: state.dcCalls.map((call) =>
          call.id === callId ? response.data : call
        ),
      }));
      
      toast.success('Delivery challan marked as completed');
      return response.data;
    } catch (error) {
      console.error('Failed to complete DC:', error);
      toast.error(error.response?.data?.error || 'Failed to complete delivery challan');
      throw error;
    }
  },

  // Real-time updates
  handleDCCompleted: (updatedCall) => {
    set((state) => ({
      dcCalls: state.dcCalls.map((call) =>
        call.id === updatedCall.id ? updatedCall : call
      ),
    }));
    scheduleRefresh();
  },

  // Whether a newly DC-required call belongs on the current tab/search/page is decided by the server.
  handleCallCompleted: (newCall) => {
    if (newCall.dcRequired) scheduleRefresh();
  },

  handleCallsBulkDeleted: (data) => {
    set((state) => ({
      dcCalls: state.dcCalls.filter((call) => !data.deletedIds.includes(call.id)),
    }));
    scheduleRefresh();
  },

  handleCustomerUpdated: (customer) => {
    set((state) => ({
      dcCalls: state.dcCalls.map((call) =>
        call.phone === customer.phone
          ? { ...call, customerName: customer.name, email: customer.email, address: customer.address }
          : call
      ),
    }));
  },
}));

registerSessionReset('dcStore', () => {
  dcRequest.cancel();
  scheduleRefresh.cancel();
  lastQuery = null;
  useDCStore.setState(useDCStore.getInitialState(), true);
});

export default useDCStore;
