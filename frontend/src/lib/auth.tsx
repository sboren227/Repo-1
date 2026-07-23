import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';
import { apiFetch, clearToken } from './api';

export interface User {
  id: string;
  email: string;
  role: string;
  createdAt: string;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  primaryColor: string | null;
  webhookUrl: string | null;
}

export interface AuthState {
  user: User | null;
  tenant: Tenant | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<{ error?: string }>;
  signup: (
    email: string,
    password: string,
    tenantName: string,
    tenantSlug: string,
  ) => Promise<{ error?: string }>;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [loading, setLoading] = useState(true);

  // On mount, try to validate the stored token
  useEffect(() => {
    const token = localStorage.getItem('prequal_token');
    if (!token) {
      setLoading(false);
      return;
    }

    apiFetch<{ user: User; tenant: Tenant }>('/auth/me')
      .then((res) => {
        if (res.success && res.data) {
          setUser(res.data.user);
          setTenant(res.data.tenant);
        } else {
          clearToken();
        }
      })
      .catch(() => {
        clearToken();
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiFetch<{
      token: string;
      user: User;
      tenant: Tenant;
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    if (res.success && res.data) {
      localStorage.setItem('prequal_token', res.data.token);
      setUser(res.data.user);
      setTenant(res.data.tenant);
      return {};
    }

    return { error: res.error || 'Login failed' };
  }, []);

  const signup = useCallback(
    async (
      email: string,
      password: string,
      tenantName: string,
      tenantSlug: string,
    ) => {
      const res = await apiFetch<{
        token: string;
        user: User;
        tenant: Tenant;
      }>('/auth/signup', {
        method: 'POST',
        body: JSON.stringify({ email, password, tenantName, tenantSlug }),
      });

      if (res.success && res.data) {
        localStorage.setItem('prequal_token', res.data.token);
        setUser(res.data.user);
        setTenant(res.data.tenant);
        return {};
      }

      return { error: res.error || 'Signup failed' };
    },
    [],
  );

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
    setTenant(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, tenant, loading, login, signup, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}
