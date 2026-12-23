import { registerSessionReset } from '../utils/sessionScope';
import { create } from 'zustand';
import apiClient from '../api/apiClient';
import toast from 'react-hot-toast';
import useAuthStore from './authStore';
import { createLatestRequest, isAbortError } from '../utils/latestRequest';
import { createLiveRefresh, createViewerGate } from '../utils/sharedRequests';

const ordersRequest = createLatestRequest();
// A01: the Orders page loads bounded pages; filters, search, sort, stats and creators are computed by the server.
export const ORDER_PAGE_SIZE = 50;
const EMPTY_STATS = { total: 0, pending: 0, onHold: 0, billed: 0, completed: 0, cancelled: 0 };
let lastQuery = null;
// Live events refresh the loaded window once per burst (rows may enter/leave the filter; stats change).
const viewers = createViewerGate();
const scheduleRefresh = createLiveRefresh(() => (viewers.active ? useOrderStore.getState().refreshOrders() : undefined));

const orderParams = (query, offset, limit) => {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  for (const key of ['status', 'createdBy', 'q', 'sort', 'dir', 'startDate', 'endDate']) {
    const value = query[key];
    if (value && value !== 'ALL') params.append(key, value);
  }
  return params;
};

const useOrderStore = create((set, get) => ({
  orders: [],
  total: 0,
  scopeTotal: 0,
  stats: EMPTY_STATS,
  creators: [],
  loaded: false,
  loading: false,
  loadingMore: false,
  failed: false,

  handleOrderCreated: (order) => {
    const { user } = useAuthStore.getState();
    const isPersonalRole = ['SALES_EXECUTIVE', 'COMPANY_PAYROLL'].includes(user?.role);
    if (isPersonalRole && order.createdBy !== user?.username) return;
    if (user?.role === 'COMPANY_BASED_ACCESS' && order.brandName !== user?.brandName) return;
    scheduleRefresh();
  },

  handleOrderUpdated: (order) => {
    const { user } = useAuthStore.getState();
    const isPersonalRole = ['SALES_EXECUTIVE', 'COMPANY_PAYROLL'].includes(user?.role);
    if (isPersonalRole && order.createdBy !== user?.username) return;
    if (user?.role === 'COMPANY_BASED_ACCESS' && order.brandName !== user?.brandName) return;
    set(state => ({ orders: state.orders.map(o => o.id === order.id ? order : o) }));
    scheduleRefresh();
  },

  handleOrderRemoved: (id) => {
    set(state => ({ orders: state.orders.filter(o => o.id !== id) }));
    scheduleRefresh();
  },

  // query: { status, createdBy, q, sort, dir, startDate, endDate }. append loads the next page after the rows shown.
  fetchOrderPage: async (query, { append = false, limit = ORDER_PAGE_SIZE } = {}) => {
    const request = ordersRequest.begin();
    lastQuery = query;
    const offset = append ? get().orders.length : 0;
    set(append ? { loadingMore: true } : { loading: true });
    try {
      // "Load more" needs only rows + total; stats and creators stay from the first page.
      const params = orderParams(query, offset, limit);
      if (append) params.append('rowsOnly', '1');
      const response = await apiClient.get(`/orders?${params}`, { signal: request.signal });
      if (!request.isLatest()) return;
      const { items, total, scopeTotal, stats, creators, rowsOnly } = response.data;
      set(state => ({
        orders: append ? [...state.orders, ...items.filter(o => !state.orders.some(existing => existing.id === o.id))] : items,
        total, ...(rowsOnly ? { stats: { ...state.stats, total } } : { scopeTotal, stats, creators }), loaded: true, loading: false, loadingMore: false, failed: false,
      }));
    } catch (err) {
      if (!request.isLatest() || isAbortError(err)) return;
      toast.error('Failed to fetch orders');
      set({ loading: false, loadingMore: false, failed: true });
    }
  },

  // Reload the rows currently shown (at least one page, at most the API maximum) with the last query.
  // Pages call this on mount (returns the detach function for unmount).
  attachView: () => viewers.attach(),

  refreshOrders: () => {
    if (!lastQuery) return Promise.resolve();
    const shown = get().orders.length;
    return get().fetchOrderPage(lastQuery, { limit: Math.min(100, Math.max(ORDER_PAGE_SIZE, shown)) });
  },

  // Exports keep the complete legacy list for the date range; the page applies its own filter to it.
  // Dispatch banner: the billed queue (first page, oldest first) and the oldest pending order, in the user's scope.
  // Returns data without touching list state; failures resolve to null so the banner simply hides.
  fetchDispatchSummary: async () => {
    try {
      const [billed, pending] = await Promise.all([
        apiClient.get(`/orders?${orderParams({ status: 'BILLED', sort: 'date', dir: 'asc' }, 0, 100)}&rowsOnly=1`),
        apiClient.get(`/orders?${orderParams({ status: 'PENDING', sort: 'date', dir: 'asc' }, 0, 1)}&rowsOnly=1`),
      ]);
      return { billed: billed.data.items || [], billedTotal: billed.data.total || 0, oldestPending: pending.data.items?.[0] || null };
    } catch {
      return null;
    }
  },

  fetchAllOrders: async ({ startDate, endDate } = {}) => {
    const params = new URLSearchParams();
    if (startDate) params.append('startDate', startDate);
    if (endDate) params.append('endDate', endDate);
    const response = await apiClient.get(`/orders${params.toString() ? `?${params}` : ''}`);
    return response.data;
  },

  fetchOrders: async (filters = {}) => {
    // A slow response for an older date range must not replace the list for the range now selected.
    const request = ordersRequest.begin();
    set({ loading: true });
    try {
      const params = new URLSearchParams();
      if (filters.status && filters.status !== 'ALL') params.append('status', filters.status);
      if (filters.startDate) params.append('startDate', filters.startDate);
      if (filters.endDate) params.append('endDate', filters.endDate);
      const url = `/orders${params.toString() ? `?${params.toString()}` : ''}`;
      const response = await apiClient.get(url, { signal: request.signal });
      if (!request.isLatest()) return;
      set({ orders: response.data, loading: false });
    } catch (err) {
      if (!request.isLatest() || isAbortError(err)) return;
      toast.error('Failed to fetch orders');
      set({ loading: false });
    }
  },

  searchFirms: async (query) => {
    try {
      const response = await apiClient.get(`/sales-entries/search?q=${encodeURIComponent(query)}`);
      return response.data;
    } catch (err) {
      toast.error('Failed to search firms');
      return [];
    }
  },

  createOrder: async (data) => {
    try {
      const response = await apiClient.post('/orders', data);
      toast.success('Order created successfully');
      return response.data;
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to create order';
      toast.error(msg);
      throw err;
    }
  },

  holdOrder: async (id, remark) => {
    try {
      const response = await apiClient.post(`/orders/${id}/hold`, { remark });
      toast.success('Order put on hold');
      return response.data;
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to hold order';
      toast.error(msg);
      throw err;
    }
  },

  billOrder: async (id, billingRemark) => {
    try {
      const response = await apiClient.post(`/orders/${id}/bill`, { billingRemark });
      toast.success('Order billed successfully');
      return response.data;
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to bill order';
      toast.error(msg);
      throw err;
    }
  },

  completeOrder: async (id, completionRemark) => {
    try {
      const response = await apiClient.post(`/orders/${id}/complete`, { completionRemark });
      toast.success('Order transported successfully');
      return response.data;
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to transport order';
      toast.error(msg);
      throw err;
    }
  },

  cancelOrder: async (id) => {
    try {
      const response = await apiClient.post(`/orders/${id}/cancel`);
      toast.success('Order cancelled');
      return response.data;
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to cancel order';
      toast.error(msg);
      throw err;
    }
  },

  updateOrder: async (id, data) => {
    try {
      const response = await apiClient.put(`/orders/${id}`, data);
      toast.success('Order updated successfully');
      return response.data;
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to update order';
      toast.error(msg);
      throw err;
    }
  },

  revertOrder: async (id, secretPassword, targetStatus, remark) => {
    try {
      const response = await apiClient.post(`/orders/${id}/revert`, { secretPassword, targetStatus, remark });
      set(state => ({ orders: state.orders.map(o => o.id === id ? response.data : o) }));
      toast.success('Order reverted successfully');
      return response.data;
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to revert order';
      toast.error(msg);
      throw err;
    }
  },
}));

registerSessionReset('orderStore', () => {
  ordersRequest.cancel();
  scheduleRefresh.cancel();
  lastQuery = null;
  useOrderStore.setState(useOrderStore.getInitialState(), true);
});

export default useOrderStore;
