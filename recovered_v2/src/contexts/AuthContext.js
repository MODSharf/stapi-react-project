// src/contexts/AuthContext.js
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { login as apiLogin, logout as apiLogout, getCurrentUser } from '../services/apiService';
import { useTranslation } from 'react-i18next';

const AuthContext = createContext(null);

export const AuthProvider = ({ children, showToast }) => {
  const { t } = useTranslation();
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [userRoles, setUserRoles] = useState([]);
  const [userPermissions, setUserPermissions] = useState([]); // NEW: State for user permissions
  const [isManager, setIsManager] = useState(false);
  const [authToken, setAuthToken] = useState(localStorage.getItem('authToken'));
  const [refreshToken, setRefreshToken] = useState(localStorage.getItem('refreshToken'));

  const fetchUserData = useCallback(async (token) => {
    console.log('fetchUserData called with token:', token ? 'present' : 'absent');
    if (!token) {
      setLoadingAuth(false);
      console.log('No token provided to fetchUserData, setting loadingAuth to false.');
      return;
    }
    try {
      setLoadingAuth(true);
      const userData = await getCurrentUser(token);
      console.log('Successfully fetched user data:', userData);
      setUser(userData);
      setIsAuthenticated(true);
      setUserRoles(userData.roles || []);
      setUserPermissions(userData.user_permissions || []); // NEW: Set user permissions
      setIsManager(userData.roles && userData.roles.includes('manager'));
    } catch (error) {
      console.error("Failed to fetch user data:", error);
      console.log('Clearing auth tokens due to fetchUserData error.');
      // If token is invalid or expired, clear it
      localStorage.removeItem('authToken');
      localStorage.removeItem('refreshToken');
      setAuthToken(null);
      setRefreshToken(null);
      setUser(null);
      setIsAuthenticated(false);
      setUserRoles([]);
      setIsManager(false);
    } finally {
      setLoadingAuth(false);
      console.log('fetchUserData finished, setting loadingAuth to false.');
    }
  }, []); // Removed dependencies as token is now passed as an argument

  useEffect(() => {
    console.log('AuthContext useEffect triggered. authToken:', authToken ? 'present' : 'absent');
    if (authToken) {
        fetchUserData(authToken);
    } else {
        setLoadingAuth(false);
        console.log('No authToken, setting loadingAuth to false.');
    }
  }, [authToken, fetchUserData]);

  const login = useCallback(async (username, password) => {
    console.log('Attempting to log in with username:', username);
    setLoadingAuth(true);
    try {
      console.log('Calling apiLogin with username:', username);
      const data = await apiLogin(username, password);
      console.log('Login successful, received data:', data);
      localStorage.setItem('authToken', data.access);
      localStorage.setItem('refreshToken', data.refresh);
      console.log('Tokens stored in localStorage.');
      setAuthToken(data.access);
      setRefreshToken(data.refresh);
      console.log('Auth and refresh tokens set in state.');
      // Pass the new token directly to fetchUserData
      console.log('Calling fetchUserData after successful login.');
      await fetchUserData(data.access);
      showToast(t('login_success'), 'success');
      return data;
    } catch (error) {
      console.error('AuthContext login error:', error);
      console.log('Full error object:', JSON.stringify(error, null, 2));
      throw error;
    } finally {
      setLoadingAuth(false);
      console.log('Login process finished, setting loadingAuth to false.');
    }
  }, [fetchUserData, showToast, t]);

  const logout = useCallback(async () => {
    console.log('Logout initiated.');
    setLoadingAuth(true);
    try {
      if (refreshToken) { // Use refreshToken for logout
        console.log('Calling apiLogout with refreshToken.');
        await apiLogout(refreshToken);
        console.log('apiLogout successful.');
      }
      localStorage.removeItem('authToken');
      localStorage.removeItem('refreshToken');
      console.log('Tokens removed from localStorage.');
      setAuthToken(null);
      setRefreshToken(null);
      setUser(null);
      setIsAuthenticated(false);
      setUserRoles([]);
      setUserPermissions([]); // NEW: Clear user permissions on logout
      setIsManager(false);
    } catch (error) {
      console.error('AuthContext logout error:', error);
      console.log('Full error object during logout error:', JSON.stringify(error, null, 2));
      showToast(t('logout_failure'), 'error');
      // Even if logout API fails, clear local tokens for security
      localStorage.removeItem('authToken');
      localStorage.removeItem('refreshToken');
      setAuthToken(null);
      setRefreshToken(null);
      setUser(null);
      setIsAuthenticated(false);
      setUserRoles([]);
      setIsManager(false);
    } finally {
      setLoadingAuth(false);
      console.log('Logout process finished, setting loadingAuth to false.');
    }
  }, [refreshToken, showToast, t]);

  const contextValue = {
    isAuthenticated,
    user,
    userRoles,
    loadingAuth,
    login,
    logout,
    isManager,
    authToken, // Expose authToken
    userPermissions, // NEW: Expose user permissions
  };

  return (
    <AuthContext.Provider value={contextValue}>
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
