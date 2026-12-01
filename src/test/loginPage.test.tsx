import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { ApiClient, ApiError } from '../api/client';
import { AUTH_TOKEN_STORAGE_KEY, AuthProvider } from '../auth/AuthContext';
import { LoginPage } from '../pages/LoginPage';
import type { LoginResponse } from '../types/api';

function renderLoginWithMockService(options?: {
  loginImpl?: (payload: { username: string; password: string }) => Promise<LoginResponse>;
  coldStartDelayMs?: number;
}) {
  const client = new ApiClient({ baseUrl: 'http://127.0.0.1:8000' });
  const authService = {
    login: vi.fn(
      options?.loginImpl ??
        (async () => ({
          token: 'issued-token-1',
          expires_at: null,
          user: { id: 1, username: 'demo_admin', role: 'ADMIN' as const, is_active: true },
        })),
    ),
    me: vi.fn(async () => ({
      id: 1,
      username: 'demo_admin',
      role: 'ADMIN' as const,
      is_active: true,
    })),
    logout: vi.fn(async () => ({ detail: 'Logged out successfully.' })),
  };

  const utils = render(
    <MemoryRouter
      initialEntries={['/login']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <AuthProvider client={client} authService={authService}>
        <Routes>
          <Route
            path="/login"
            element={<LoginPage coldStartDelayMs={options?.coldStartDelayMs ?? 3000} />}
          />
          <Route path="/map" element={<div data-testid="map-landing">Map Page</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );

  return { ...utils, authService };
}

describe('LoginPage', () => {
  it('validates missing username and password inline before sending API requests', async () => {
    const user = userEvent.setup();
    const { authService } = renderLoginWithMockService();

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByTestId('login-error')).toHaveTextContent('Username is required.');
    expect(authService.login).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Username'), 'demo_technician');
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByTestId('login-error')).toHaveTextContent('Password is required.');
    expect(authService.login).not.toHaveBeenCalled();
  });

  it('displays API error banner on invalid credentials and keeps username', async () => {
    const user = userEvent.setup();
    renderLoginWithMockService({
      loginImpl: async () => {
        throw new ApiError({
          status: 401,
          code: 'authentication_failed',
          detail: 'Invalid username or password.',
        });
      },
    });

    await user.type(screen.getByLabelText('Username'), 'demo_auditor');
    await user.type(screen.getByLabelText('Password'), 'wrong-pass');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByTestId('login-error')).toHaveTextContent(
      'Invalid username or password.',
    );
    expect(screen.getByLabelText('Username')).toHaveValue('demo_auditor');
  });

  it('persists token and redirects to /map upon successful login', async () => {
    const user = userEvent.setup();
    const { authService } = renderLoginWithMockService();

    await user.type(screen.getByLabelText('Username'), 'demo_admin');
    await user.type(screen.getByLabelText('Password'), 'valid-password-123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByTestId('map-landing')).toBeInTheDocument();
    });
    expect(authService.login).toHaveBeenCalledWith({
      username: 'demo_admin',
      password: 'valid-password-123',
    });
    expect(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBe('issued-token-1');
  });

  it('shows cold-start notice when sign-in request takes longer than threshold', async () => {
    const user = userEvent.setup();
    let resolveLogin!: (val: LoginResponse) => void;
    renderLoginWithMockService({
      coldStartDelayMs: 15,
      loginImpl: () =>
        new Promise<LoginResponse>((resolve) => {
          resolveLogin = resolve;
        }),
    });

    await user.type(screen.getByLabelText('Username'), 'demo_admin');
    await user.type(screen.getByLabelText('Password'), 'valid-password-123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByTestId('cold-start-banner')).toHaveTextContent(
      /waking up the warehouse api server/i,
    );

    resolveLogin({
      token: 'tok-after-wake',
      expires_at: null,
      user: { id: 1, username: 'demo_admin', role: 'ADMIN', is_active: true },
    });

    await waitFor(() => {
      expect(screen.getByTestId('map-landing')).toBeInTheDocument();
    });
  });

  it('toggles password visibility safely without affecting form label association', async () => {
    const user = userEvent.setup();
    renderLoginWithMockService();

    const passwordInput = screen.getByLabelText('Password');
    expect(passwordInput).toHaveAttribute('type', 'password');

    const toggleButton = screen.getByTestId('toggle-password-visibility');
    expect(toggleButton).toHaveAttribute('aria-label', 'Show characters');
    expect(toggleButton).toHaveAttribute('aria-pressed', 'false');

    await user.click(toggleButton);
    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(toggleButton).toHaveAttribute('aria-label', 'Hide characters');
    expect(toggleButton).toHaveAttribute('aria-pressed', 'true');

    await user.click(toggleButton);
    expect(passwordInput).toHaveAttribute('type', 'password');
    expect(toggleButton).toHaveAttribute('aria-pressed', 'false');
  });
});
