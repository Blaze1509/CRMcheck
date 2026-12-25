import { serverReason } from '../utils/serverReason';
import { getSessionEpoch, registerSessionReset } from '../utils/sessionScope';
import { create } from 'zustand';
import apiClient from '../api/apiClient';
import toast from 'react-hot-toast';
import { createLatestRequest, isAbortError } from '../utils/latestRequest';
import { createLiveRefresh, createViewerGate } from '../utils/sharedRequests';
import { insightRows, workshopInsights } from '../utils/insightRows';

// A01: the Carry-in page loads bounded pages; filters, sort, counters, users and select-all ids come from the server.
export const SERVICE_PAGE_SIZE = 50;
const EMPTY_COUNTS = { ALL: 0, PENDING: 0, COMPLETED_NOT_COLLECTED: 0, COMPLETED_AND_COLLECTED: 0 };
const servicesRequest = createLatestRequest();
let lastQuery = null;
// Live events refresh the loaded window once per burst (rows may enter/leave the filter; counters change).
const viewers = createViewerGate();
const scheduleRefresh = createLiveRefresh(() => (viewers.active ? useCarryInServiceStore.getState().refreshServices() : undefined));

const useCarryInServiceStore = create((set, get) => ({
  services: [],
  total: 0,
  counts: EMPTY_COUNTS,
  users: [],
  deliveredCount: 0,
  loaded: false,
  loading: false,
  loadingMore: false,
  failed: false,

  // WebSocket event handlers
  handleServiceCreated: () => {
    scheduleRefresh();
  },
  
  handleServiceUpdated: (service) => {
    set(state => ({
      services: state.services.map(s => s.id === service.id ? service : s)
    }));
    scheduleRefresh();
  },

  handleServicesBulkDeleted: (data) => {
    set(state => ({
      services: state.services.filter(s => !data.serviceIds?.includes(s.id))
    }));
    scheduleRefresh();
  },

  // Every delivered ticket in the filtered set, including rows not loaded yet ("select all").
  fetchDeliveredIds: async (query) => {
    const params = new URLSearchParams({ limit: '1', idsOnly: '1' });
    for (const [key, value] of Object.entries(query)) if (value) params.append(key, value);
    return (await apiClient.get(`/carry-in-services?${params}`)).data.deliveredIds;
  },

  // query: { q, status, category, userType, user, dateField, from, to, sort, dir }; append loads the next page.
  fetchServicePage: async (query, { append = false, limit = SERVICE_PAGE_SIZE } = {}) => {
    const request = servicesRequest.begin();
    lastQuery = query;
    const offset = append ? get().services.length : 0;
    set(append ? { loadingMore: true } : { loading: true });
    try {
      const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
      for (const [key, value] of Object.entries(query)) if (value) params.append(key, value);
      // "Load more" needs only rows + total; counts, users and select-all ids stay from the first page.
      if (append) params.append('rowsOnly', '1');
      // Only the number of delivered tickets; "select all" asks for their ids when it is used.
      else params.append('compact', '1');
      const response = await apiClient.get(`/carry-in-services?${params}`, { signal: request.signal });
      if (!request.isLatest()) return;
      const { items, total, counts, users, deliveredIds, deliveredCount = deliveredIds?.length ?? 0, rowsOnly } = response.data;
      set(state => ({
        services: append ? [...state.services, ...items.filter(s => !state.services.some(existing => existing.id === s.id))] : items,
        total, ...(rowsOnly ? {} : { counts, users, deliveredCount }), loaded: true, loading: false, loadingMore: false, failed: false,
      }));
    } catch (error) {
      if (!request.isLatest() || isAbortError(error)) return;
      toast.error('Failed to fetch services');
      set({ loading: false, loadingMore: false, failed: true });
    }
  },

  // Pages call this on mount (returns the detach function for unmount).
  attachView: () => viewers.attach(),

  refreshServices: () => {
    if (!lastQuery) return Promise.resolve();
    const shown = get().services.length;
    return get().fetchServicePage(lastQuery, { limit: Math.min(100, Math.max(SERVICE_PAGE_SIZE, shown)) });
  },

  // Workshop insights: tickets received / completed in the last `days` days and every ticket waiting for pickup,
  // in one request with only the fields the charts read.
  fetchWorkshopInsights: async (days = 7) => {
    const to = new Date();
    const from = new Date(to); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - (days - 1));
    const range = { from: from.toISOString(), to: to.toISOString() };
    const { data } = await apiClient.get('/carry-in-services', { params: { view: 'insights', ...range } });
    return { from, days, ...workshopInsights(insightRows(data), range) };
  },

  // Exports keep the complete legacy list; the page applies its own filter to it.
  fetchAllServices: async () => (await apiClient.get('/carry-in-services')).data,

  fetchServices: async () => {
    const epoch = getSessionEpoch();
    set({ loading: true });
    try {
      const response = await apiClient.get('/carry-in-services');
      if (getSessionEpoch() !== epoch) return;
      // `loaded` (not services.length) marks success, so an empty list is not refetched; a failure leaves it false for a retry.
      set({ services: response.data, loaded: true, loading: false });
    } catch {
      if (getSessionEpoch() !== epoch) return;
      toast.error('Failed to fetch services');
      set({ loading: false });
    }
  },

  addService: async (serviceData) => {
    try {
      const response = await apiClient.post('/carry-in-services', serviceData);
      toast.success('Service added successfully');
      return response.data;
    } catch (error) {
      // 503 + retryable: nothing was saved (the transaction rolled back), so the same form can be resubmitted.
      toast.error(error.response?.data?.retryable ? error.response.data.error : 'Failed to add service');
      throw error;
    }
  },

  updateService: async (serviceId, serviceData) => {
    try {
      const response = await apiClient.put(`/carry-in-services/${serviceId}`, serviceData);
      toast.success('Service updated successfully');
      return response.data;
    } catch (error) {
      toast.error(serverReason(error, 'Failed to update service'));
      throw error;
    }
  },

  completeService: async (serviceId, completeRemark) => {
    try {
      const response = await apiClient.post(`/carry-in-services/${serviceId}/complete`, { completeRemark });
      toast.success('Service marked as completed');
      return response.data;
    } catch (error) {
      toast.error(serverReason(error, 'Failed to complete service'));
      throw error;
    }
  },

  deliverService: async (serviceId, deliverRemark) => {
    try {
      const response = await apiClient.post(`/carry-in-services/${serviceId}/deliver`, { deliverRemark });
      toast.success('Service delivered to customer');
      return response.data;
    } catch (error) {
      toast.error(serverReason(error, 'Failed to deliver service'));
      throw error;
    }
  },

  checkService: async (serviceId, checkRemark) => {
    try {
      const response = await apiClient.post(`/carry-in-services/${serviceId}/check`, { checkRemark });
      toast.success('Service checked successfully');
      return response.data;
    } catch (error) {
      toast.error(serverReason(error, 'Failed to check service'));
      throw error;
    }
  },

  warrantyService: async (serviceId, warrantyRemark) => {
    try {
      const response = await apiClient.post(`/carry-in-services/${serviceId}/warranty`, { warrantyRemark });
      toast.success('Service marked as warranty');
      return response.data;
    } catch (error) {
      toast.error(serverReason(error, 'Failed to mark warranty'));
      throw error;
    }
  },

  repairingService: async (serviceId, repairingRemark) => {
    try {
      const response = await apiClient.post(`/carry-in-services/${serviceId}/repairing`, { repairingRemark });
      toast.success('Service marked as repairing');
      return response.data;
    } catch (error) {
      toast.error(serverReason(error, 'Failed to mark repairing'));
      throw error;
    }
  },

  findCustomerByPhone: async (phone, { signal } = {}) => {
    try {
      const response = await apiClient.get(`/carry-in-customers/phone/${phone}`, { signal });
      return response.data;
    } catch {
      return null;
    }
  },

  bulkDeleteServices: async (serviceIds, secretPassword) => {
    try {
      const response = await apiClient.post('/carry-in-services/bulk-delete', {
        serviceIds,
        secretPassword
      });
      toast.success(`Successfully deleted ${response.data.deletedCount} services`);
      return response.data;
    } catch (error) {
      const errorMessage = error.response?.data?.error || 'Failed to delete services';
      toast.error(errorMessage);
      throw error;
    }
  }
}));

registerSessionReset('carryInServiceStore', () => {
  servicesRequest.cancel();
  scheduleRefresh.cancel();
  lastQuery = null;
  useCarryInServiceStore.setState(useCarryInServiceStore.getInitialState(), true);
});

export default useCarryInServiceStore;
