import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';

const getDynamicApiUrl = (): string => {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }

  // Automatically detect Metro bundler host IP address from Expo Constants
  const hostUri = Constants.expoConfig?.hostUri || Constants.manifest2?.extra?.expoGo?.debuggerHost;
  if (hostUri) {
    const hostIp = hostUri.split(':')[0];
    return `http://${hostIp}:5000/api/v1`;
  }

  // Fallback IP if running outside Metro host context
  return 'http://10.12.1.63:5000/api/v1';
};

export const API_URL = getDynamicApiUrl();

// Global callback triggered on unauthorized session failure
export let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedCallback = (callback: () => void) => {
  onUnauthorized = callback;
};

export const apiClient = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    'X-Tenant-ID': 'demo',
  },
});

// Helper keys for secure storage
export const TOKEN_KEYS = {
  ACCESS_TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
  USER_PROFILE: 'user_profile',
};

// Queue to hold requests while refreshing token
let isRefreshing = false;
let failedQueue: any[] = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Add request interceptor to attach access token & tenant context
apiClient.interceptors.request.use(
  async (config) => {
    try {
      const token = await SecureStore.getItemAsync(TOKEN_KEYS.ACCESS_TOKEN);
      const userProfile = await SecureStore.getItemAsync(TOKEN_KEYS.USER_PROFILE);
      
      if (userProfile && config.headers) {
        const parsed = JSON.parse(userProfile);
        if (parsed.tenantSubdomain) {
          config.headers['X-Tenant-ID'] = parsed.tenantSubdomain;
        } else if (parsed.tenantId) {
          config.headers['X-Tenant-ID'] = parsed.tenantId;
        }
      }

      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (e) {
      console.error('Failed to retrieve access token:', e);
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Add response interceptor to handle token refresh
apiClient.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // Avoid infinite loop if auth requests fail or request lacks configuration
    if (!originalRequest || originalRequest._retry || originalRequest.url?.includes('/auth/student/login')) {
      if (error.response?.status === 401 && !originalRequest.url?.includes('/auth/student/login')) {
        if (onUnauthorized) {
          onUnauthorized();
        }
      }
      return Promise.reject(error);
    }

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return apiClient(originalRequest);
          })
          .catch((err) => {
            return Promise.reject(err);
          });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshToken = await SecureStore.getItemAsync(TOKEN_KEYS.REFRESH_TOKEN);
        if (!refreshToken) {
          throw new Error('No refresh token found');
        }

        // Call the refresh endpoint
        const res = await axios.post(
          `${API_URL}/auth/refresh`,
          { refreshToken },
          { headers: { 'X-Tenant-ID': 'demo' } }
        );
        
        if (res.data && res.data.accessToken) {
          const newAccessToken = res.data.accessToken;
          await SecureStore.setItemAsync(TOKEN_KEYS.ACCESS_TOKEN, newAccessToken);
          
          apiClient.defaults.headers.common['Authorization'] = `Bearer ${newAccessToken}`;
          originalRequest.headers['Authorization'] = `Bearer ${newAccessToken}`;
          
          processQueue(null, newAccessToken);
          isRefreshing = false;
          
          return apiClient(originalRequest);
        } else {
          throw new Error('Token refresh response did not contain access token');
        }
      } catch (refreshError) {
        processQueue(refreshError, null);
        isRefreshing = false;
        
        // Purge tokens and broadcast a custom event or reject so AuthProvider handles it
        await SecureStore.deleteItemAsync(TOKEN_KEYS.ACCESS_TOKEN);
        await SecureStore.deleteItemAsync(TOKEN_KEYS.REFRESH_TOKEN);
        await SecureStore.deleteItemAsync(TOKEN_KEYS.USER_PROFILE);
        
        if (onUnauthorized) {
          onUnauthorized();
        }
        
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);
export default apiClient;
