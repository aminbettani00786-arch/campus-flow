import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  api,
  clearStoredSession,
  getStoredToken,
  getStoredUser,
  registerUnauthorizedHandler,
  setStoredSession,
} from '../api/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(() => getStoredUser());
  const [registrationSlot, setRegistrationSlot] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));

  const logout = useCallback(() => {
    clearStoredSession();
    setToken('');
    setUser(null);
    setRegistrationSlot(null);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(logout);
    return () => registerUnauthorizedHandler(null);
  }, [logout]);

  const refreshMe = useCallback(async () => {
    const activeToken = getStoredToken();
    if (!activeToken) {
      setLoading(false);
      return null;
    }
    try {
      const me = await api.get('/api/auth/me');
      const { registrationSlot: slot, ...userFields } = me;
      setUser(userFields);
      setRegistrationSlot(slot || null);
      setStoredSession(activeToken, userFields);
      return me;
    } catch {
      logout();
      return null;
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = useCallback(async (identifier, password) => {
    const data = await api.post('/api/auth/login', { identifier, password }, { skipAuth: true });
    setStoredSession(data.token, data.user);
    setToken(data.token);
    setUser(data.user);
    setLoading(false);
    // Fetch /api/auth/me in background for registrationSlot
    try {
      const me = await api.get('/api/auth/me');
      setRegistrationSlot(me.registrationSlot || null);
    } catch {
      setRegistrationSlot(null);
    }
    return data.user;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        registrationSlot,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        logout,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
