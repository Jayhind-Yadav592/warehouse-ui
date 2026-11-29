import { expect, test } from '@playwright/test';

import { getEvalCredentials } from './helpers/env';
import { loginViaUi, logoutViaUi } from './helpers/ui';

const AUTH_STORAGE_KEY = 'wareflow_auth_token';

test.describe('Authentication', () => {
  test('Admin, Auditor, and Technician can log in, see role-scoped UI, and log out cleanly', async ({
    page,
  }) => {
    const creds = getEvalCredentials();

    // Admin
    await loginViaUi(page, creds.admin);
    await expect(page.getByTestId('current-role')).toHaveText('Admin');
    await expect(page.getByTestId('nav-map')).toBeVisible();
    await expect(page.getByTestId('nav-shuttle')).toBeVisible();
    await expect(page.getByTestId('nav-dashboard')).toBeVisible();
    await expect(page.getByTestId('nav-users')).toBeVisible();

    await logoutViaUi(page);
    expect(
      await page.evaluate((key) => window.localStorage.getItem(key), AUTH_STORAGE_KEY),
    ).toBeNull();

    // Auditor
    await loginViaUi(page, creds.auditor);
    await expect(page.getByTestId('current-role')).toHaveText('Auditor');
    await expect(page.getByTestId('nav-map')).toBeVisible();
    await expect(page.getByTestId('nav-shuttle')).toBeVisible();
    await expect(page.getByTestId('nav-dashboard')).toBeVisible();
    await expect(page.getByTestId('nav-users')).toHaveCount(0);

    await logoutViaUi(page);
    expect(
      await page.evaluate((key) => window.localStorage.getItem(key), AUTH_STORAGE_KEY),
    ).toBeNull();

    // Technician
    await loginViaUi(page, creds.technician);
    await expect(page.getByTestId('current-role')).toHaveText('Technician');
    await expect(page.getByTestId('nav-map')).toBeVisible();
    await expect(page.getByTestId('nav-shuttle')).toBeVisible();
    await expect(page.getByTestId('nav-dashboard')).toHaveCount(0);
    await expect(page.getByTestId('nav-users')).toHaveCount(0);

    await logoutViaUi(page);
    expect(
      await page.evaluate((key) => window.localStorage.getItem(key), AUTH_STORAGE_KEY),
    ).toBeNull();
  });

  test('Invalid credentials show login-error and remain on /login', async ({ page }) => {
    const creds = getEvalCredentials();

    await page.goto('/login');
    await page.getByLabel('Username').fill(creds.technician.username);
    await page.getByLabel('Password').fill(`WrongPassword-${Date.now()}`);
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page.getByTestId('login-error')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
    expect(
      await page.evaluate((key) => window.localStorage.getItem(key), AUTH_STORAGE_KEY),
    ).toBeNull();
  });

  test('Expired or invalid token in localStorage triggers /api/auth/me/ 401, clears storage, and shows session-notice', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.evaluate((key) => {
      window.localStorage.setItem(key, `expired-invalid-token-${Date.now()}`);
    }, AUTH_STORAGE_KEY);

    const meResponsePromise = page.waitForResponse(
      (response) =>
        response.url().includes('/api/auth/me/') && response.status() === 401,
    );

    await page.goto('/map');
    const meResponse = await meResponsePromise;
    expect(meResponse.status()).toBe(401);

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByTestId('session-notice')).toBeVisible();
    expect(
      await page.evaluate((key) => window.localStorage.getItem(key), AUTH_STORAGE_KEY),
    ).toBeNull();
  });
});
