import React, { createContext, useContext, useState, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';
import { apiClient, TOKEN_KEYS, setUnauthorizedCallback } from '../api/client';
import { StudentLoginRequest } from 'shared-contract';
import { initSocket, disconnectSocket } from '../utils/socket';

interface AuthContextType {
  sidebarOpen?: boolean; // backwards compatibility
  isAuthenticated: boolean;
  isLoading: boolean;
  user: any | null;
  login: (credentials: StudentLoginRequest) => Promise<void>;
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

  const login = async (credentials: StudentLoginRequest) => {
    console.log('AuthContext login started. Credentials:', credentials);
    try {
      setIsLoading(true);
      console.log('Sending API post request to /auth/student/login...');
      const response = await apiClient.post('/auth/student/login', credentials);
      console.log('API post response received:', response.status, response.data);
      
      if (response.data && response.data.success) {
        const { accessToken, refreshToken, student } = response.data;
        console.log('Login success! Saving tokens to SecureStore...');
        
        await SecureStore.setItemAsync(TOKEN_KEYS.ACCESS_TOKEN, accessToken);
        await SecureStore.setItemAsync(TOKEN_KEYS.REFRESH_TOKEN, refreshToken);
        await SecureStore.setItemAsync(TOKEN_KEYS.USER_PROFILE, JSON.stringify(student));
        
        console.log('Tokens saved. Setting state...');
        setUser(student);
        setIsAuthenticated(true);
        initSocket(accessToken);
      } else {
        console.log('Response succeeded but success was false:', response.data);
        throw new Error(response.data.message || 'Login failed');
      }
    } catch (e: any) {
      console.error('API login failed. Error details:', e);
      const errMsg = e.response?.data?.message || e.message || 'Authentication failed';
      throw new Error(errMsg);
    } finally {
      console.log('AuthContext login finished. Setting isLoading to false...');
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      setIsLoading(true);
      
      await SecureStore.deleteItemAsync(TOKEN_KEYS.ACCESS_TOKEN);
      await SecureStore.deleteItemAsync(TOKEN_KEYS.REFRESH_TOKEN);
      await SecureStore.deleteItemAsync(TOKEN_KEYS.USER_PROFILE);
      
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
