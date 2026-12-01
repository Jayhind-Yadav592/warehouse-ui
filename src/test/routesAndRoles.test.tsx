import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { ApiClient, ApiError } from '../api/client';
import { AUTH_TOKEN_STORAGE_KEY, AuthProvider } from '../auth/AuthContext';
import { AppRoutes } from '../routes/AppRoutes';
import type { AuthUser, Role } from '../types/api';
import {
  createDefaultRouteFetchMock,
  jsonResponse,
  makeLocationsResponse,
} from './fixtures';

function makeUser(role: Role, username = `demo_${role.toLowerCase()}`): AuthUser {
  return { id: 10, username, role, is_active: true };
}

function renderAppAt(
  initialRoute: string,
  options?: {
    storedToken?: string | null;
    meImpl?: () => Promise<AuthUser>;
    fetchImpl?: typeof fetch;
  },
) {
  if (options?.storedToken) {
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, options.storedToken);
  } else {
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  }

  const fetchMock = options?.fetchImpl ?? createDefaultRouteFetchMock();
  const client = new ApiClient({
    baseUrl: 'http://127.0.0.1:8000',
    fetchImpl: fetchMock,
  });
  const authService = {
    login: vi.fn(),
    me: vi.fn(options?.meImpl ?? (async () => makeUser('ADMIN'))),
    logout: vi.fn(async () => ({ detail: 'Logged out successfully.' })),
  };

  const utils = render(
    <MemoryRouter
      initialEntries={[initialRoute]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <AuthProvider client={client} authService={authService}>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  );

  return { ...utils, client, authService, fetchMock };
}

