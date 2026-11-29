import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { ApiClient } from '../api/client';
import { AUTH_TOKEN_STORAGE_KEY, AuthProvider } from '../auth/AuthContext';
import { DashboardPage } from '../pages/DashboardPage';
import type { AuthUser } from '../types/api';
import { jsonResponse, makeDashboardSummary } from './fixtures';

function renderDashboard(fetchMock: ReturnType<typeof vi.fn<typeof fetch>>) {
  window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'tok-auditor');
  const client = new ApiClient({
    baseUrl: 'http://127.0.0.1:8000',
    fetchImpl: fetchMock,
  });
  const authService = {
    login: vi.fn(),
    me: vi.fn(
      async (): Promise<AuthUser> => ({
        id: 11,
        username: 'demo_auditor',
        role: 'AUDITOR',
        is_active: true,
      }),
    ),
    logout: vi.fn(async () => ({ detail: 'Logged out.' })),
  };

  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider client={client} authService={authService}>
        <DashboardPage />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('DashboardPage', () => {
  it('renders live warehouse KPIs out of 24, 7-day SVG sample chart with disclaimer, and inspection tables', async () => {
    const summary = makeDashboardSummary();
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse(200, summary));

    renderDashboard(fetchMock);

    expect(await screen.findByTestId('stat-occupied-count')).toHaveTextContent('4 / 24');
    expect(screen.getByTestId('stat-free-count')).toHaveTextContent('20 / 24');
    expect(screen.getByTestId('stat-utilization')).toHaveTextContent('16.7%');
    expect(screen.getByText(/live warehouse state/i)).toBeInTheDocument();
    expect(screen.getByTestId('dashboard-shuttle-card')).toHaveTextContent('SH-01');

    const chart = screen.getByTestId('occupancy-history-chart');
    expect(chart.querySelector('svg')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /sample 7-day historical occupancy/i }),
    ).toBeInTheDocument();

    const disclaimer = screen.getByTestId('history-disclaimer');
    expect(disclaimer).toHaveTextContent(summary.history_metadata.daily_value_definition);
    expect(disclaimer).toHaveTextContent(summary.history_metadata.live_state_relation);

    // Interactive focus/click updates active day readout
    const dayThreeBar = screen.getByRole('button', { name: /2026-11-24: 12 occupied/i });
    fireEvent.click(dayThreeBar);
    expect(screen.getByTestId('chart-active-day-detail')).toHaveTextContent('2026-11-24');
    expect(screen.getByTestId('chart-active-day-detail')).toHaveTextContent('12 / 24');

    const activePalletsTable = screen.getByTestId('active-pallets-table');
    expect(activePalletsTable).toHaveTextContent('PAL-001');
    expect(activePalletsTable).toHaveTextContent('Stepper Motor Kit');
    expect(activePalletsTable).toHaveTextContent('B2');

    const movementsTable = screen.getByTestId('recent-movements-table');
    expect(movementsTable).toHaveTextContent('LOAD');
    expect(movementsTable).toHaveTextContent('UNLOAD');
    expect(movementsTable).toHaveTextContent('demo_technician');
    expect(movementsTable).toHaveTextContent('A1 → C3');
  });

  it('shows error banner and allows retry when dashboard summary fails', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse(500, {
          detail: 'Database connection temporarily failed.',
          code: 'server_error',
          errors: {},
        }),
      )
      .mockResolvedValueOnce(jsonResponse(200, makeDashboardSummary()));

    renderDashboard(fetchMock);

    expect(await screen.findByTestId('error-banner')).toHaveTextContent(
      'Database connection temporarily failed.',
    );

    await user.click(screen.getByRole('button', { name: /retry/i }));

    expect(await screen.findByTestId('stat-occupied-count')).toHaveTextContent('4 / 24');
  });
});
