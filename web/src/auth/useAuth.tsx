// auth-pack reference: React hook over the auth contract.
// Imports types generated from contracts/auth.yaml — never hand-write field names.

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  User,
} from '../generated/auth-types';

const ACCESS_KEY = 'auth.access';
const REFRESH_KEY = 'auth.refresh';
const ACCESS_EXP_KEY = 'auth.accessExp';

type AuthState = {
  user: User | null;
  loading: boolean;
};

type AuthContextValue = AuthState & {
  login(req: LoginRequest): Promise<void>;
  register(req: RegisterRequest): Promise<void>;
  logout(): Promise<void>;
  authedFetch: typeof fetch;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ apiBase, children }: { apiBase: string; children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: null, loading: true });

  const persist = (r: AuthResponse) => {
    localStorage.setItem(ACCESS_KEY, r.accessToken);
    localStorage.setItem(REFRESH_KEY, r.refreshToken);
    localStorage.setItem(ACCESS_EXP_KEY, r.accessTokenExpiresAt);
    setState({ user: r.user, loading: false });
  };

  const clear = () => {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(ACCESS_EXP_KEY);
    setState({ user: null, loading: false });
  };

  const refreshIfNeeded = useCallback(async (): Promise<string | null> => {
    const access = localStorage.getItem(ACCESS_KEY);
    const refresh = localStorage.getItem(REFRESH_KEY);
    const expIso = localStorage.getItem(ACCESS_EXP_KEY);
    if (!access || !refresh || !expIso) return null;
    const exp = new Date(expIso).getTime();
    if (Date.now() < exp - 30_000) return access;

    const res = await fetch(`${apiBase}/auth/refresh`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refreshToken: refresh }),
    });
    if (!res.ok) {
      clear();
      return null;
    }
    const body = (await res.json()) as AuthResponse;
    persist(body);
    return body.accessToken;
  }, [apiBase]);

  const authedFetch = useCallback<typeof fetch>(
    async (input, init) => {
      const token = await refreshIfNeeded();
      const headers = new Headers(init?.headers);
      if (token) headers.set('authorization', `Bearer ${token}`);
      return fetch(input, { ...init, headers });
    },
    [refreshIfNeeded],
  );

  useEffect(() => {
    (async () => {
      const token = await refreshIfNeeded();
      if (!token) {
        setState({ user: null, loading: false });
        return;
      }
      const res = await fetch(`${apiBase}/auth/me`, {
        headers: { authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        clear();
        return;
      }
      setState({ user: (await res.json()) as User, loading: false });
    })();
  }, [apiBase, refreshIfNeeded]);

  const login = useCallback(
    async (req: LoginRequest) => {
      const res = await fetch(`${apiBase}/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(req),
      });
      if (!res.ok) throw new Error('invalid_credentials');
      persist((await res.json()) as AuthResponse);
    },
    [apiBase],
  );

  const register = useCallback(
    async (req: RegisterRequest) => {
      const res = await fetch(`${apiBase}/auth/register`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(req),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? 'register_failed');
      }
      persist((await res.json()) as AuthResponse);
    },
    [apiBase],
  );

  const logout = useCallback(async () => {
    const refresh = localStorage.getItem(REFRESH_KEY);
    const token = await refreshIfNeeded();
    if (token && refresh) {
      await fetch(`${apiBase}/auth/logout`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ refreshToken: refresh }),
      }).catch(() => {});
    }
    clear();
  }, [apiBase, refreshIfNeeded]);

  const value = useMemo<AuthContextValue>(
    () => ({ ...state, login, register, logout, authedFetch }),
    [state, login, register, logout, authedFetch],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>');
  return ctx;
}
