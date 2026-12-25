import { serverReason } from '../utils/serverReason';
import { registerSessionReset } from '../utils/sessionScope';
import { create } from 'zustand';
import apiClient from '../api/apiClient';
import toast from 'react-hot-toast';
import { createLatestRequest, isAbortError } from '../utils/latestRequest';
import { createLiveRefresh, createViewerGate } from '../utils/sharedRequests';
import { insightRows } from '../utils/insightRows';

// A01: the Dashboard loads bounded pages; filters, sort, counters, users and select-all ids come from the server.
export const CALL_PAGE_SIZE = 50;
const callsRequest = createLatestRequest();
let lastQuery = null;
// Live events refresh the loaded window once per burst (rows may enter/leave the tab or filter; counters change).
const viewers = createViewerGate();
const scheduleRefresh = createLiveRefresh(() => (viewers.active ? useCallStore.getState().refreshCalls() : undefined));

const useCallStore = create((set, get) => ({
  calls: [],
  customers: [],
  total: 0,
  scopeTotal: 0,
  counters: { total: 0, today: 0, pending: 0, completed: 0 },
  users: [],
  completedCount: 0,
  loaded: false,
  loading: false,
  loadingMore: false,
  failed: false,
  
  // WebSocket event handlers
  // A row is never inserted locally: whether it belongs on the current tab/filter/page is decided by the server.
  handleCallCreated: () => {
    scheduleRefresh();
  },

  handleCallUpdate: (call) => {
    set(state => ({ calls: state.calls.map(c => c.id === call.id ? call : c) }));
    scheduleRefresh();
  },

  handleCallRemoved: (id) => {
    set(state => ({ calls: state.calls.filter(call => call.id !== id) }));
    scheduleRefresh();
  },
  
  handleCallUpdated: (call) => get().handleCallUpdate(call),
  handleCallAssigned: (call) => get().handleCallUpdate(call),
  handleCallCompleted: (call) => get().handleCallUpdate(call),
  handleCallVisited: (call) => get().handleCallUpdate(call),
  
  handleCallsBulkDeleted: (data) => {
    console.log('Handling bulk delete:', data);
    set(state => ({
      calls: state.calls.filter(c => !data.deletedIds?.includes(c.id))
    }));
    scheduleRefresh();
  },

  // query: { tab, q, status, category, userType, user, dateField, from, to, sort, dir, todayFrom, todayTo }.
  fetchCallPage: async (query, { append = false, limit = CALL_PAGE_SIZE } = {}) => {
    const request = callsRequest.begin();
    lastQuery = query;
    const offset = append ? get().calls.length : 0;
    set(append ? { loadingMore: true } : { loading: true });
    try {
      const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
      for (const [key, value] of Object.entries(query)) if (value) params.append(key, value);
      // "Load more" needs only rows + total; counters, users and select-all ids stay from the first page.
      if (append) params.append('rowsOnly', '1');
      // Only the number of completed calls; "select all" asks for their ids when it is used.
      else params.append('compact', '1');
      const response = await apiClient.get(`/calls?${params}`, { signal: request.signal });
      if (!request.isLatest()) return;
      const { items, total, scopeTotal, counters, users, completedIds, completedCount = completedIds?.length ?? 0, rowsOnly } = response.data;
      set(state => ({
        calls: append ? [...state.calls, ...items.filter(c => !state.calls.some(existing => existing.id === c.id))] : items,
        total, ...(rowsOnly ? {} : { scopeTotal, counters, users, completedCount }), loaded: true, loading: false, loadingMore: false, failed: false,
      }));
    } catch (error) {
      if (!request.isLatest() || isAbortError(error)) return;
      toast.error('Failed to fetch calls');
      set({ loading: false, loadingMore: false, failed: true });
    }
  },

  // Every COMPLETED call in the filtered set, including rows not loaded yet ("select all").
  fetchCompletedIds: async (query) => {
    const params = new URLSearchParams({ limit: '1', idsOnly: '1' });
    for (const [key, value] of Object.entries(query)) if (value) params.append(key, value);
    return (await apiClient.get(`/calls?${params}`)).data.completedIds;
  },

  // Pages call this on mount (returns the detach function for unmount).
  attachView: () => viewers.attach(),

  refreshCalls: () => {
    if (!lastQuery) return Promise.resolve();
    const shown = get().calls.length;
    return get().fetchCallPage(lastQuery, { limit: Math.min(100, Math.max(CALL_PAGE_SIZE, shown)) });
  },

  // Exports (and the user-report export) keep the complete legacy list; callers apply their own filters.
  fetchAllCalls: async () => {
    const response = await apiClient.get('/calls');
    return Array.isArray(response.data) ? response.data : [];
  },

  // Dashboard overview: the user's calls with only the fields the charts read (see insightRows), and totals for
  // finished calls that are too old to appear on a day chart.
  fetchCallInsights: async () => {
    const { data } = await apiClient.get('/calls', { params: { view: 'insights', compact: '1' } });
    return { calls: insightRows(data), settled: data.settled ?? [] };
  },

  // Profile counters for the signed-in user (server-computed; no full list needed).
  fetchMyCallCounts: async () => (await apiClient.get('/calls?limit=1')).data.mine,
  
  handleCustomerUpdated: (customer) => {
    set(state => ({
      customers: state.customers.map(c => c.id === customer.id ? customer : c)
    }));
  },
  
  addCall: async (callData) => {
    try {
      const response = await apiClient.post('/calls', callData);
      toast.success('Call added successfully');
      return response.data;
    } catch (error) {
      // 503 + retryable: nothing was saved (the transaction rolled back), so the same form can be resubmitted.
      toast.error(error.response?.data?.retryable ? error.response.data.error : 'Failed to add call. Please try again.');
      throw error;
    }
  },

  fetchCalls: async () => {
    try {
      const response = await apiClient.get('/calls');
      set({ calls: Array.isArray(response.data) ? response.data : [] });
    } catch (error) {
      console.error('Failed to fetch calls:', error);
      toast.error('Failed to fetch calls');
    }
  },

  updateCall: async (callId, updates) => {
    try {
      const response = await apiClient.put(`/calls/${callId}`, updates);
      toast.success('Call updated successfully');
      return response.data;
    } catch (error) {
      toast.error(serverReason(error, 'Failed to update call'));
      throw error;
    }
  },

  fetchCustomers: async () => {
    try {
      const response = await apiClient.get('/customers');
      set({ customers: response.data });
    } catch (error) {
      console.error('Failed to fetch customers:', error);
      toast.error('Failed to fetch customers');
    }
  },

  updateCustomer: async (customerId, updates) => {
    try {
      const response = await apiClient.put(`/customers/${customerId}`, updates);
      set(state => ({
        customers: state.customers.map(c => c.id === customerId ? response.data : c)
      }));
      toast.success('Customer updated successfully');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.error || 'Failed to update customer';
      toast.error(message);
      throw error;
    }
  },

  findCustomerByPhone: async (phone, { signal } = {}) => {
    if (!phone) return null;
    try {
      const response = await apiClient.get(`/customers/phone/${phone}`, {
        headers: { 'X-Silent-404': 'true' },
        signal
      });
      return response.data;
    } catch {
      return null;
    }
  },

  assignCall: async (callId, assignee, engineerRemark) => {
    try {
      const response = await apiClient.post(`/calls/${callId}/assign`, {
        assignee,
        engineerRemark
      });
      toast.success('Call assigned successfully');
      return response.data;
    } catch (error) {
      toast.error(serverReason(error, 'Failed to assign call'));
      throw error;
    }
  },

  completeCall: async (callId, remark, dcRequired = false, dcRemark = '') => {
    try {
      const response = await apiClient.post(`/calls/${callId}/complete`, {
        remark,
        dcRequired,
        dcRemark
      });
      toast.success('Call completed successfully');
      return response.data;
    } catch (error) {
      toast.error(serverReason(error, 'Failed to complete call'));
      throw error;
    }
  },

  visitCall: async (callId, visitedRemark) => {
    try {
      const response = await apiClient.post(`/calls/${callId}/visited`, {
        visitedRemark
      });
      toast.success('Call marked as visited');
      return response.data;
    } catch (error) {
      toast.error(serverReason(error, 'Failed to mark call as visited'));
      throw error;
    }
  },

  bulkDeleteCalls: async (callIds, secretPassword) => {
    try {
      const response = await apiClient.post('/calls/bulk-delete', {
        callIds,
        secretPassword
      });
      
      // Use actual deleted IDs from response, not the requested IDs
      const actuallyDeletedIds = response.data.callsData?.map(c => c.id) || [];
      get().handleCallsBulkDeleted({ deletedIds: actuallyDeletedIds });
      
      toast.success(`Successfully deleted ${response.data.deletedCount} calls`);
      return response.data;
    } catch (error) {
      const message = error.response?.data?.error || 'Failed to delete calls';
      toast.error(message);
      throw error;
    }
  }
}));

registerSessionReset('callStore', () => {
  callsRequest.cancel();
  scheduleRefresh.cancel();
  lastQuery = null;
  useCallStore.setState(useCallStore.getInitialState(), true);
});

export default useCallStore;
