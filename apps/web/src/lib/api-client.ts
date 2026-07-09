import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

// Helper to extract tenant subdomain from window location
export const getTenantSubdomain = (): string => {
  if (typeof window === 'undefined') return 'demo';

  const hostname = window.location.hostname;
  
  // Local development cases (e.g. localhost, 127.0.0.1)
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    // Check localStorage fallback or query param, default to 'demo'
    return localStorage.getItem('tenant_subdomain') || 'demo';
  }

  // Production: extract subdomain (e.g., tenant.librarysaas.com -> tenant)
  const parts = hostname.split('.');
  if (parts.length > 2) {
    return parts[0];
  }

  return 'demo';
};

// Request Interceptor: inject tenant header and JWT
apiClient.interceptors.request.use(
  (config) => {
    // Inject X-Tenant-ID
    const tenantSubdomain = getTenantSubdomain();
    config.headers['X-Tenant-ID'] = tenantSubdomain;

    // Inject Access Token from localStorage (if exists)
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: handle token refresh on 401
let isRefreshing = false;
let failedQueue: any[] = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (token) {
      prom.resolve(token);
    } else {
      prom.reject(error);
    }
  });
  failedQueue = [];
};

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Check if error is 401 Unauthorized and not already retrying
    if (error.response?.status === 401 && !originalRequest._retry && originalRequest.url !== '/auth/login') {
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
        const refreshToken = localStorage.getItem('refresh_token');
        
        // Post refresh request to auth
        const res = await axios.post(`${API_BASE_URL}/auth/refresh`, {
          refreshToken,
        }, {
          headers: {
            'X-Tenant-ID': getTenantSubdomain(),
          }
        });

        const newAccessToken = res.data.accessToken;
        localStorage.setItem('access_token', newAccessToken);

        apiClient.defaults.headers.common.Authorization = `Bearer ${newAccessToken}`;
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;

        processQueue(null, newAccessToken);
        isRefreshing = false;

        return apiClient(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        isRefreshing = false;
        
        // Clear auth cache and redirect to login if refresh fails
        if (typeof window !== 'undefined') {
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
          localStorage.removeItem('user_payload');
          const isStudentPath = window.location.pathname.startsWith('/student');
          window.location.href = isStudentPath ? '/student/login' : '/login';
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);