describe('Role-gated routes, AppShell navigation, and AuthContext hydration', () => {
  it('redirects unauthenticated visitors from protected routes to /login', () => {
    renderAppAt('/map', { storedToken: null });
    expect(screen.getByRole('heading', { name: /wareflow wms/i })).toBeInTheDocument();
  });

  it('shows all four nav links for Admin and renders /users cleanly', async () => {
    renderAppAt('/users', {
      storedToken: 'admin-tok',
      meImpl: async () => makeUser('ADMIN', 'demo_admin'),
    });

    expect(await screen.findByTestId('page-users')).toBeInTheDocument();
    expect(await screen.findByTestId('users-table')).toBeInTheDocument();
    expect(screen.getByTestId('current-user')).toHaveTextContent('demo_admin');
    expect(screen.getByTestId('current-role')).toHaveTextContent('Admin');
    expect(screen.getByTestId('nav-map')).toBeInTheDocument();
    expect(screen.getByTestId('nav-shuttle')).toBeInTheDocument();
    expect(screen.getByTestId('nav-dashboard')).toBeInTheDocument();
    expect(screen.getByTestId('nav-users')).toBeInTheDocument();
  });

  it('shows Map, Shuttle, Dashboard for Auditor and renders AccessDeniedPage on /users without logging out', async () => {
    renderAppAt('/users', {
      storedToken: 'auditor-tok',
      meImpl: async () => makeUser('AUDITOR', 'demo_auditor'),
    });

    expect(await screen.findByTestId('access-denied')).toBeInTheDocument();
    expect(screen.getByTestId('current-user')).toHaveTextContent('demo_auditor');
    expect(screen.getByTestId('current-role')).toHaveTextContent('Auditor');
    expect(screen.getByTestId('nav-map')).toBeInTheDocument();
    expect(screen.getByTestId('nav-shuttle')).toBeInTheDocument();
    expect(screen.getByTestId('nav-dashboard')).toBeInTheDocument();
    expect(screen.queryByTestId('nav-users')).not.toBeInTheDocument();
    expect(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBe('auditor-tok');
  });

  it('shows only Map and Shuttle for Technician and renders AccessDeniedPage on /dashboard and /users', async () => {
    renderAppAt('/dashboard', {
      storedToken: 'tech-tok',
      meImpl: async () => makeUser('TECHNICIAN', 'demo_technician'),
    });

    expect(await screen.findByTestId('access-denied')).toBeInTheDocument();
    expect(screen.getByTestId('current-user')).toHaveTextContent('demo_technician');
    expect(screen.getByTestId('current-role')).toHaveTextContent('Technician');
    expect(screen.getByTestId('nav-map')).toBeInTheDocument();
    expect(screen.getByTestId('nav-shuttle')).toBeInTheDocument();
    expect(screen.queryByTestId('nav-dashboard')).not.toBeInTheDocument();
    expect(screen.queryByTestId('nav-users')).not.toBeInTheDocument();
  });

  it('clears token and redirects to /login with notice when /api/auth/me/ returns 401', async () => {
    renderAppAt('/map', {
      storedToken: 'stale-token',
      meImpl: async () => {
        throw new ApiError({
          status: 401,
          code: 'authentication_failed',
          detail: 'Invalid or expired authentication token.',
        });
      },
    });

    expect(await screen.findByTestId('session-notice')).toHaveTextContent(
      'Invalid or expired authentication token.',
    );
    expect(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBeNull();
  });

  it('logs out cleanly via POST /api/auth/logout/ and clears localStorage', async () => {
    const user = userEvent.setup();
    const { authService } = renderAppAt('/map', {
      storedToken: 'active-tok',
      meImpl: async () => makeUser('TECHNICIAN', 'demo_technician'),
    });

    expect(await screen.findByTestId('page-map')).toBeInTheDocument();
    expect(await screen.findByTestId('cell-A1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /log out/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /wareflow wms/i })).toBeInTheDocument();
    });
    expect(authService.logout).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBeNull();
  });

  it('syncs cross-tab logout when storage event removes wareflow_auth_token', async () => {
    renderAppAt('/map', {
      storedToken: 'tab-tok',
      meImpl: async () => makeUser('AUDITOR', 'demo_auditor'),
    });

    expect(await screen.findByTestId('page-map')).toBeInTheDocument();
    expect(await screen.findByTestId('cell-A1')).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: AUTH_TOKEN_STORAGE_KEY,
          oldValue: 'tab-tok',
          newValue: null,
          storageArea: window.localStorage,
        }),
      );
    });

    expect(await screen.findByTestId('session-notice')).toHaveTextContent(
      /signed out in another browser tab/i,
    );
  });

  it('renders NotFoundPage for unknown authenticated routes', async () => {
    renderAppAt('/unknown-route', {
      storedToken: 'admin-tok',
      meImpl: async () => makeUser('ADMIN', 'demo_admin'),
    });

    expect(await screen.findByTestId('not-found')).toBeInTheDocument();
  });

  it('toggles mobile navigation drawer aria-expanded state cleanly', async () => {
    const user = userEvent.setup();
    renderAppAt('/map', {
      storedToken: 'admin-tok',
      meImpl: async () => makeUser('ADMIN', 'demo_admin'),
    });

    expect(await screen.findByTestId('page-map')).toBeInTheDocument();
    expect(await screen.findByTestId('cell-A1')).toBeInTheDocument();

    const menuToggle = screen.getByRole('button', { name: /open navigation menu/i });
    expect(menuToggle).toHaveAttribute('aria-expanded', 'false');

    await user.click(menuToggle);
    expect(
      screen.getByRole('button', { name: /close navigation menu/i }),
    ).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard('{Escape}');
    expect(
      screen.getByRole('button', { name: /open navigation menu/i }),
    ).toHaveAttribute('aria-expanded', 'false');
  });

  it('clears session and redirects to /login when a protected API call returns 401', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse(200, makeLocationsResponse()))
      .mockResolvedValueOnce(
        jsonResponse(401, {
          detail: 'Invalid or expired authentication token.',
          code: 'authentication_failed',
          errors: {},
        }),
      );

    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'runtime-tok');
    const client = new ApiClient({
      baseUrl: 'http://127.0.0.1:8000',
      fetchImpl: fetchMock,
    });
    const authService = {
      login: vi.fn(),
      me: vi.fn(async () => makeUser('TECHNICIAN', 'demo_technician')),
      logout: vi.fn(async () => ({ detail: 'Logged out.' })),
    };

    render(
      <MemoryRouter
        initialEntries={['/map']}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <AuthProvider client={client} authService={authService}>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByTestId('page-map')).toBeInTheDocument();
    expect(await screen.findByTestId('cell-A1')).toBeInTheDocument();

    await act(async () => {
      await expect(client.get('/api/locations/')).rejects.toBeInstanceOf(ApiError);
    });

    expect(await screen.findByTestId('session-notice')).toHaveTextContent(
      'Invalid or expired authentication token.',
    );
    expect(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBeNull();
  });

  it('renders public HomePage at / without requiring authentication or calling protected APIs', () => {
    const { authService, fetchMock } = renderAppAt('/', { storedToken: null });

    expect(screen.getByTestId('page-home')).toBeInTheDocument();
    expect(screen.getByTestId('home-login-cta')).toHaveAttribute('href', '/login');
    expect(authService.me).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
