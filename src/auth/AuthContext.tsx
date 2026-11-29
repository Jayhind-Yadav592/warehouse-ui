import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import {
  ApiClient,
  ApiError,
  apiClient,
  authApi,
  createDomainApis,
  dashboardApi,
  healthApi,
  locationsApi,
  movementsApi,
  operationsApi,
  palletsApi,
  shuttleApi,
  usersApi,
} from '../api/client';
import type { AuthUser, LoginResponse } from '../types/api';

export type DomainApis = ReturnType<typeof createDomainApis>;

const SINGLETON_APIS: DomainApis = {
  authApi,
  locationsApi,
  palletsApi,
  shuttleApi,
  movementsApi,
  operationsApi,
  dashboardApi,
  usersApi,
  healthApi,
};

export const AUTH_TOKEN_STORAGE_KEY = 'wareflow_auth_token';
export const DEFAULT_COLD_START_DELAY_MS = 3000;

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'error';

export interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  token: string | null;
  client: ApiClient;
  apis: DomainApis;
  isAuthenticated: boolean;
  isLoading: boolean;
  isColdStartSlow: boolean;
  hydrationError: string | null;
  sessionNotice: string | null;
  login: (username: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  retryHydration: () => void;
  clearSessionNotice: () => void;
  resetInvalidSession: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function readStoredToken(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    return raw && raw.trim() ? raw : null;
  } catch {
    return null;
  }
}

export function writeStoredToken(token: string): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage write failure in restricted contexts; in-memory token remains active.
  }
}

export function removeStoredToken(): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage removal failure in restricted contexts.
  }
}

export interface AuthProviderProps {
  children: ReactNode;
  client?: ApiClient;
  authService?: {
    login: (payload: { username: string; password: string }, signal?: AbortSignal) => Promise<LoginResponse>;
    me: (signal?: AbortSignal) => Promise<AuthUser>;
    logout: (signal?: AbortSignal) => Promise<{ detail: string }>;
  };
  coldStartDelayMs?: number;
}

