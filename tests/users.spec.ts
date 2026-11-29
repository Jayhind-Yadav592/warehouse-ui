import { expect, test } from '@playwright/test';

import { apiGetUsers, apiLogin, apiUpdateUser } from './helpers/api';
import { getEvalCredentials } from './helpers/env';
import { loginViaUi, logoutViaUi } from './helpers/ui';

test.describe('Admin User Management', () => {
  test('displays users table without password hashes and disables self-deactivation', async ({
    page,
  }) => {
    const creds = getEvalCredentials();

    await loginViaUi(page, creds.admin);
    await page.getByTestId('nav-users').click();
    await expect(page).toHaveURL(/\/users$/);

    const table = page.getByTestId('users-table');
    await expect(table).toBeVisible();
    await expect(page.getByTestId(`user-row-${creds.admin.username}`)).toBeVisible();
    await expect(
      page.getByTestId(`toggle-active-btn-${creds.admin.username}`),
    ).toBeDisabled();

    const tableText = await table.innerText();
    expect(tableText).not.toMatch(/pbkdf2|argon2|bcrypt|sha256|password_hash|\$2[aby]\$/i);
    expect(tableText).not.toContain(creds.admin.password);
  });

  test('creates disposable user, edits role & resets password, deactivates and reactivates user', async ({
    page,
    request,
  }) => {
    const creds = getEvalCredentials();
    const adminAuth = await apiLogin(
      request,
      creds.admin.username,
      creds.admin.password,
    );

    const unique = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const disposableUsername = `e2e_user_${unique}`;
    const initialPassword = `InitPass!${unique}`;
    const updatedPassword = `NextPass!${unique}`;

    try {
      // 1. Admin creates disposable Technician account
      await loginViaUi(page, creds.admin);
      await page.getByTestId('nav-users').click();
      await expect(page.getByTestId('users-table')).toBeVisible();

      await page.getByTestId('create-user-btn').click();
      const createDialog = page.getByTestId('create-user-dialog');
      await expect(createDialog).toBeVisible();
      await createDialog.getByLabel('Username').fill(disposableUsername);
      await createDialog.getByLabel('Password').fill(initialPassword);
      await createDialog.getByLabel('Role').selectOption('TECHNICIAN');
      await createDialog.getByTestId('create-user-submit-btn').click();

      await expect(createDialog).toBeHidden();
      await expect(page.getByTestId(`user-row-${disposableUsername}`)).toBeVisible();

      // 2. New user logs in with Technician access
      await logoutViaUi(page);
      await loginViaUi(page, {
        username: disposableUsername,
        password: initialPassword,
      });
      await expect(page.getByTestId('current-role')).toHaveText('Technician');
      await expect(page.getByTestId('open-load-btn')).toBeVisible();
      await expect(page.getByTestId('nav-dashboard')).toHaveCount(0);

      // 3. Admin edits role to AUDITOR and resets password
      await logoutViaUi(page);
      await loginViaUi(page, creds.admin);
      await page.getByTestId('nav-users').click();
      await page.getByTestId(`reset-password-btn-${disposableUsername}`).click();

      const editDialog = page.getByTestId('edit-user-dialog');
      await expect(editDialog).toBeVisible();
      await editDialog.getByLabel('Role').selectOption('AUDITOR');
      await editDialog.getByLabel(/New Password/i).fill(updatedPassword);
      await editDialog.getByTestId('edit-user-submit-btn').click();
      await expect(editDialog).toBeHidden();
      await expect(page.getByTestId(`user-row-${disposableUsername}`)).toContainText(
        'Auditor',
      );

      // 4. Old password fails; new password logs in with Auditor Dashboard & no Load access
      await logoutViaUi(page);
      await page.getByLabel('Username').fill(disposableUsername);
      await page.getByLabel('Password').fill(initialPassword);
      await page.getByRole('button', { name: /sign in/i }).click();
      await expect(page.getByTestId('login-error')).toBeVisible();
      await expect(page).toHaveURL(/\/login$/);

      await loginViaUi(page, {
        username: disposableUsername,
        password: updatedPassword,
      });
      await expect(page.getByTestId('current-role')).toHaveText('Auditor');
      await expect(page.getByTestId('open-load-btn')).toHaveCount(0);
      await expect(page.getByTestId('nav-dashboard')).toBeVisible();
      await page.getByTestId('nav-dashboard').click();
      await expect(page.getByTestId('page-dashboard')).toBeVisible();

      // 5. Admin deactivates disposable user via confirmation modal
      await logoutViaUi(page);
      await loginViaUi(page, creds.admin);
      await page.getByTestId('nav-users').click();
      await page.getByTestId(`toggle-active-btn-${disposableUsername}`).click();

      const deactivateDialog = page.getByTestId('deactivate-user-dialog');
      await expect(deactivateDialog).toBeVisible();
      await deactivateDialog.getByTestId('confirm-deactivate-btn').click();
      await expect(deactivateDialog).toBeHidden();
      await expect(page.getByTestId(`user-row-${disposableUsername}`)).toContainText(
        'Inactive',
      );

      // 6. Deactivated user cannot log in
      await logoutViaUi(page);
      await page.getByLabel('Username').fill(disposableUsername);
      await page.getByLabel('Password').fill(updatedPassword);
      await page.getByRole('button', { name: /sign in/i }).click();
      await expect(page.getByTestId('login-error')).toBeVisible();
      await expect(page).toHaveURL(/\/login$/);

      // 7. Admin reactivates user -> login succeeds again
      await loginViaUi(page, creds.admin);
      await page.getByTestId('nav-users').click();
      await page.getByTestId(`toggle-active-btn-${disposableUsername}`).click();
      await expect(page.getByTestId(`user-row-${disposableUsername}`)).toContainText(
        'Active',
      );

      await logoutViaUi(page);
      await loginViaUi(page, {
        username: disposableUsername,
        password: updatedPassword,
      });
      await expect(page.getByTestId('current-user')).toHaveText(disposableUsername);
      await logoutViaUi(page);
    } finally {
      // Leave disposable account deactivated so repeated test runs stay clean
      try {
        const users = await apiGetUsers(request, adminAuth.token);
        const disposable = users.find((u) => u.username === disposableUsername);
        if (disposable && disposable.is_active) {
          await apiUpdateUser(request, adminAuth.token, disposable.id, {
            is_active: false,
          });
        }
      } catch {
        // Best-effort cleanup
      }
    }
  });
});
