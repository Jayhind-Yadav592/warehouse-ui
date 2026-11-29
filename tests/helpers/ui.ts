import { expect, type Page } from '@playwright/test';

import type { UserCredentials } from './env';

/**
 * Log in through the WareFlow `/login` UI using semantic labels and wait for `/map`.
 */
export async function loginViaUi(page: Page, creds: UserCredentials): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Username').fill(creds.username);
  await page.getByLabel('Password').fill(creds.password);
  await page.getByRole('button', { name: /sign in/i }).click();

  await expect(page).toHaveURL(/\/map$/);
  await expect(page.getByTestId('page-map')).toBeVisible();
  await expect(page.getByTestId('current-user')).toHaveText(creds.username);

  const viewport = page.viewportSize();
  if (!viewport || viewport.width >= 768) {
    await expect(page.getByTestId('current-user')).toBeVisible();
  }
}

/**
 * Open the responsive mobile navigation drawer when the hamburger toggle is visible.
 */
export async function openMobileNavIfCollapsed(page: Page): Promise<void> {
  const openMenuBtn = page.getByRole('button', { name: /open navigation menu/i });
  if (await openMenuBtn.isVisible()) {
    await openMenuBtn.click();
    await expect(
      page.getByRole('button', { name: /close navigation menu/i }),
    ).toBeVisible();
  }
}

/**
 * Log out through the AppShell header (opening the mobile drawer if needed).
 */
export async function logoutViaUi(page: Page): Promise<void> {
  await openMobileNavIfCollapsed(page);
  await page.getByRole('button', { name: /log out/i }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible();
}