export function AuthProvider({
  children,
  client = apiClient,
  authService = authApi,
  coldStartDelayMs = DEFAULT_COLD_START_DELAY_MS,
}: AuthProviderProps) {
  const initialToken = readStoredToken();
  const tokenRef = useRef<string | null>(initialToken);
  const hydrationAbortRef = useRef<AbortController | null>(null);
  const providerBoundRef = useRef<ApiClient | null>(null);

  if (providerBoundRef.current !== client) {
    client.setTokenProvider(() => tokenRef.current);
    providerBoundRef.current = client;
  }

  const [token, setToken] = useState<string | null>(initialToken);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>(
    initialToken ? 'loading' : 'unauthenticated',
  );
  const [isColdStartSlow, setIsColdStartSlow] = useState(false);
  const [hydrationError, setHydrationError] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const clearAuthState = useCallback((notice: string | null = null) => {
    hydrationAbortRef.current?.abort();
    hydrationAbortRef.current = null;
    tokenRef.current = null;
    removeStoredToken();
    setToken(null);
    setUser(null);
    setStatus('unauthenticated');
    setIsColdStartSlow(false);
    setHydrationError(null);
    setSessionNotice(notice);
  }, []);

  const hydrateFromToken = useCallback(
    async (candidateToken: string) => {
      hydrationAbortRef.current?.abort();
      const controller = new AbortController();
      hydrationAbortRef.current = controller;

      setStatus('loading');
      setHydrationError(null);
      setIsColdStartSlow(false);

      const slowTimer = window.setTimeout(() => {
        if (!controller.signal.aborted) {
          setIsColdStartSlow(true);
        }
      }, coldStartDelayMs);

      try {
        tokenRef.current = candidateToken;
        const meUser = await authService.me(controller.signal);
        if (controller.signal.aborted) {
          return;
        }
        if (!meUser.is_active) {
          clearAuthState('Your account is inactive. Please contact an administrator.');
          return;
        }
        setUser(meUser);
        setToken(candidateToken);
        setStatus('authenticated');
        setHydrationError(null);
        setSessionNotice(null);
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }
        if (error instanceof ApiError && error.status === 401) {
          clearAuthState(
            error.detail || 'Your session has expired. Please sign in again.',
          );
          return;
        }
        const message =
          error instanceof Error
            ? error.message
            : 'Unable to verify your session with the warehouse API.';
        setHydrationError(message);
        setStatus('error');
      } finally {
        window.clearTimeout(slowTimer);
        if (!controller.signal.aborted) {
          setIsColdStartSlow(false);
        }
      }
    },
    [authService, clearAuthState, coldStartDelayMs],
  );

  // Wire token provider and global 401 handler synchronously/immediately on mount.
  useEffect(() => {
    client.setTokenProvider(() => tokenRef.current);
    client.setUnauthorizedHandler(({ detail }) => {
      clearAuthState(
        detail || 'Your session has expired or was signed out. Please sign in again.',
      );
    });

    return () => {
      client.setUnauthorizedHandler(null);
    };
  }, [clearAuthState, client]);

  // Initial session hydration if a stored token is present.
  useEffect(() => {
    const stored = tokenRef.current;
    if (!stored) {
      return;
    }
    void hydrateFromToken(stored);

    return () => {
      hydrationAbortRef.current?.abort();
    };
  }, [hydrateFromToken]);

  // Cross-tab token synchronization via `storage` event (Decision D1).
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage) {
        return;
      }
      if (event.key !== AUTH_TOKEN_STORAGE_KEY && event.key !== null) {
        return;
      }

      const nextToken =
        event.key === null
          ? null
          : event.newValue && event.newValue.trim()
            ? event.newValue
            : null;

      if (!nextToken) {
        clearAuthState('Signed out in another browser tab.');
        return;
      }

      if (nextToken !== tokenRef.current) {
        setToken(nextToken);
        tokenRef.current = nextToken;
        void hydrateFromToken(nextToken);
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
    };
  }, [clearAuthState, hydrateFromToken]);

  const login = useCallback(
    async (username: string, password: string): Promise<AuthUser> => {
      hydrationAbortRef.current?.abort();
      const response = await authService.login({ username, password });
      tokenRef.current = response.token;
      writeStoredToken(response.token);
      setToken(response.token);
      setUser(response.user);
      setStatus('authenticated');
      setHydrationError(null);
      setSessionNotice(null);
      setIsColdStartSlow(false);
      return response.user;
    },
    [authService],
  );

  const logout = useCallback(async () => {
    const activeToken = tokenRef.current;
    try {
      if (activeToken) {
        await authService.logout();
      }
    } catch {
      // Logout clears local session regardless of network or expired server token.
    } finally {
      clearAuthState(null);
    }
  }, [authService, clearAuthState]);

  const retryHydration = useCallback(() => {
    const current = tokenRef.current ?? readStoredToken();
    if (!current) {
      clearAuthState(null);
      return;
    }
    void hydrateFromToken(current);
  }, [clearAuthState, hydrateFromToken]);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice(null);
  }, []);

  const resetInvalidSession = useCallback(() => {
    clearAuthState(null);
  }, [clearAuthState]);

  const apis = useMemo<DomainApis>(
    () => (client === apiClient ? SINGLETON_APIS : createDomainApis(client)),
    [client],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      token,
      client,
      apis,
      isAuthenticated: status === 'authenticated' && user !== null,
      isLoading: status === 'loading',
      isColdStartSlow,
      hydrationError,
      sessionNotice,
      login,
      logout,
      retryHydration,
      clearSessionNotice,
      resetInvalidSession,
    }),
    [
      apis,
      clearSessionNotice,
      client,
      hydrationError,
      isColdStartSlow,
      login,
      logout,
      resetInvalidSession,
      retryHydration,
      sessionNotice,
      status,
      token,
      user,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return ctx;
}

export function useApis(): DomainApis {
  return useAuth().apis;
}
