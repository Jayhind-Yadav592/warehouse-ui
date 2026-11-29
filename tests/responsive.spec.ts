import { expect, test, type Locator, type Page } from '@playwright/test';

import {
  apiGetLocations,
  apiLogin,
  findFreeStorageSlot,
  safeCleanupSlot,
} from './helpers/api';
import { getEvalCredentials } from './helpers/env';
import { loginViaUi, openMobileNavIfCollapsed } from './helpers/ui';

const COLUMNS = ['A', 'B', 'C', 'D', 'E'] as const;
const ROWS = [1, 2, 3, 4, 5] as const;

async function assertNoHorizontalOverflow(page: Page): Promise<void> {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
}

async function assertAllGridCellsAtLeast36Px(page: Page): Promise<void> {
  for (const row of ROWS) {
    for (const col of COLUMNS) {
      const box = await page.getByTestId(`cell-${col}${row}`).boundingBox();
      expect(box, `Bounding box missing for cell-${col}${row}`).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(36);
      expect(box!.height).toBeGreaterThanOrEqual(36);
    }
  }
}

async function assertFitsViewport(
  locator: Locator,
  viewport: { width: number; height: number },
  label: string,
): Promise<void> {
  const box = await locator.boundingBox();
  expect(box, `Bounding box missing for ${label}`).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height + 1);
}

test.describe('Responsive Desktop & Mobile Layouts', () => {
  test('Desktop 1280x800 renders cleanly across all routes with valid cell & chart bounds', async ({
    page,
  }) => {
    const creds = getEvalCredentials();
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/login');
    await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await loginViaUi(page, creds.admin);
    await expect(page.getByTestId('cell-A1')).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await assertAllGridCellsAtLeast36Px(page);

    await page.getByTestId('nav-shuttle').click();
    await expect(page.getByTestId('shuttle-id')).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await page.getByTestId('nav-dashboard').click();
    await expect(page.getByTestId('occupancy-history-chart')).toBeVisible();
    await assertNoHorizontalOverflow(page);
    const svgBox = await page
      .getByTestId('occupancy-history-chart')
      .locator('svg[role="img"]')
      .boundingBox();
    expect(svgBox).not.toBeNull();
    expect(svgBox!.width).toBeGreaterThan(0);
    expect(svgBox!.height).toBeGreaterThan(0);

    await page.getByTestId('nav-users').click();
    await expect(page.getByTestId('users-table')).toBeVisible();
    await assertNoHorizontalOverflow(page);
  });

  test('Mobile 390x844 supports drawer toggle, zero overflow, >=36px cells, SVG chart, and usable Load/Unload modals', async ({
    page,
    request,
  }) => {
    const creds = getEvalCredentials();
    const viewport = { width: 390, height: 844 };
    await page.setViewportSize(viewport);

    const adminAuth = await apiLogin(
      request,
      creds.admin.username,
      creds.admin.password,
    );
    const initialLocations = await apiGetLocations(request, adminAuth.token);
    const targetSlot = findFreeStorageSlot(initialLocations);
    const unique = `${Date.now()}-MOB`;
    const palletNumber = `PLT-E2E-${unique}`;
    const barcode = `BC-E2E-${unique}`;

    try {
      await page.goto('/login');
      await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible();
      await assertNoHorizontalOverflow(page);

      await loginViaUi(page, creds.admin);
      await expect(page.getByTestId('cell-A1')).toBeVisible();
      await assertNoHorizontalOverflow(page);
      await assertAllGridCellsAtLeast36Px(page);

      // Mobile drawer toggle -> /shuttle
      await openMobileNavIfCollapsed(page);
      await expect(page.getByTestId('nav-shuttle')).toBeVisible();
      await page.getByTestId('nav-shuttle').click();
      await expect(page).toHaveURL(/\/shuttle$/);
      await expect(page.getByTestId('shuttle-id')).toBeVisible();
      await assertNoHorizontalOverflow(page);

      // Drawer -> /dashboard
      await openMobileNavIfCollapsed(page);
      await page.getByTestId('nav-dashboard').click();
      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(page.getByTestId('occupancy-history-chart')).toBeVisible();
      await assertNoHorizontalOverflow(page);
      const svgBox = await page
        .getByTestId('occupancy-history-chart')
        .locator('svg[role="img"]')
        .boundingBox();
      expect(svgBox).not.toBeNull();
      expect(svgBox!.width).toBeGreaterThan(0);
      expect(svgBox!.height).toBeGreaterThan(0);

      // Drawer -> /users
      await openMobileNavIfCollapsed(page);
      await page.getByTestId('nav-users').click();
      await expect(page).toHaveURL(/\/users$/);
      await expect(page.getByTestId('users-table')).toBeVisible();
      await assertNoHorizontalOverflow(page);

      // Drawer -> /map & verify Load + Unload modals fit inside 390x844
      await openMobileNavIfCollapsed(page);
      await page.getByTestId('nav-map').click();
      await expect(page).toHaveURL(/\/map$/);
      await expect(page.getByTestId(`cell-${targetSlot}`)).toBeVisible();

      await page.getByTestId('open-load-btn').click();
      const loadDialog = page.getByTestId('load-pallet-dialog');
      await expect(loadDialog).toBeVisible();
      await assertFitsViewport(loadDialog, viewport, 'load-pallet-dialog');
      const loadSubmitBtn = loadDialog.getByTestId('load-submit-btn');
      await assertFitsViewport(loadSubmitBtn, viewport, 'load-submit-btn');

      await loadDialog.getByLabel('Pallet Number').fill(palletNumber);
      await loadDialog.getByLabel('Barcode').fill(barcode);
      await loadDialog.getByLabel('Item Name').fill('E2E Mobile Check');
      await loadDialog.getByLabel('Quantity').fill('2');
      await loadDialog.getByLabel('Destination').selectOption(targetSlot);
      await loadSubmitBtn.click();
      await expect(loadDialog).toBeHidden();

      await expect(page.getByTestId(`cell-${targetSlot}`)).toHaveAttribute(
        'data-status',
        'occupied',
      );
      await page.getByTestId(`cell-${targetSlot}`).click();
      await page.getByTestId('open-unload-btn').click();

      const unloadDialog = page.getByTestId('unload-confirm-dialog');
      await expect(unloadDialog).toBeVisible();
      await assertFitsViewport(unloadDialog, viewport, 'unload-confirm-dialog');
      const confirmUnloadBtn = unloadDialog.getByTestId('confirm-unload-btn');
      await assertFitsViewport(confirmUnloadBtn, viewport, 'confirm-unload-btn');

      await confirmUnloadBtn.click();
      await expect(unloadDialog).toBeHidden();
      await expect(page.getByTestId(`cell-${targetSlot}`)).toHaveAttribute(
        'data-status',
        'free',
      );
    } finally {
      await safeCleanupSlot(request, adminAuth.token, targetSlot, palletNumber);
    }
  });
});
