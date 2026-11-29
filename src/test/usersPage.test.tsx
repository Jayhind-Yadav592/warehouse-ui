import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { ApiClient } from '../api/client';
import { AUTH_TOKEN_STORAGE_KEY, AuthProvider } from '../auth/AuthContext';
import { UsersPage } from '../pages/UsersPage';
import type { AuthUser, UserRecord } from '../types/api';
import { jsonResponse, makeUsersList } from './fixtures';

function renderUsersPage(fetchMock: ReturnType<typeof vi.fn<typeof fetch>>) {
  window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'tok-admin');
  const client = new ApiClient({
    baseUrl: 'http://127.0.0.1:8000',
    fetchImpl: fetchMock,
  });
  const authService = {
    login: vi.fn(),
    me: vi.fn(
      async (): Promise<AuthUser> => ({
        id: 10,
        username: 'demo_admin',
        role: 'ADMIN',
        is_active: true,
      }),
    ),
    logout: vi.fn(async () => ({ detail: 'Logged out.' })),
  };

  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider client={client} authService={authService}>
        <UsersPage />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('UsersPage', () => {
  it('lists users safely and blocks self-deactivation on the current admin row', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse(200, makeUsersList()));
    renderUsersPage(fetchMock);

    const table = await screen.findByTestId('users-table');
    expect(within(table).getByTestId('user-row-demo_admin')).toBeInTheDocument();
    expect(within(table).getByTestId('user-row-demo_auditor')).toBeInTheDocument();
    expect(within(table).getByTestId('user-row-demo_technician')).toBeInTheDocument();

    expect(screen.getByTestId('toggle-active-btn-demo_admin')).toBeDisabled();
    expect(screen.getByTestId('toggle-active-btn-demo_auditor')).toBeEnabled();
    expect(screen.queryByText(/pbkdf2|sha256|password_hash/i)).not.toBeInTheDocument();
  });

  it('validates create-user form, preserves inputs on server errors, and creates Auditor/Technician accounts', async () => {
    const user = userEvent.setup();
    const initialUsers = makeUsersList();
    let currentUsers = [...initialUsers];
    let createAttempt = 0;

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url.endsWith('/api/users/') && method === 'GET') {
        return jsonResponse(200, currentUsers);
      }
      if (url.endsWith('/api/users/') && method === 'POST') {
        createAttempt += 1;
        if (createAttempt === 1) {
          return jsonResponse(400, {
            detail: 'Validation failed.',
            code: 'validation_error',
            errors: { username: ['A user with this username already exists.'] },
          });
        }
        const body = JSON.parse(String(init?.body)) as {
          username: string;
          role: 'AUDITOR' | 'TECHNICIAN';
          is_active: boolean;
        };
        const created: UserRecord = {
          id: 99,
          username: body.username,
          role: body.role,
          is_active: body.is_active,
          date_joined: '2026-11-29T12:00:00Z',
          last_login: null,
        };
        currentUsers = [...currentUsers, created];
        return jsonResponse(201, created);
      }
      return jsonResponse(404, { detail: 'Not found', code: 'not_found', errors: {} });
    });

    renderUsersPage(fetchMock);
    await screen.findByTestId('users-table');

    await user.click(screen.getByTestId('create-user-btn'));
    const dialog = screen.getByTestId('create-user-dialog');

    // Role select must only allow AUDITOR or TECHNICIAN
    const roleOptions = Array.from(
      within(dialog).getByLabelText('Role').querySelectorAll('option'),
    ).map((opt) => opt.value);
    expect(roleOptions).toEqual(['TECHNICIAN', 'AUDITOR']);

    // Client-side password whitespace check
    await user.type(within(dialog).getByLabelText('Username'), 'new_auditor');
    await user.type(within(dialog).getByLabelText('Password'), 'bad pass 123');
    await user.selectOptions(within(dialog).getByLabelText('Role'), 'AUDITOR');
    await user.click(within(dialog).getByTestId('create-user-submit-btn'));

    expect(within(dialog).getByTestId('create-user-error')).toBeInTheDocument();
    expect(
      within(dialog).getByText(/password must not contain whitespace/i),
    ).toBeInTheDocument();

    // Fix password and trigger server 400 error -> inputs must remain preserved
    const passwordInput = within(dialog).getByLabelText('Password');
    await user.clear(passwordInput);
    await user.type(passwordInput, 'StrongPass123!');
    await user.click(within(dialog).getByTestId('create-user-submit-btn'));

    expect(await within(dialog).findByTestId('create-user-error')).toHaveTextContent(
      'A user with this username already exists.',
    );
    expect(within(dialog).getByLabelText('Username')).toHaveValue('new_auditor');
    expect(within(dialog).getByLabelText('Password')).toHaveValue('StrongPass123!');

    // Second submit succeeds
    await user.click(within(dialog).getByTestId('create-user-submit-btn'));

    expect(await screen.findByTestId('status-banner')).toHaveTextContent(
      /created auditor account 'new_auditor'/i,
    );
    expect(screen.queryByTestId('create-user-dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('user-row-new_auditor')).toBeInTheDocument();
  });

  it('edits user role / resets password and enforces read-only role notice for Admin', async () => {
    const user = userEvent.setup();
    let currentUsers = makeUsersList();

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url.endsWith('/api/users/') && method === 'GET') {
        return jsonResponse(200, currentUsers);
      }
      if (/\/api\/users\/\d+\/$/.test(url) && method === 'PATCH') {
        const id = Number(url.match(/\/api\/users\/(\d+)\/$/)?.[1]);
        const body = JSON.parse(String(init?.body)) as { role?: 'AUDITOR' | 'TECHNICIAN' };
        currentUsers = currentUsers.map((u) =>
          u.id === id ? { ...u, role: body.role ?? u.role } : u,
        );
        return jsonResponse(200, currentUsers.find((u) => u.id === id));
      }
      return jsonResponse(404, { detail: 'Not found', code: 'not_found', errors: {} });
    });

    renderUsersPage(fetchMock);
    await screen.findByTestId('users-table');

    // Admin account shows read-only role notice
    await user.click(screen.getByTestId('reset-password-btn-demo_admin'));
    const adminDialog = screen.getByTestId('edit-user-dialog');
    expect(within(adminDialog).getByTestId('edit-role-readonly')).toBeInTheDocument();
    expect(within(adminDialog).queryByLabelText('Role')).not.toBeInTheDocument();
    await user.click(within(adminDialog).getByRole('button', { name: 'Cancel' }));

    // Edit non-admin role + reset password
    await user.click(screen.getByTestId('reset-password-btn-demo_technician'));
    const editDialog = screen.getByTestId('edit-user-dialog');
    await user.selectOptions(within(editDialog).getByLabelText('Role'), 'AUDITOR');
    await user.type(within(editDialog).getByLabelText(/new password/i), 'ResetPass999!');
    await user.click(within(editDialog).getByTestId('edit-user-submit-btn'));

    expect(await screen.findByTestId('status-banner')).toHaveTextContent(
      /updated account settings for 'demo_technician'/i,
    );
    expect(screen.getByTestId('user-row-demo_technician')).toHaveTextContent('Auditor');
  });

  it('requires confirmation to deactivate and supports reactivation', async () => {
    const user = userEvent.setup();
    let currentUsers = makeUsersList();

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url.endsWith('/api/users/') && method === 'GET') {
        return jsonResponse(200, currentUsers);
      }
      if (/\/api\/users\/11\/$/.test(url) && method === 'DELETE') {
        currentUsers = currentUsers.map((u) =>
          u.id === 11 ? { ...u, is_active: false } : u,
        );
        return jsonResponse(200, {
          detail: "User 'demo_auditor' has been deactivated.",
          user: currentUsers.find((u) => u.id === 11),
        });
      }
      if (/\/api\/users\/11\/$/.test(url) && method === 'PATCH') {
        currentUsers = currentUsers.map((u) =>
          u.id === 11 ? { ...u, is_active: true } : u,
        );
        return jsonResponse(200, currentUsers.find((u) => u.id === 11));
      }
      return jsonResponse(404, { detail: 'Not found', code: 'not_found', errors: {} });
    });

    renderUsersPage(fetchMock);
    await screen.findByTestId('users-table');

    // Cancel deactivation makes no DELETE call
    await user.click(screen.getByTestId('toggle-active-btn-demo_auditor'));
    const confirmDialog = screen.getByTestId('deactivate-user-dialog');
    await user.click(within(confirmDialog).getByTestId('cancel-deactivate-btn'));
    expect(screen.queryByTestId('deactivate-user-dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('user-row-demo_auditor')).toHaveTextContent('Active');

    // Confirm deactivation
    await user.click(screen.getByTestId('toggle-active-btn-demo_auditor'));
    await user.click(screen.getByTestId('confirm-deactivate-btn'));

    expect(await screen.findByTestId('status-banner')).toHaveTextContent(
      "User 'demo_auditor' has been deactivated.",
    );
    expect(screen.getByTestId('user-row-demo_auditor')).toHaveTextContent('Inactive');

    // Reactivate
    await user.click(screen.getByTestId('toggle-active-btn-demo_auditor'));
    expect(await screen.findByTestId('status-banner')).toHaveTextContent(
      "Reactivated user 'demo_auditor'.",
    );
    expect(screen.getByTestId('user-row-demo_auditor')).toHaveTextContent('Active');
  });
});
