'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiClient, getTenantSubdomain } from '../lib/api-client';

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
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  hasPermission: (permission: string) => boolean;
  refreshUserSession?: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [tenantSubdomain, setTenantSubdomain] = useState<string>('demo');

  useEffect(() => {
    // Read subdomain and local user state on mount
    const subdomain = getTenantSubdomain();
    setTenantSubdomain(subdomain);
    localStorage.setItem('tenant_subdomain', subdomain);

    const savedUser = localStorage.getItem('user_payload');
    const token = localStorage.getItem('access_token');

    if (savedUser && token) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (err) {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('user_payload');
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

  const login = async (email: string, password: string) => {
    setLoading(true);
    try {
      const response = await apiClient.post('/auth/login', { email, password });
      const { accessToken, refreshToken, user: userPayload } = response.data;

      localStorage.setItem('access_token', accessToken);
      localStorage.setItem('refresh_token', refreshToken);
      localStorage.setItem('user_payload', JSON.stringify(userPayload));

      setUser(userPayload);
    } catch (error) {
      logout();
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user_payload');
    setUser(null);
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  };

  const hasPermission = (permission: string): boolean => {
    if (!user) return false;
    return user.permissions.includes('admin:all') || user.permissions.includes(permission);
  };

  const refreshUserSession = async () => {
    try {
      const res = await apiClient.get('/auth/profile');
      if (res.data.success) {
        const profile = res.data.profile;
        const savedUserStr = localStorage.getItem('user_payload');
        if (savedUserStr) {
          const savedUser = JSON.parse(savedUserStr);
          const updatedUser = {
            ...savedUser,
            name: profile.name,
            email: profile.email
          };
          localStorage.setItem('user_payload', JSON.stringify(updatedUser));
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
  const [theme, setTheme] = useState<'light' | 'dark'>('dark'); // Default to dark since system is dark by default

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') as 'light' | 'dark' | null;
    if (savedTheme) {
      setTheme(savedTheme);
      document.documentElement.classList.remove('light', 'dark');
      document.documentElement.classList.add(savedTheme);
    } else {
      setTheme('dark');
      document.documentElement.classList.remove('light', 'dark');
      document.documentElement.classList.add('dark');
    }
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    localStorage.setItem('theme', nextTheme);
    document.documentElement.classList.remove('light', 'dark');
    document.documentElement.classList.add(nextTheme);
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
