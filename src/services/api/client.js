import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import APP_CONFIG from '../../constants/config';

export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'oshud_access_token',
  REFRESH_TOKEN: 'oshud_refresh_token',
  SESSION_ID: 'oshud_session_id',
  USER: 'oshud_wala_user',
};

// Safe SecureStore accessor with web fallback
export const storage = {
  async getItem(key) {
    try {
      if (Platform.OS === 'web') {
        return localStorage.getItem(key);
      }
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },
  async setItem(key, value) {
    try {
      if (Platform.OS === 'web') {
        localStorage.setItem(key, value);
        return;
      }
      await SecureStore.setItemAsync(key, value);
    } catch (e) {
      console.warn(`SecureStore write error for key ${key}:`, e);
    }
  },
  async removeItem(key) {
    try {
      if (Platform.OS === 'web') {
        localStorage.removeItem(key);
        return;
      }
      await SecureStore.deleteItemAsync(key);
    } catch (e) {
      console.warn(`SecureStore remove error for key ${key}:`, e);
    }
  },
  async clearSession() {
    await this.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
    await this.removeItem('oshud_wala_auth_token'); // legacy compatibility
    await this.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    await this.removeItem(STORAGE_KEYS.SESSION_ID);
    await this.removeItem(STORAGE_KEYS.USER);
  },
};

// Global session listener
const sessionListeners = new Set();
export const subscribeToSessionExpiry = (listener) => {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
};

const notifySessionExpiry = () => {
  sessionListeners.forEach((listener) => {
    try {
      listener();
    } catch (err) {
      console.warn('Session expiry listener error:', err);
    }
  });
};

// Create Centralized Axios Instance
export const apiClient = axios.create({
  baseURL: APP_CONFIG.API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// Request interceptor: attach Bearer JWT
apiClient.interceptors.request.use(
  async (config) => {
    const token =
      (await storage.getItem(STORAGE_KEYS.ACCESS_TOKEN)) ||
      (await storage.getItem('oshud_wala_auth_token'));
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Concurrency queue for token refresh
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Response interceptor: handle 401 unauthorized & refresh token rotation
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    const normalizedError = {
      status: error.response?.status || 500,
      message:
        error.response?.data?.message ||
        (Array.isArray(error.response?.data?.errors) && error.response.data.errors[0]?.message) ||
        error.message ||
        'An unexpected network error occurred.',
      data: error.response?.data,
      isNetworkError: !error.response,
    };

    if (
      error.response?.status !== 401 ||
      originalRequest?._retry ||
      originalRequest?.url?.includes('/auth/refresh') ||
      originalRequest?.url?.includes('/auth/login') ||
      originalRequest?.url?.includes('/auth/send-otp') ||
      originalRequest?.url?.includes('/auth/login-otp') ||
      originalRequest?.url?.includes('/auth/register-otp')
    ) {
      return Promise.reject(normalizedError);
    }

    const refreshToken = await storage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
    const sessionId = await storage.getItem(STORAGE_KEYS.SESSION_ID);

    if (!refreshToken || !sessionId) {
      await storage.clearSession();
      notifySessionExpiry();
      return Promise.reject(normalizedError);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      })
        .then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return apiClient(originalRequest);
        })
        .catch((err) => Promise.reject(err));
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      const refreshResponse = await axios.post(
        `${APP_CONFIG.API_BASE_URL}/auth/refresh`,
        { refreshToken, sessionId },
        { headers: { 'Content-Type': 'application/json' } }
      );

      const refreshData = refreshResponse.data?.data || refreshResponse.data;
      const newAccessToken = refreshData?.accessToken;
      const newRefreshToken = refreshData?.refreshToken || refreshToken;
      const newSessionId = refreshData?.sessionId || sessionId;

      if (!newAccessToken) {
        throw new Error('Invalid token refresh response from server');
      }

      await storage.setItem(STORAGE_KEYS.ACCESS_TOKEN, newAccessToken);
      await storage.setItem('oshud_wala_auth_token', newAccessToken);
      await storage.setItem(STORAGE_KEYS.REFRESH_TOKEN, newRefreshToken);
      await storage.setItem(STORAGE_KEYS.SESSION_ID, newSessionId);

      apiClient.defaults.headers.common.Authorization = `Bearer ${newAccessToken}`;
      processQueue(null, newAccessToken);

      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
      return apiClient(originalRequest);
    } catch (refreshErr) {
      processQueue(refreshErr, null);
      await storage.clearSession();
      notifySessionExpiry();
      return Promise.reject({
        status: 401,
        message: 'Your session has expired. Please sign in again.',
        isExpired: true,
      });
    } finally {
      isRefreshing = false;
    }
  }
);

export const TOKEN_KEY = STORAGE_KEYS.ACCESS_TOKEN;
export default apiClient;
