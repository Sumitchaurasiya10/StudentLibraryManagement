import React, { createContext, useContext, useState, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiClient, TOKEN_KEYS, setUnauthorizedCallback } from '../api/client';
import { initSocket, disconnectSocket } from '../utils/socket';

export interface MobileLoginCredentials {
  email: string;
  password: string;
  rememberMe?: boolean;
}

const EPHEMERAL_SESSION_KEY = 'studynest_ephemeral_session';

interface AuthContextType {
  sidebarOpen?: boolean; // backwards compatibility
  isAuthenticated: boolean;
  isLoading: boolean;
  user: any | null;
  login: (credentials: MobileLoginCredentials) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<any | null>(null);

  useEffect(() => {
    setUnauthorizedCallback(() => {
      setUser(null);
      setIsAuthenticated(false);
      disconnectSocket();
    });
    checkSession();
    return () => {
      setUnauthorizedCallback(() => {});
    };
  }, []);

  const checkSession = async () => {
    try {
      const isEphemeral = await AsyncStorage.getItem(EPHEMERAL_SESSION_KEY);
      if (isEphemeral === 'true') {
        await SecureStore.deleteItemAsync(TOKEN_KEYS.ACCESS_TOKEN);
        await SecureStore.deleteItemAsync(TOKEN_KEYS.REFRESH_TOKEN);
        await SecureStore.deleteItemAsync(TOKEN_KEYS.USER_PROFILE);
        await AsyncStorage.removeItem(EPHEMERAL_SESSION_KEY);
        return;
      }

      const accessToken = await SecureStore.getItemAsync(TOKEN_KEYS.ACCESS_TOKEN);
      const userProfile = await SecureStore.getItemAsync(TOKEN_KEYS.USER_PROFILE);

      if (accessToken && userProfile) {
        setUser(JSON.parse(userProfile));
        setIsAuthenticated(true);
        initSocket(accessToken);
      }
    } catch (e) {
      console.error('Failed to load local session:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (credentials: MobileLoginCredentials) => {
    try {
      setIsLoading(true);
      const rememberMe = credentials.rememberMe ?? true;
      const response = await apiClient.post('/auth/student/login', {
        email: credentials.email.trim(),
        password: credentials.password,
        rememberMe,
      });

      if (response.data && response.data.success) {
        const { accessToken, refreshToken, student } = response.data;

        await SecureStore.setItemAsync(TOKEN_KEYS.ACCESS_TOKEN, accessToken);
        if (rememberMe && refreshToken) {
          await SecureStore.setItemAsync(TOKEN_KEYS.REFRESH_TOKEN, refreshToken);
        } else {
          await SecureStore.deleteItemAsync(TOKEN_KEYS.REFRESH_TOKEN);
        }
        await SecureStore.setItemAsync(TOKEN_KEYS.USER_PROFILE, JSON.stringify(student));

        if (rememberMe) {
          await AsyncStorage.removeItem(EPHEMERAL_SESSION_KEY);
        } else {
          await AsyncStorage.setItem(EPHEMERAL_SESSION_KEY, 'true');
        }

        setUser(student);
        setIsAuthenticated(true);
        initSocket(accessToken);
      } else {
        throw new Error(response.data.message || 'Login failed');
      }
    } catch (e: any) {
      const errMsg =
        e.response?.data?.message ||
        e.response?.data?.errors?.[0]?.message ||
        e.message ||
        'Authentication failed';
      throw new Error(errMsg);
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      setIsLoading(true);

      await SecureStore.deleteItemAsync(TOKEN_KEYS.ACCESS_TOKEN);
      await SecureStore.deleteItemAsync(TOKEN_KEYS.REFRESH_TOKEN);
      await SecureStore.deleteItemAsync(TOKEN_KEYS.USER_PROFILE);
      await AsyncStorage.removeItem(EPHEMERAL_SESSION_KEY);
      await AsyncStorage.removeItem('studynest_active_session_timer_v1');

      setUser(null);
      setIsAuthenticated(false);
      disconnectSocket();
    } catch (e) {
      console.error('Error logging out:', e);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated, isLoading, user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
