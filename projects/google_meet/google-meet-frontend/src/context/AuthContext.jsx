import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { authService } from '../services/authService.js';
import { clearStoredToken, getStoredToken, setStoredToken } from '../services/api.js';
import { disconnectSocket } from '../socket/socket.js';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(true);

  const restoreSession = useCallback(async () => {
    setLoading(true);
    try {
      const response = await authService.getCurrentUser();
      setUser(response.data?.user || null);
      setToken(getStoredToken());
    } catch {
      clearStoredToken();
      setUser(null);
      setToken(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  const login = useCallback(async (credentials) => {
    const response = await authService.login(credentials);
    const nextToken = response.data?.token || null;
    const nextUser = response.data?.user || null;
    setStoredToken(nextToken);
    setToken(nextToken);
    setUser(nextUser);
    return response;
  }, []);

  const register = useCallback(async (payload) => {
    const response = await authService.register(payload);
    const nextToken = response.data?.token || null;
    const nextUser = response.data?.user || null;
    setStoredToken(nextToken);
    setToken(nextToken);
    setUser(nextUser);
    return response;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // Proceed with local cleanup even if session already expired
    } finally {
      disconnectSocket();
      clearStoredToken();
      setToken(null);
      setUser(null);
    }
  }, []);

  const updateUser = useCallback((updatedUser) => {
    setUser(updatedUser);
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      updateUser,
      refreshUser: restoreSession
    }),
    [user, token, loading, login, register, logout, updateUser, restoreSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
