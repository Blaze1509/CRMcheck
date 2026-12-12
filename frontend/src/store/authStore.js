import { shouldClearSession, SESSION_UNAVAILABLE_MESSAGE } from '../utils/authFailure';
import { createSharedRequest } from '../utils/sharedRequests';
import { getSessionEpoch, resetSessionState } from '../utils/sessionScope';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import apiClient from '../api/apiClient';
import toast from 'react-hot-toast';

const shareUsers = createSharedRequest();
const shareInitialization = createSharedRequest();

const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      users: [],
      isInitialized: false,
      authError: null,
      
      // Initialize user data from token
      initializeAuth: async () => {
        const { token } = get();
        if (!token) { set({ isInitialized: true, authError: null }); return; }
        const epoch = getSessionEpoch();
        return shareInitialization(`${epoch}:${token}`, async () => {
          set({ isInitialized: false, authError: null });
          try {
            const response = await apiClient.get('/auth/me');
            if (getSessionEpoch() === epoch && get().token === token) set({ user: response.data, isInitialized: true, authError: null });
          } catch (error) {
            if (getSessionEpoch() !== epoch || get().token !== token) return;
            if (!shouldClearSession(error)) {
              set({ isInitialized: false, authError: SESSION_UNAVAILABLE_MESSAGE });
              return;
            }
            resetSessionState();
            set({ token: null, user: null, users: [], isInitialized: true, authError: null });
          }
        });
      },

      // WebSocket event handlers
      handleUserCreated: (user) => {
        set(state => ({
          users: [...state.users.filter(u => u.id !== user.id), user]
        }));
      },
      
      handleUserUpdated: (user) => {
        set(state => ({
          users: state.users.map(u => u.id === user.id ? user : u)
        }));
      },
      
      handleUserDeleted: (deletedUser) => {
        set(state => ({
          users: state.users.filter(u => u.id !== deletedUser.id)
        }));
      },
      
      login: async (username, password) => {
        try {
          const response = await apiClient.post('/auth/login', { username, password }, { timeout: 75000 });
          const { token, user } = response.data;
          resetSessionState();
          set({ user, token, users: [], isInitialized: true, authError: null });
          toast.success(`Welcome back, ${user.username}!`);
          return { success: true };
        } catch (err) {
          const data = err.response?.data || {};
          const errMsg = data.error || data.message || (err.code === 'ECONNABORTED' ? 'The server took too long to respond. Please try again.' : !err.response ? 'Cannot reach the server. Please check your connection.' : 'Invalid credentials');
          toast.error(errMsg);
          return {
            success: false,
            error: errMsg,
            remainingAttempts: data.remainingAttempts,
            isLocked: data.isLocked,
            retryAfterSeconds: data.retryAfterSeconds,
            lockedUntil: data.lockedUntil
          };
        }
      },
      
      logout: () => {
        resetSessionState();
        set({ user: null, token: null, users: [], isInitialized: true, authError: null });
        toast.success('Logged out successfully');
      },
      
      fetchUsers: async () => {
        const state = get();
        if (!state.token || !state.user || !['HOST', 'ADMIN', 'SALES_ADMIN', 'ACCOUNTANT'].includes(state.user.role)) return [];
        const epoch = getSessionEpoch();
        const token = state.token;
        return shareUsers(`${epoch}:${token}`, async () => {
          try {
            const response = await apiClient.get('/users');
            if (getSessionEpoch() !== epoch || get().token !== token) return [];
            set({ users: response.data });
            return response.data;
          } catch (error) {
            if (getSessionEpoch() === epoch && ![401, 403].includes(error.response?.status)) console.error('Failed to fetch users:', error);
            return [];
          }
        });
      },

      createUser: async (userData) => {
        try {
          const response = await apiClient.post('/users', userData);
          toast.success('User created successfully');
          return response.data;
        } catch (err) {
          toast.error('Failed to create user');
          throw err;
        }
      },

      updateUserRole: async (userId, newRole, secretPassword = null) => {
        try {
          const payload = { role: newRole };
          if (secretPassword) {
            payload.secretPassword = secretPassword;
          }
          await apiClient.put(`/users/${userId}`, payload);
          toast.success('User role updated successfully');
        } catch (err) {
          toast.error('Failed to update role');
          throw err;
        }
      },

      updateUser: async (userId, userData) => {
        try {
          const response = await apiClient.put(`/users/${userId}`, userData);
          toast.success('User updated successfully');
          return response.data;
        } catch (err) {
          toast.error('Failed to update user');
          throw err;
        }
      },

      deleteUser: async (userId) => {
        try {
          await apiClient.delete(`/users/${userId}`);
          toast.success('User deleted successfully');
        } catch (err) {
          toast.error('Failed to delete user');
          throw err;
        }
      }
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({ token: state.token, user: state.user })
    }
  )
);

export default useAuthStore;
