import { createReferenceLoader } from '../utils/sharedRequests';
import { getSessionEpoch } from '../utils/sessionScope';
import useAuthStore from './authStore';
import { registerSessionReset } from '../utils/sessionScope';
import { create } from 'zustand';
import apiClient from '../api/apiClient';
import toast from 'react-hot-toast';

const useCategoryStore = create((set, get) => ({
  categories: [],
  
  // WebSocket event handlers
  handleCategoryCreated: (category) => {
    set(state => ({
      categories: [...state.categories.filter(c => c.id !== category.id), category]
        .sort((a, b) => a.name.localeCompare(b.name))
    }));
  },
  
  handleCategoryUpdated: (category) => {
    set(state => ({
      categories: state.categories.map(c => c.id === category.id ? category : c)
        .sort((a, b) => a.name.localeCompare(b.name))
    }));
  },
  
  handleCategoryDeleted: (deletedCategory) => {
    set(state => ({
      categories: state.categories.filter(c => c.id !== deletedCategory.id)
    }));
  },
  
  fetchCategories: createReferenceLoader({
    session: () => { const token = useAuthStore.getState().token; return token ? `${getSessionEpoch()}:${token}` : null; },
    read: () => get().categories,
    request: async () => (await apiClient.get('/categories/protected')).data,
    commit: data => set({ categories: data }),
    onError: error => console.error('Failed to fetch categories:', error),
    cache: true,
  }),
  
  addCategory: async (name) => {
    try {
      const response = await apiClient.post('/categories', { name });
      toast.success('Category added successfully');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.error || 'Failed to add category';
      toast.error(message);
      throw error;
    }
  },
  
  updateCategory: async (id, name) => {
    try {
      const response = await apiClient.put(`/categories/${id}`, { name });
      toast.success('Category updated successfully');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.error || 'Failed to update category';
      toast.error(message);
      throw error;
    }
  },
  
  deleteCategory: async (id) => {
    try {
      await apiClient.delete(`/categories/${id}`, {
        headers: { 'X-Requested-With': 'XMLHttpRequest' }
      });
      set(state => ({ categories: state.categories.filter(c => c.id !== id) }));
      toast.success('Category deleted successfully');
    } catch (error) {
      const message = error.response?.data?.error || 'Failed to delete category';
      toast.error(message);
      throw error;
    }
  }
}));

registerSessionReset('categoryStore', () => useCategoryStore.setState(useCategoryStore.getInitialState(), true));

export default useCategoryStore;
