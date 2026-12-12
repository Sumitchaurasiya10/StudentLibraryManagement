'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiClient, getTenantSubdomain, getAuthStorageItem, clearAuthStorage, API_BASE_URL } from '../lib/api-client';

// 1. Setup React Query Client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

// 2. Auth Context Definition
interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  permissions: string[];
  branchId?: string | null;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  tenantSubdomain: string;
  login: (email: string, password: string, rememberMe?: boolean, portal?: 'management' | 'platform') => Promise<User>;
  logout: () => void;
  hasPermission: (permission: string) => boolean;
  refreshUserSession?: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_PUBLIC_ROUTES = new Set([
  '/login',
  '/student/login',
  '/platform/login',
  '/reset-password',
]);

const parseJwtExp = (jwtToken: string): number | null => {
  try {
    const base64Url = jwtToken.split('.')[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const decoded = JSON.parse(jsonPayload);
    return decoded.exp ? decoded.exp * 1000 : null;
  } catch {
    return null;
  }
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [tenantSubdomain, setTenantSubdomain] = useState<string>('demo');

  useEffect(() => {
    // Read subdomain and active session state on mount
    const subdomain = getTenantSubdomain();
    setTenantSubdomain(subdomain);
    localStorage.setItem('tenant_subdomain', subdomain);

    const savedUser = getAuthStorageItem('user_payload');
    const token = getAuthStorageItem('access_token');

    if (savedUser && token) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (err) {
        clearAuthStorage();
        setUser(null);
      }
    }
    setLoading(false);

    // Manage Service Worker for Dev vs Production
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      if (process.env.NODE_ENV !== 'production') {
        // Automatically unregister active service workers in development to prevent HMR and caching loops
        navigator.serviceWorker.getRegistrations().then((registrations) => {
          for (const registration of registrations) {
            registration.unregister().then(() => {
              console.log('Stale service worker unregistered for dev environment.');
            });
          }
        });
      } else {
        // Register PWA Service Worker in production
        window.addEventListener('load', () => {
          navigator.serviceWorker.register('/sw.js').then(
            (reg) => console.log('ServiceWorker registered with scope: ', reg.scope),
            (err) => console.warn('ServiceWorker registration failed: ', err)
          );
        });
      }
    }
  }, []);

  // Proactive Silent Token Renewal (eliminates 401 error bursts)
  useEffect(() => {
    if (!user) return;

    let isMounted = true;

    const clearStaleSession = () => {
      clearAuthStorage();
      delete apiClient.defaults.headers.common.Authorization;
      if (isMounted) {
        setUser(null);
      }
    };

    const checkAndRefreshToken = async () => {
      const token = getAuthStorageItem('access_token');
      const refreshToken = getAuthStorageItem('refresh_token');
      if (!token) {
        clearStaleSession();
        return;
      }

      const expMs = parseJwtExp(token);
      if (!expMs) return;

      const timeRemaining = expMs - Date.now();
      const isPublicAuthPage =
        typeof window !== 'undefined' && AUTH_PUBLIC_ROUTES.has(window.location.pathname);

      // Avoid firing a doomed refresh request on public login/reset pages when the access token is already expired
      if (isPublicAuthPage && timeRemaining <= 0) {
        clearStaleSession();
        return;
      }

      // If token expires in less than 3 minutes, silently renew before expiry
      if (timeRemaining < 3 * 60 * 1000) {
        try {
          const res = await axios.post(
            `${API_BASE_URL}/auth/refresh`,
            refreshToken ? { refreshToken } : {},
            {
              withCredentials: true,
              headers: {
                'X-Tenant-ID': getTenantSubdomain(),
              }
            }
          );
          if (res.data?.accessToken) {
            const targetStorage = localStorage.getItem('access_token') !== null ? localStorage : sessionStorage;
            targetStorage.setItem('access_token', res.data.accessToken);
            apiClient.defaults.headers.common.Authorization = `Bearer ${res.data.accessToken}`;
          }
        } catch (err) {
          const status = axios.isAxiosError(err) ? err.response?.status : undefined;
          if (status === 401 || status === 403) {
            clearStaleSession();
          }
        }
      }
    };

    checkAndRefreshToken();
    const interval = setInterval(checkAndRefreshToken, 60 * 1000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [user]);

  const login = async (
    email: string,
    password: string,
    rememberMe: boolean = true,
    portal: 'management' | 'platform' = 'management'
  ): Promise<User> => {
    setLoading(true);
    try {
      const response = await apiClient.post('/auth/login', { email, password, rememberMe, portal });
      const { accessToken, refreshToken, user: userPayload } = response.data;

      clearAuthStorage();
      const targetStorage = rememberMe ? localStorage : sessionStorage;

      targetStorage.setItem('access_token', accessToken);
      if (rememberMe && refreshToken) {
        targetStorage.setItem('refresh_token', refreshToken);
      }
      targetStorage.setItem('user_payload', JSON.stringify(userPayload));

      if (userPayload.tenantId) {
        targetStorage.setItem('tenant_id', userPayload.tenantId);
      }
      if (userPayload.tenantSubdomain) {
        targetStorage.setItem('tenant_subdomain', userPayload.tenantSubdomain);
        setTenantSubdomain(userPayload.tenantSubdomain);
      }

      setUser(userPayload);
      return userPayload;
    } catch (error) {
      clearAuthStorage();
      setUser(null);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    const refreshToken = getAuthStorageItem('refresh_token');
    apiClient.post('/auth/logout', refreshToken ? { refreshToken } : {}).catch(() => {});
    clearAuthStorage();
    setUser(null);
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  };

  const hasPermission = (permission: string): boolean => {
    if (!user || !Array.isArray(user.permissions)) return false;
    return user.permissions.includes('admin:all') || user.permissions.includes(permission);
  };

  const refreshUserSession = async () => {
    try {
      const res = await apiClient.get('/auth/profile');
      if (res.data.success) {
        const profile = res.data.profile;
        const savedUserStr = getAuthStorageItem('user_payload');
        if (savedUserStr) {
          const savedUser = JSON.parse(savedUserStr);
          const updatedUser = {
            ...savedUser,
            name: profile.name,
            email: profile.email
          };
          const targetStorage = localStorage.getItem('user_payload') !== null ? localStorage : sessionStorage;
          targetStorage.setItem('user_payload', JSON.stringify(updatedUser));
          setUser(updatedUser);
        }
      }
    } catch (err) {
      console.error('Failed to refresh user session payload:', err);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, tenantSubdomain, login, logout, hasPermission, refreshUserSession }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

// 3. Theme Context Definition
interface ThemeContextType {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');

  const applyThemeClass = React.useCallback((nextTheme: 'light' | 'dark') => {
    const root = document.documentElement;
    root.classList.remove('light', 'dark', 'theme-transitioning');
    root.classList.add(nextTheme);
    root.style.colorScheme = nextTheme;
  }, []);

  useEffect(() => {
    const syncTimer = setTimeout(() => {
      try {
        const savedTheme = localStorage.getItem('theme') as 'light' | 'dark' | null;
        const resolved: 'light' | 'dark' = savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : 'dark';
        setTheme(resolved);
        applyThemeClass(resolved);
      } catch {
        applyThemeClass('dark');
      }
    }, 0);

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'theme' && (e.newValue === 'light' || e.newValue === 'dark')) {
        setTheme(e.newValue);
        applyThemeClass(e.newValue);
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      clearTimeout(syncTimer);
      window.removeEventListener('storage', handleStorage);
    };
  }, [applyThemeClass]);

  const toggleTheme = () => {
    const nextTheme: 'light' | 'dark' = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    try {
      localStorage.setItem('theme', nextTheme);
    } catch {
      // Ignore storage errors
    }
    applyThemeClass(nextTheme);
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

import { NotificationProvider, useNotifications } from './providers/NotificationContext';

export { NotificationProvider, useNotifications };

// 4. Combined Providers wrapper
export const Providers: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <NotificationProvider>
            {children}
          </NotificationProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
};
