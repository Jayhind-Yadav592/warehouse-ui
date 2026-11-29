import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { ApiClient } from '../api/client';
import { AUTH_TOKEN_STORAGE_KEY, AuthProvider } from '../auth/AuthContext';
import { ShuttlePage } from '../pages/ShuttlePage';
import type { AuthUser, Role } from '../types/api';
import { jsonResponse, makeShuttleStatus } from './fixtures';

function renderShuttlePage(
  fetchMock: ReturnType<typeof vi.fn<typeof fetch>>,
  role: Role = 'TECHNICIAN',
) {
  window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'tok-shuttle');
  const client = new ApiClient({
    baseUrl: 'http://127.0.0.1:8000',
    fetchImpl: fetchMock,
  });
  const authService = {
    login: vi.fn(),
    me: vi.fn(
      async (): Promise<AuthUser> => ({
        id: 5,
        username: `demo_${role.toLowerCase()}`,
        role,
        is_active: true,
      }),
    ),
    logout: vi.fn(async () => ({ detail: 'Logged out.' })),
  };

  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider client={client} authService={authService}>
        <ShuttlePage />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('ShuttlePage', () => {
  it('renders database-backed shuttle telemetry read-only without edit controls', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      jsonResponse(
        200,
        makeShuttleStatus({
          identifier: 'SH-01',
          status: 'IDLE',
          battery_percentage: 92,
        }),
      ),
    );

    renderShuttlePage(fetchMock, 'AUDITOR');

    expect(await screen.findByTestId('shuttle-id')).toHaveTextContent('SH-01');
    expect(screen.getByTestId('shuttle-status')).toHaveTextContent('IDLE');
    expect(screen.getByTestId('shuttle-battery')).toHaveTextContent('92%');

    const progressbar = screen.getByRole('progressbar', {
      name: /shuttle battery level/i,
    });
    expect(progressbar).toHaveAttribute('aria-valuemin', '0');
    expect(progressbar).toHaveAttribute('aria-valuemax', '100');
    expect(progressbar).toHaveAttribute('aria-valuenow', '92');

    expect(screen.getByTestId('shuttle-scope-note')).toHaveTextContent(/read-only/i);
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /save|edit|update|charge/i })).not.toBeInTheDocument();
  });

  it('displays error banner and recovers on retry', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse(503, {
          detail: 'Shuttle service temporarily unavailable.',
          code: 'server_error',
          errors: {},
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(200, makeShuttleStatus({ identifier: 'SH-02', battery_percentage: 64 })),
      );

    renderShuttlePage(fetchMock, 'ADMIN');

    expect(await screen.findByTestId('error-banner')).toHaveTextContent(
      'Shuttle service temporarily unavailable.',
    );

    await user.click(screen.getByRole('button', { name: /retry/i }));

    expect(await screen.findByTestId('shuttle-id')).toHaveTextContent('SH-02');
    expect(screen.getByTestId('shuttle-battery')).toHaveTextContent('64%');
  });
});
