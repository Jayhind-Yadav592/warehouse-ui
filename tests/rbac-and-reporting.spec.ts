import { expect, test } from '@playwright/test';

import {
  apiGetLocations,
  apiLoadPallet,
  apiLogin,
  buildApiEndpoint,
  findFreeStorageSlot,
  findOccupiedStorageLocation,
  safeCleanupSlot,
} from './helpers/api';
import { getEvalCredentials } from './helpers/env';
import { loginViaUi, logoutViaUi } from './helpers/ui';

test.describe('RBAC, Shuttle Status & Auditor Dashboard', () => {
  test('Shuttle status SH-01 is visible read-only for Admin, Auditor, and Technician with no edit buttons', async ({
    page,
  }) => {
    const creds = getEvalCredentials();

    for (const userCreds of [creds.admin, creds.auditor, creds.technician]) {
      await loginViaUi(page, userCreds);
      await page.getByTestId('nav-shuttle').click();

      await expect(page).toHaveURL(/\/shuttle$/);
      const shuttlePage = page.getByTestId('page-shuttle');
      await expect(shuttlePage).toBeVisible();
      await expect(page.getByTestId('shuttle-id')).toContainText('SH-01');
      await expect(page.getByTestId('shuttle-status')).toBeVisible();
      await expect(page.getByTestId('shuttle-battery')).toHaveText(/^\d+%$/);
      await expect(shuttlePage.getByRole('progressbar')).toBeVisible();

      // Only the Refresh button exists on the Shuttle page; zero edit/control buttons
      const buttonLabels = await shuttlePage
        .getByRole('button')
        .evaluateAll((buttons) =>
          buttons.map((btn) => (btn.textContent ?? '').trim()),
        );
      expect(buttonLabels).toEqual(['Refresh']);

      await logoutViaUi(page);
    }
  });

  test('Auditor is read-only in UI and receives 403 on write/admin APIs', async ({
    page,
    request,
  }) => {
    const creds = getEvalCredentials();
    const auditorAuth = await apiLogin(
      request,
      creds.auditor.username,
      creds.auditor.password,
    );
    const techAuth = await apiLogin(
      request,
      creds.technician.username,
      creds.technician.password,
    );

    let seededSlot: string | null = null;
    let seededPalletNumber: string | undefined;

    try {
      let locationsData = await apiGetLocations(request, auditorAuth.token);
      let occupiedLoc = findOccupiedStorageLocation(locationsData);
      const freeSlotCode = findFreeStorageSlot(locationsData);

      if (!occupiedLoc) {
        const unique = `${Date.now()}-AUD`;
        seededPalletNumber = `PLT-E2E-${unique}`;
        await apiLoadPallet(request, techAuth.token, {
          pallet_number: seededPalletNumber,
          barcode: `BC-E2E-${unique}`,
          item_name: 'E2E Auditor Read-Only Target',
          quantity: 3,
          destination: freeSlotCode,
        });
        seededSlot = freeSlotCode;
        locationsData = await apiGetLocations(request, auditorAuth.token);
        occupiedLoc =
          locationsData.locations.find((loc) => loc.code === freeSlotCode) ?? null;
      }

      const inspectFreeCode = findFreeStorageSlot(locationsData);
      if (!occupiedLoc) {
        throw new Error('Expected an occupied storage location for Auditor check.');
      }

      await loginViaUi(page, creds.auditor);

      // Zero Load/Unload actions on map
      await expect(page.getByTestId('open-load-btn')).toHaveCount(0);
      await page.getByTestId(`cell-${inspectFreeCode}`).click();
      await expect(page.getByTestId('load-into-cell-btn')).toHaveCount(0);

      await page.getByTestId(`cell-${occupiedLoc.code}`).click();
      await expect(page.getByTestId('pallet-detail-number')).toBeVisible();
      await expect(page.getByTestId('open-unload-btn')).toHaveCount(0);

      // Direct navigation to /users shows access-denied without logging out
      await page.goto('/users');
      await expect(page.getByTestId('access-denied')).toBeVisible();
      await expect(page.getByTestId('current-user')).toHaveText(
        creds.auditor.username,
      );

      // Direct API requests with Auditor token must all return 403
      const headers = {
        Authorization: `Bearer ${auditorAuth.token}`,
        Accept: 'application/json',
      };
      const unique = `${Date.now()}-AUD403`;

      const loadRes = await request.post(
        buildApiEndpoint('/api/operations/load/'),
        {
          headers,
          data: {
            pallet_number: `PLT-E2E-${unique}`,
            barcode: `BC-E2E-${unique}`,
            item_name: 'Blocked Auditor Load',
            quantity: 1,
            destination: inspectFreeCode,
          },
        },
      );
      expect(loadRes.status()).toBe(403);

      const unloadRes = await request.post(
        buildApiEndpoint('/api/operations/unload/'),
        {
          headers,
          data: { location: occupiedLoc.code },
        },
      );
      expect(unloadRes.status()).toBe(403);

      const listUsersRes = await request.get(buildApiEndpoint('/api/users/'), {
        headers,
      });
      expect(listUsersRes.status()).toBe(403);

      const createUserRes = await request.post(buildApiEndpoint('/api/users/'), {
        headers,
        data: {
          username: `blocked_aud_${Date.now()}`,
          password: 'BlockedPassword123!',
          role: 'TECHNICIAN',
        },
      });
      expect(createUserRes.status()).toBe(403);
    } finally {
      if (seededSlot) {
        await safeCleanupSlot(request, techAuth.token, seededSlot, seededPalletNumber);
      }
    }
  });

  test('Technician cannot see or access Dashboard or Users in UI or via API', async ({
    page,
    request,
  }) => {
    const creds = getEvalCredentials();
    const techAuth = await apiLogin(
      request,
      creds.technician.username,
      creds.technician.password,
    );

    await loginViaUi(page, creds.technician);
    await expect(page.getByTestId('nav-dashboard')).toHaveCount(0);
    await expect(page.getByTestId('nav-users')).toHaveCount(0);

    await page.goto('/dashboard');
    await expect(page.getByTestId('access-denied')).toBeVisible();
    await expect(page.getByTestId('current-user')).toHaveText(
      creds.technician.username,
    );

    await page.goto('/users');
    await expect(page.getByTestId('access-denied')).toBeVisible();
    await expect(page.getByTestId('current-user')).toHaveText(
      creds.technician.username,
    );

    const headers = {
      Authorization: `Bearer ${techAuth.token}`,
      Accept: 'application/json',
    };

    const summaryRes = await request.get(
      buildApiEndpoint('/api/dashboard/summary/'),
      { headers },
    );
    expect(summaryRes.status()).toBe(403);

    const usersRes = await request.get(buildApiEndpoint('/api/users/'), {
      headers,
    });
    expect(usersRes.status()).toBe(403);
  });

  test('Dashboard renders live KPIs, 7-bar SVG chart, disclaimer, and tables for Admin & Auditor; Admin can open Load dialog', async ({
    page,
  }) => {
    const creds = getEvalCredentials();

    for (const roleCase of [
      { role: 'ADMIN' as const, creds: creds.admin },
      { role: 'AUDITOR' as const, creds: creds.auditor },
    ]) {
      await loginViaUi(page, roleCase.creds);
      await page.getByTestId('nav-dashboard').click();
      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(page.getByTestId('page-dashboard')).toBeVisible();

      const occupiedText = await page
        .getByTestId('stat-occupied-count')
        .innerText();
      const freeText = await page.getByTestId('stat-free-count').innerText();
      const occMatch = occupiedText.match(/^(\d+)\s*\/\s*24$/);
      const freeMatch = freeText.match(/^(\d+)\s*\/\s*24$/);
      expect(occMatch).not.toBeNull();
      expect(freeMatch).not.toBeNull();
      expect(
        Number.parseInt(occMatch![1], 10) + Number.parseInt(freeMatch![1], 10),
      ).toBe(24);

      await expect(page.getByTestId('stat-utilization')).toHaveText(
        /^\d+(?:\.\d+)?%$/,
      );

      const chart = page.getByTestId('occupancy-history-chart');
      await expect(chart).toBeVisible();
      const bars = chart.locator('svg [role="button"]');
      await expect(bars).toHaveCount(7);

      // Verify SVG chart bars are interactive
      await bars.first().click();
      await expect(page.getByTestId('chart-active-day-detail')).toBeVisible();

      await expect(page.getByTestId('history-disclaimer')).toBeVisible();
      await expect(page.getByTestId('active-pallets-table')).toBeVisible();
      await expect(page.getByTestId('recent-movements-table')).toBeVisible();

      if (roleCase.role === 'ADMIN') {
        await page.getByTestId('nav-map').click();
        await expect(page.getByTestId('open-load-btn')).toBeVisible();
        await page.getByTestId('open-load-btn').click();
        const dialog = page.getByTestId('load-pallet-dialog');
        await expect(dialog).toBeVisible();
        await dialog.getByRole('button', { name: 'Cancel' }).click();
        await expect(dialog).toBeHidden();
      }

      await logoutViaUi(page);
    }
  });
});
