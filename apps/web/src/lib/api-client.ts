import axios, { AxiosRequestConfig } from 'axios';

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

// In-flight GET request deduplication map to avoid firing identical concurrent queries
const pendingRequests = new Map<string, Promise<any>>();

// Helper to generate unique request key for deduplication (method + url + params + tenant)
function getRequestKey(url: string, config?: any): string {
  const params = config?.params ? JSON.stringify(config.params) : '';
  const tenant = config?.headers?.['X-Tenant-ID'] || getTenantSubdomain();
  return `GET:${url}:${params}:${tenant}`;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000, // 20s request timeout for slow / unstable internet connections
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

// Enable in-flight GET request deduplication to prevent duplicate network calls
const originalGet = apiClient.get.bind(apiClient);
apiClient.get = function <T = any, R = any, D = any>(
  url: string,
  config?: AxiosRequestConfig<D>
): Promise<R> {
  const skipDedup = (config as any)?.skipDedup || Boolean(config?.signal);
  if (skipDedup) {
    return originalGet(url, config);
  }

  const key = getRequestKey(url, config);

  if (pendingRequests.has(key)) {
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[Request Deduplication] Coalescing concurrent in-flight GET request: ${url}`);
    }
    return pendingRequests.get(key)!;
  }

  const promise = originalGet(url, config).finally(() => {
    pendingRequests.delete(key);
  });

  pendingRequests.set(key, promise);
  return promise as Promise<R>;
};

// Helper to safely read auth state across persistent (localStorage) and session (sessionStorage) modes
export const getAuthStorageItem = (key: string): string | null => {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(key) ?? sessionStorage.getItem(key);
};

export const clearAuthStorage = (): void => {
  if (typeof window === 'undefined') return;
  const keys = ['access_token', 'refresh_token', 'user_payload', 'tenant_id', 'tenant_subdomain', 'student_token', 'student_session'];
  for (const key of keys) {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  }
};

// Helper to extract tenant subdomain from window location
export const getTenantSubdomain = (): string => {
  if (typeof window === 'undefined') return 'demo';

  const hostname = window.location.hostname;
  
  // Local development cases (e.g. localhost, 127.0.0.1)
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    const stored = getAuthStorageItem('tenant_id') || getAuthStorageItem('tenant_subdomain');
    if (stored && stored !== 'undefined' && stored !== 'null' && stored.trim() !== '') {
      return stored;
    }
    return 'demo';
  }

  // Production: extract subdomain (e.g., tenant.studynest.app -> tenant)
  const parts = hostname.split('.');
  if (parts.length > 2 && parts[0] !== 'www') {
    return parts[0];
  }

  const stored = getAuthStorageItem('tenant_id') || getAuthStorageItem('tenant_subdomain');
  if (stored && stored !== 'undefined' && stored !== 'null' && stored.trim() !== '') {
    return stored;
  }
  return 'demo';
};

// Request Interceptor: inject tenant header, JWT, and network latency tracker
apiClient.interceptors.request.use(
  (config: any) => {
    // Record client request start timestamp for latency breakdown
    config._startTime = Date.now();

    // Inject X-Tenant-ID
    const tenantSubdomain = getTenantSubdomain();
    config.headers['X-Tenant-ID'] = tenantSubdomain;

    // Inject Access Token from active session storage
    const token = getAuthStorageItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: handle token refresh, network latency parsing, and retries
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
  (response) => {
    // Measure network latency vs backend server processing time
    if (process.env.NODE_ENV !== 'production' && typeof window !== 'undefined') {
      const config = response.config as any;
      if (config?._startTime) {
        const clientDuration = Date.now() - config._startTime;
        const serverTimingHeader = response.headers?.['server-timing'] || '';
        
        let serverTotal = 0;
        let dbTotal = 0;
        const totalMatch = serverTimingHeader.match(/total;dur=([0-9.]+)/);
        const dbMatch = serverTimingHeader.match(/db;dur=([0-9.]+)/);
        if (totalMatch) serverTotal = Math.round(parseFloat(totalMatch[1]));
        if (dbMatch) dbTotal = Math.round(parseFloat(dbMatch[1]));

        const networkLatency = Math.max(0, clientDuration - serverTotal);
        if (clientDuration > 1000) {
          console.info(
            `%c[Latency Diagnostics] ${config.method?.toUpperCase()} ${config.url}%c - Client Total: ${clientDuration}ms | Server: ${serverTotal}ms (DB: ${dbTotal}ms) | Estimated Network Round-Trip: ${networkLatency}ms`,
            'color: #9333EA; font-weight: bold;',
            'color: inherit;'
          );
        }
      }
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config as any;
    if (!originalRequest) return Promise.reject(error);

    // If request was canceled by AbortController, do NOT retry!
    const isCanceled = axios.isCancel(error) || error.code === 'ERR_CANCELED' || error.name === 'CanceledError' || Boolean(originalRequest?.signal?.aborted);
    if (isCanceled) {
      return Promise.reject(error);
    }

    // Enhanced User-Friendly Network Disconnection / Timeout Error Messaging
    if (typeof window !== 'undefined') {
      if (!window.navigator.onLine) {
        error.userFriendlyMessage = 'You appear to be offline. Please verify your internet connection.';
      } else if (error.code === 'ECONNABORTED' || error.message?.toLowerCase().includes('timeout')) {
        error.userFriendlyMessage = 'Connection timed out. The server or network is responding slowly. Please retry.';
      } else if (error.message === 'Network Error' || !error.response) {
        error.userFriendlyMessage = 'Network connection lost. Please check your internet connection.';
      }
    }

    // 1. Exponential Backoff Retry for Temporary Network / 503 Errors
    // CRITICAL SECURITY RULE: Only retry IDEMPOTENT requests (GET/HEAD/OPTIONS). Never retry POST/PUT/DELETE.
    const isIdempotent = ['GET', 'HEAD', 'OPTIONS'].includes((originalRequest.method || 'GET').toUpperCase());
    const isNetworkError = !error.response || error.code === 'ECONNABORTED' || error.response?.status === 503;
    const maxRetries = 3;
    originalRequest._retryCount = originalRequest._retryCount || 0;

    if (isIdempotent && isNetworkError && originalRequest._retryCount < maxRetries) {
      originalRequest._retryCount += 1;
      const delayMs = originalRequest._retryCount * 1000; // 1s, 2s, 3s
      if (process.env.NODE_ENV !== 'production') {
        console.warn(`[Network Retry] Retrying ${originalRequest.url} (Attempt ${originalRequest._retryCount}/${maxRetries} after ${delayMs}ms)...`);
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return apiClient(originalRequest);
    }

    // 2. Token Refresh on 401 Unauthorized
    const isAuthRequest =
      originalRequest?.url?.includes('/auth/login') ||
      originalRequest?.url?.includes('/auth/student/login') ||
      originalRequest?.url?.includes('/auth/refresh');

    if (error.response?.status === 401 && !originalRequest?._retry && !isAuthRequest) {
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
        const refreshToken = getAuthStorageItem('refresh_token');
        const res = await axios.post(
          `${API_BASE_URL}/auth/refresh`,
          refreshToken ? { refreshToken } : {},
          {
            withCredentials: true,
            headers: {
              'X-Tenant-ID': getTenantSubdomain(),
            },
          }
        );

        const newAccessToken = res.data.accessToken;
        if (typeof window !== 'undefined') {
          const targetStorage = localStorage.getItem('access_token') !== null ? localStorage : sessionStorage;
          targetStorage.setItem('access_token', newAccessToken);
        }

        apiClient.defaults.headers.common.Authorization = `Bearer ${newAccessToken}`;
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;

        processQueue(null, newAccessToken);
        isRefreshing = false;

        return apiClient(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        isRefreshing = false;
        
        if (typeof window !== 'undefined') {
          clearAuthStorage();
          const isStudentPath = window.location.pathname.startsWith('/student');
          window.location.href = isStudentPath ? '/student/login' : '/login';
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;
