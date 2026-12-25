import { orgPath, serverUrl, socketPath } from '../utils/orgScope';
import { useEffect } from 'react';
import toast from 'react-hot-toast';
import { io } from 'socket.io-client';
import { bindSocketLifecycle } from '../utils/socketLifecycle';
import useAuthStore from '../store/authStore';
import useCallStore from '../store/callStore';
import useCarryInServiceStore from '../store/carryInServiceStore';
import useCategoryStore from '../store/categoryStore';
import useServiceCategoryStore from '../store/serviceCategoryStore';
import useDCStore from '../store/dcStore';
import useSalesStore from '../store/salesStore';
import useOrderStore from '../store/orderStore';

import useBrandStore from '../store/brandStore';
import useLocationStore from '../store/locationStore';

const useSocket = () => {
  const userId = useAuthStore(state => state.user?.id);
  const token = useAuthStore(state => state.token);
  const logout = useAuthStore(state => state.logout);
  const isInitialized = useAuthStore(state => state.isInitialized);

  useEffect(() => {
    if (userId == null || !token || !isInitialized) return;
    const socket = io(serverUrl, {
      path: socketPath,
      autoConnect: false,
      auth: { token },
      transports: ['websocket', 'polling']
    });

    let dispose = () => {};
    const endSession = (message) => {
      dispose();
      toast.error(message);
      logout();
      window.location.assign(orgPath('/login'));
    };

    socket.on('workspace_configuration_changed', () => {
      window.dispatchEvent(new Event('callflow:workspace-configuration-changed'));
    });

    // User management events
    socket.on('user_deleted', (data) => {
      endSession(data?.message || 'Your account has been removed. Please sign in again.');
    });
    socket.on('force_logout', (data) => {
      endSession(data?.message || 'Your account has changed. Please sign in again.');
    });

    socket.on('user_created', (user) => {
      useAuthStore.getState().handleUserCreated(user);
    });

    socket.on('user_updated', (user) => {
      useAuthStore.getState().handleUserUpdated(user);
    });

    socket.on('user_deleted_broadcast', (deletedUser) => {
      useAuthStore.getState().handleUserDeleted(deletedUser);
    });

    socket.on('call_removed', ({ id }) => {
      useCallStore.getState().handleCallRemoved(id);
    });

    // Call management events
    socket.on('call_created', (call) => {
      useCallStore.getState().handleCallCreated(call);
    });

    socket.on('call_updated', (call) => {
      useCallStore.getState().handleCallUpdated(call);
    });

    socket.on('call_assigned', (call) => {
      useCallStore.getState().handleCallAssigned(call);
    });

    socket.on('call_completed', (call) => {
      useCallStore.getState().handleCallCompleted(call);
      if (call.dcRequired) {
        useDCStore.getState().handleCallCompleted(call);
      }
    });

    socket.on('call_visited', (call) => {
      useCallStore.getState().handleCallVisited(call);
    });

    socket.on('dc_completed', (call) => {
      useCallStore.getState().handleCallUpdate(call);
      useDCStore.getState().handleDCCompleted(call);
    });

    socket.on('calls_bulk_deleted', (data) => {
      useCallStore.getState().handleCallsBulkDeleted(data);
      useDCStore.getState().handleCallsBulkDeleted(data);
      window.dispatchEvent(new CustomEvent('notification_update')); // the other HOSTs get a saved notification
    });

    socket.on('customer_updated', (customer) => {
      useCallStore.getState().handleCustomerUpdated(customer);
      useDCStore.getState().handleCustomerUpdated(customer);
    });

    socket.on('services_bulk_deleted', (data) => {
      useCarryInServiceStore.getState().handleServicesBulkDeleted(data);
      window.dispatchEvent(new CustomEvent('notification_update')); // the other HOSTs get a saved notification
    });

    // Carry-in service events
    socket.on('service_created', (service) => {
      useCarryInServiceStore.getState().handleServiceCreated(service);
    });

    socket.on('service_updated', (service) => {
      useCarryInServiceStore.getState().handleServiceUpdated(service);
    });

    // Category events
    socket.on('category_created', (category) => {
      useCategoryStore.getState().handleCategoryCreated(category);
    });

    socket.on('category_updated', (category) => {
      useCategoryStore.getState().handleCategoryUpdated(category);
    });

    socket.on('category_deleted', (deletedCategory) => {
      useCategoryStore.getState().handleCategoryDeleted(deletedCategory);
    });

    // Service category events
    socket.on('service_category_created', (category) => {
      useServiceCategoryStore.getState().handleServiceCategoryCreated(category);
    });

    socket.on('service_category_updated', (category) => {
      useServiceCategoryStore.getState().handleServiceCategoryUpdated(category);
    });

    socket.on('service_category_deleted', (deletedCategory) => {
      useServiceCategoryStore.getState().handleServiceCategoryDeleted(deletedCategory);
    });

    // Notification events
    socket.on('notification_created', (notification) => {
      // Trigger notification bell to refresh with notification data
      window.dispatchEvent(new CustomEvent('notification_update', { 
        detail: notification 
      }));
    });

    // Sales Executive events
    socket.on('sales_entry_created', (entry) => {
      useSalesStore.getState().handleSalesEntryCreated(entry);
    });

    socket.on('sales_entry_updated', (entry) => {
      useSalesStore.getState().handleSalesEntryUpdated(entry);
    });

    socket.on('sales_log_created', (data) => {
      useSalesStore.getState().handleSalesLogCreated(data);
    });

    // Brand events
    socket.on('brand_created', (brand) => {
      useBrandStore.getState().handleBrandCreated(brand);
    });

    socket.on('brand_updated', (brand) => {
      useBrandStore.getState().handleBrandUpdated(brand);
    });

    socket.on('brand_deleted', (data) => {
      useBrandStore.getState().handleBrandDeleted(data);
      // The backend clears brandName on that brand's COMPANY_BASED_ACCESS users without a user_* event.
      useAuthStore.getState().invalidateUsers();
    });

    // Location events
    socket.on('location_created', (location) => {
      useLocationStore.getState().handleLocationCreated(location);
    });

    socket.on('location_updated', (location) => {
      useLocationStore.getState().handleLocationUpdated(location);
    });

    socket.on('location_deleted', (data) => {
      useLocationStore.getState().handleLocationDeleted(data);
    });

    socket.on('order_removed', ({ id }) => {
      useOrderStore.getState().handleOrderRemoved(id);
    });

    // Order events
    socket.on('order_created', (order) => {
      useOrderStore.getState().handleOrderCreated(order);
    });

    socket.on('order_updated', (order) => {
      useOrderStore.getState().handleOrderUpdated(order);
    });
    dispose = bindSocketLifecycle(socket, {
      onReconnect: () => {
        // Before pages refresh, so their fetchUsers() reloads anything missed while offline.
        useAuthStore.getState().invalidateUsers();
        window.dispatchEvent(new Event('callflow:reconnected'));
        window.dispatchEvent(new CustomEvent('notification_update'));
      },
      onSessionEnded: endSession,
      onError: error => console.error('Socket connection error:', error),
    });
    socket.connect();
    return dispose;
  }, [userId, token, logout, isInitialized]);
};

export default useSocket;
