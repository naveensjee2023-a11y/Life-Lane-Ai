import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, getStoredUser, getToken, setStoredUser, setToken } from '../lib/api';
import type { LoginResponse, User } from '../types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  checking: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const initialToken = getToken();
  const [token, setTokenState] = useState<string | null>(initialToken);
  const [user, setUser] = useState<User | null>(getStoredUser<User>());
  const [checking, setChecking] = useState(Boolean(initialToken));

  const logout = useCallback(() => {
    setToken(null);
    setStoredUser(null);
    setUser(null);
    setTokenState(null);
    window.location.assign('/login');
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => logout();
    window.addEventListener('lifelane:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('lifelane:unauthorized', handleUnauthorized);
  }, [logout]);

  useEffect(() => {
    if (!token) {
      setChecking(false);
      return;
    }
    let active = true;
    api<User>('/auth/me')
      .then((freshUser) => {
        if (!active) return;
        setUser(freshUser);
        setStoredUser(freshUser);
      })
      .catch(() => {
        if (active) logout();
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [token, logout]);

  const login = useCallback(async (email: string, password: string) => {
    const response = await api<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setToken(response.access_token);
    setTokenState(response.access_token);
    setStoredUser(response.user);
    setUser(response.user);
    return response.user;
  }, []);

  const value = useMemo(
    () => ({ user, token, checking, login, logout }),
    [user, token, checking, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
