import { create } from 'zustand';
import apiClient from '../api/apiClient';

export const pagesByPath = {
  '/': 'Dashboard',
  '/sales-dashboard': 'Sales dashboard',
  '/orders': 'Orders',
  '/profile': 'Profile',
  '/analytics': 'Engineer performance',
  '/customers': 'Customers',
  '/carry-in-service': 'Carry-in service',
  '/dc': 'Challans',
  '/settings/categories': 'Categories',
  '/settings/brands': 'Brands',
  '/settings/locations': 'Locations',
};

export const isCustomRole = role => role?.startsWith('custom:');

const usePermissions = create(set => ({
  permissions: null,
  async refresh(signal) {
    try {
      const { data } = await apiClient.get('/permissions/me', { signal });
      if (!signal.aborted) set({ permissions: data });
    } catch {
      if (!signal.aborted) set({ permissions: {} });
    }
  },
}));

export default usePermissions;
