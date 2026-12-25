import { apiUrl, orgPath } from '../utils/orgScope';
import { getSessionEpoch } from '../utils/sessionScope';
import axios from 'axios';
import useAuthStore from '../store/authStore';

// Use environment variable for API URL, fallback based on environment
const API_BASE_URL = apiUrl;

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  // Allows a sleeping service time to wake, while preventing indefinite requests.
  timeout: 75000,
});

function getOrCreateDeviceId() {
  try {
    let deviceId = localStorage.getItem('cf_device_id');
    if (!deviceId) {
      deviceId = 'dev_' + Math.random().toString(36).substring(2, 12) + '_' + Date.now().toString(36);
      localStorage.setItem('cf_device_id', deviceId);
    }
    return deviceId;
  } catch {
    return 'browser_default_device';
  }
}

apiClient.interceptors.request.use(
  (config) => {
    config._sessionEpoch = getSessionEpoch();
    config.headers['X-Device-Id'] = getOrCreateDeviceId();
    const token = useAuthStore.getState().token;
    if (token && !config.headers['Authorization']) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => {
    if (response.config._sessionEpoch !== getSessionEpoch()) return Promise.reject(new axios.CanceledError('Session changed'));
    return response;
  },
  (error) => {
    if (error.config?._sessionEpoch !== undefined && error.config._sessionEpoch !== getSessionEpoch()) return Promise.reject(new axios.CanceledError('Session changed'));
    // Silently handle 404 errors for requests marked as silent
    if (error.response?.status === 404 && error.config?.headers?.['X-Silent-404']) {
      // Create a custom error that won't be logged by the browser
      const silentError = new Error('Customer not found');
      silentError.response = error.response;
      silentError.config = error.config;
      return Promise.reject(silentError);
    }
    
    if (error.response?.status === 401 && error.response?.data?.error === 'Invalid token') {
      // Token is invalid, user might have been deleted
      const normalToken = useAuthStore.getState().token;
      if (!normalToken || error.config?.headers?.Authorization !== `Bearer ${normalToken}`) return Promise.reject(error);
      const { logout } = useAuthStore.getState();
      logout();
      window.location.href = orgPath('/login');
    }
    return Promise.reject(error);
  }
);

export default apiClient;
