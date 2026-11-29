import { expect, test } from '@playwright/test';

import {
  apiGetLocations,
  apiLoadPallet,
  apiLogin,
  buildApiEndpoint,
  findFreeStorageSlot,
  findOccupiedStorageLocation,
  safeCleanupSlot,
  type ApiWarehouseLocation,
} from './helpers/api';
import { getEvalCredentials } from './helpers/env';
import { loginViaUi } from './helpers/ui';

const COLUMNS = ['A', 'B', 'C', 'D', 'E'] as const;
const ROWS = [1, 2, 3, 4, 5] as const;

function parseSummaryCounts(summaryText: string): { occupied: number; free: number } {
  const occupiedMatch = summaryText.match(/Occupied:\s*(\d+)\s*\/\s*24/i);
  const freeMatch = summaryText.match(/Free:\s*(\d+)\s*\/\s*24/i);
  if (!occupiedMatch || !freeMatch) {
    throw new Error(`Unexpected map-summary text: "${summaryText}"`);
  }
  return {
    occupied: Number.parseInt(occupiedMatch[1], 10),
    free: Number.parseInt(freeMatch[1], 10),
  };
}

test.describe('Warehouse Map, Stock Operations & Cross-Session Sync', () => {
  test('renders 5x5 grid A1–E5, distinct A1 transfer point, legend, non-colour status labels, capacity counts, and occupied pallet details', async ({
    page,
    request,
  }) => {
    const creds = getEvalCredentials();
    const techAuth = await apiLogin(
      request,
      creds.technician.username,
      creds.technician.password,
    );

    let seededSlot: string | null = null;
    let seededPalletNumber: string | undefined;

    try {
      let locationsData = await apiGetLocations(request, techAuth.token);
      let occupiedLocation: ApiWarehouseLocation | null =
        findOccupiedStorageLocation(locationsData);

      if (!occupiedLocation) {
        const freeSlot = findFreeStorageSlot(locationsData);
        const unique = `${Date.now()}-SEED`;
        const palletNumber = `PLT-E2E-${unique}`;
        await apiLoadPallet(request, techAuth.token, {
          pallet_number: palletNumber,
          barcode: `BC-E2E-${unique}`,
          item_name: 'E2E Inspection Harness',
          quantity: 7,
          destination: freeSlot,
        });
        seededSlot = freeSlot;
        seededPalletNumber = palletNumber;
        locationsData = await apiGetLocations(request, techAuth.token);
        occupiedLocation =
          locationsData.locations.find((loc) => loc.code === freeSlot) ?? null;
      }

      if (!occupiedLocation || !occupiedLocation.pallet) {
        throw new Error('Expected at least one occupied storage cell for inspection.');
      }

      const freeSlotCode = findFreeStorageSlot(locationsData);

      await loginViaUi(page, creds.technician);

      for (const row of ROWS) {
        for (const col of COLUMNS) {
          const code = `${col}${row}`;
          await expect(page.getByTestId(`cell-${code}`)).toBeVisible();
        }
      }
      await expect(page.locator('button[data-testid^="cell-"]')).toHaveCount(25);

      // A1 transfer point & legend
      const cellA1 = page.getByTestId('cell-A1');
      await expect(cellA1).toHaveAttribute('data-status', 'transfer');
      await expect(cellA1).toContainText('Transfer');

      const legend = page.getByTestId('warehouse-legend');
      await expect(legend).toBeVisible();
      await expect(legend).toContainText(/Transfer Point/i);
      await expect(legend).toContainText(/Free \(Green\)/i);
      await expect(legend).toContainText(/Occupied \(Red\)/i);

      // Capacity counts sum to 24
      const summaryText = await page.getByTestId('map-summary').innerText();
      const counts = parseSummaryCounts(summaryText);
      expect(counts.occupied + counts.free).toBe(24);

      // Click A1 -> transfer info only, zero load/unload/tray-clear actions
      await cellA1.click();
      await expect(page.getByTestId('transfer-point-info')).toBeVisible();
      await expect(page.getByTestId('load-into-cell-btn')).toHaveCount(0);
      await expect(page.getByTestId('open-unload-btn')).toHaveCount(0);
      await expect(
        page.getByRole('button', { name: /tray|clear/i }),
      ).toHaveCount(0);

      // Free cell shows non-colour text label
      const freeCell = page.getByTestId(`cell-${freeSlotCode}`);
      await expect(freeCell).toHaveAttribute('data-status', 'free');
      await expect(freeCell).toContainText('Free');

      // Occupied cell shows non-colour text label & full pallet details on click
      const occupiedCell = page.getByTestId(`cell-${occupiedLocation.code}`);
      await expect(occupiedCell).toHaveAttribute('data-status', 'occupied');
      await expect(occupiedCell).toContainText('Occupied');

      await occupiedCell.click();
      await expect(page.getByTestId('pallet-detail-number')).toHaveText(
        occupiedLocation.pallet.pallet_number,
      );
      await expect(page.getByTestId('pallet-detail-barcode')).toHaveText(
        occupiedLocation.pallet.barcode,
      );
      await expect(page.getByTestId('pallet-detail-item')).toHaveText(
        occupiedLocation.pallet.item_name,
      );
      await expect(page.getByTestId('pallet-detail-quantity')).toHaveText(
        String(occupiedLocation.pallet.quantity),
      );
    } finally {
      if (seededSlot) {
        await safeCleanupSlot(request, techAuth.token, seededSlot, seededPalletNumber);
      }
    }
  });

  test('Technician loads unique pallet into free slot, persists across reload, cancels unload, and confirms unload', async ({
    page,
    request,
  }) => {
    const creds = getEvalCredentials();
    const techAuth = await apiLogin(
      request,
      creds.technician.username,
      creds.technician.password,
    );
    const baselineLocations = await apiGetLocations(request, techAuth.token);
    const baselineOccupied = baselineLocations.occupied_count;
    const targetSlot = findFreeStorageSlot(baselineLocations);

    const unique = `${Date.now()}-FLOW`;
    const palletNumber = `PLT-E2E-${unique}`;
    const barcode = `BC-E2E-${unique}`;
    const itemName = 'E2E Precision Actuator';
    const quantity = 14;

    try {
      await loginViaUi(page, creds.technician);
      await expect(page.getByTestId(`cell-${targetSlot}`)).toHaveAttribute(
        'data-status',
        'free',
      );

      // Open Load Pallet modal & submit
      await page.getByTestId('open-load-btn').click();
      const loadDialog = page.getByTestId('load-pallet-dialog');
      await expect(loadDialog).toBeVisible();

      await loadDialog.getByLabel('Pallet Number').fill(palletNumber);
      await loadDialog.getByLabel('Barcode').fill(barcode);
      await loadDialog.getByLabel('Item Name').fill(itemName);
      await loadDialog.getByLabel('Quantity').fill(String(quantity));
      await loadDialog.getByLabel('Destination').selectOption(targetSlot);

      await loadDialog.getByTestId('load-submit-btn').click();
      await expect(loadDialog).toBeHidden();
      await expect(page.getByTestId('status-banner')).toBeVisible();

      await expect(page.getByTestId(`cell-${targetSlot}`)).toHaveAttribute(
        'data-status',
        'occupied',
      );
      const afterLoadCounts = parseSummaryCounts(
        await page.getByTestId('map-summary').innerText(),
      );
      expect(afterLoadCounts.occupied).toBe(baselineOccupied + 1);
      expect(afterLoadCounts.free).toBe(24 - (baselineOccupied + 1));

      // Reload verifies DB persistence
      await page.reload();
      await expect(page.getByTestId(`cell-${targetSlot}`)).toHaveAttribute(
        'data-status',
        'occupied',
      );
      const afterReloadCounts = parseSummaryCounts(
        await page.getByTestId('map-summary').innerText(),
      );
      expect(afterReloadCounts.occupied).toBe(baselineOccupied + 1);

      // Select occupied cell & open Unload confirmation -> Cancel keeps pallet occupied
      await page.getByTestId(`cell-${targetSlot}`).click();
      await expect(page.getByTestId('pallet-detail-number')).toHaveText(palletNumber);

      await page.getByTestId('open-unload-btn').click();
      const unloadDialog = page.getByTestId('unload-confirm-dialog');
      await expect(unloadDialog).toBeVisible();
      await unloadDialog.getByTestId('cancel-unload-btn').click();
      await expect(unloadDialog).toBeHidden();

      await expect(page.getByTestId(`cell-${targetSlot}`)).toHaveAttribute(
        'data-status',
        'occupied',
      );
      const afterCancelCounts = parseSummaryCounts(
        await page.getByTestId('map-summary').innerText(),
      );
      expect(afterCancelCounts.occupied).toBe(baselineOccupied + 1);

      // Open Unload confirmation -> Confirm Unload frees slot & restores baseline count
      await page.getByTestId('open-unload-btn').click();
      await expect(unloadDialog).toBeVisible();
      await unloadDialog.getByTestId('confirm-unload-btn').click();
      await expect(unloadDialog).toBeHidden();
      await expect(page.getByTestId('status-banner')).toBeVisible();

      await expect(page.getByTestId(`cell-${targetSlot}`)).toHaveAttribute(
        'data-status',
        'free',
      );
      const afterUnloadCounts = parseSummaryCounts(
        await page.getByTestId('map-summary').innerText(),
      );
      expect(afterUnloadCounts.occupied).toBe(baselineOccupied);
      expect(afterUnloadCounts.free).toBe(24 - baselineOccupied);
    } finally {
      await safeCleanupSlot(request, techAuth.token, targetSlot, palletNumber);
    }
  });

  test('validates Load inputs, excludes A1 and occupied slots, rejects duplicates with 409 preserving inputs, and enforces API rules', async ({
    page,
    request,
  }) => {
    const creds = getEvalCredentials();
    const techAuth = await apiLogin(
      request,
      creds.technician.username,
      creds.technician.password,
    );

    const initialLocations = await apiGetLocations(request, techAuth.token);
    const occupiedSlot = findFreeStorageSlot(initialLocations);

    const uniqueDup = `${Date.now()}-DUP`;
    const dupPalletNumber = `PLT-E2E-${uniqueDup}`;
    const dupBarcode = `BC-E2E-${uniqueDup}`;

    let secondSlot: string | null = null;

    try {
      await apiLoadPallet(request, techAuth.token, {
        pallet_number: dupPalletNumber,
        barcode: dupBarcode,
        item_name: 'E2E Conflict Reference Pallet',
        quantity: 4,
        destination: occupiedSlot,
      });

      const updatedLocations = await apiGetLocations(request, techAuth.token);
      secondSlot = findFreeStorageSlot(updatedLocations);

      await loginViaUi(page, creds.technician);
      await page.getByTestId('open-load-btn').click();
      const loadDialog = page.getByTestId('load-pallet-dialog');
      await expect(loadDialog).toBeVisible();

      // A1 and occupiedSlot must be absent from Destination select options
      const destinationSelect = loadDialog.getByLabel('Destination');
      const optionValues = await destinationSelect
        .locator('option')
        .evaluateAll((opts) =>
          opts.map((opt) => (opt as HTMLOptionElement).value),
        );
      expect(optionValues).not.toContain('A1');
      expect(optionValues).not.toContain(occupiedSlot);
      expect(optionValues).toContain(secondSlot);

      // Blank barcode & zero quantity validation preserves inputs
      await loadDialog.getByLabel('Pallet Number').fill('PLT-E2E-KEEP-INPUT');
      await loadDialog.getByLabel('Barcode').fill('');
      await loadDialog.getByLabel('Item Name').fill('E2E Retained Item');
      await loadDialog.getByLabel('Quantity').fill('0');
      await destinationSelect.selectOption(secondSlot);
      await loadDialog.getByTestId('load-submit-btn').click();

      await expect(loadDialog.getByTestId('load-form-error')).toBeVisible();
      await expect(loadDialog.locator('#load-barcode-error')).toBeVisible();
      await expect(loadDialog.locator('#load-quantity-error')).toBeVisible();
      await expect(loadDialog.getByLabel('Pallet Number')).toHaveValue(
        'PLT-E2E-KEEP-INPUT',
      );
      await expect(loadDialog.getByLabel('Item Name')).toHaveValue(
        'E2E Retained Item',
      );
      await expect(loadDialog.getByLabel('Quantity')).toHaveValue('0');
      await expect(destinationSelect).toHaveValue(secondSlot);

      // Duplicate active pallet/barcode triggers 409 and preserves inputs
      await loadDialog.getByLabel('Pallet Number').fill(dupPalletNumber);
      await loadDialog.getByLabel('Barcode').fill(dupBarcode);
      await loadDialog.getByLabel('Item Name').fill('E2E Duplicate Attempt');
      await loadDialog.getByLabel('Quantity').fill('9');
      await destinationSelect.selectOption(secondSlot);

      const [conflictResponse] = await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes('/api/operations/load/') &&
            res.request().method() === 'POST',
        ),
        loadDialog.getByTestId('load-submit-btn').click(),
      ]);
      expect(conflictResponse.status()).toBe(409);

      await expect(loadDialog.getByTestId('load-form-error')).toBeVisible();
      await expect(loadDialog).toBeVisible();
      await expect(loadDialog.getByLabel('Pallet Number')).toHaveValue(
        dupPalletNumber,
      );
      await expect(loadDialog.getByLabel('Barcode')).toHaveValue(dupBarcode);
      await expect(loadDialog.getByLabel('Item Name')).toHaveValue(
        'E2E Duplicate Attempt',
      );
      await expect(loadDialog.getByLabel('Quantity')).toHaveValue('9');
      await expect(destinationSelect).toHaveValue(secondSlot);

      await loadDialog.getByRole('button', { name: 'Cancel' }).click();
      await expect(loadDialog).toBeHidden();

      // Direct API enforcement checks: A1 -> 400, occupied destination -> 409
      const uniqueApi = `${Date.now()}-API`;
      const resA1 = await request.post(buildApiEndpoint('/api/operations/load/'), {
        headers: {
          Authorization: `Bearer ${techAuth.token}`,
          Accept: 'application/json',
        },
        data: {
          pallet_number: `PLT-E2E-A1-${uniqueApi}`,
          barcode: `BC-E2E-A1-${uniqueApi}`,
          item_name: 'E2E A1 Rejection',
          quantity: 2,
          destination: 'A1',
        },
      });
      expect(resA1.status()).toBe(400);

      const resOccupied = await request.post(
        buildApiEndpoint('/api/operations/load/'),
        {
          headers: {
            Authorization: `Bearer ${techAuth.token}`,
            Accept: 'application/json',
          },
          data: {
            pallet_number: `PLT-E2E-OCC-${uniqueApi}`,
            barcode: `BC-E2E-OCC-${uniqueApi}`,
            item_name: 'E2E Occupied Rejection',
            quantity: 3,
            destination: occupiedSlot,
          },
        },
      );
      expect(resOccupied.status()).toBe(409);
    } finally {
      await safeCleanupSlot(request, techAuth.token, occupiedSlot, dupPalletNumber);
      if (secondSlot) {
        await safeCleanupSlot(request, techAuth.token, secondSlot);
      }
    }
  });

  test('reflects load and unload across two separate browser contexts within <= 5s without reload', async ({
    browser,
    request,
  }) => {
    const creds = getEvalCredentials();
    const techAuth = await apiLogin(
      request,
      creds.technician.username,
      creds.technician.password,
    );
    const locationsData = await apiGetLocations(request, techAuth.token);
    const targetSlot = findFreeStorageSlot(locationsData);

    const unique = `${Date.now()}-SYNC`;
    const palletNumber = `PLT-E2E-${unique}`;
    const barcode = `BC-E2E-${unique}`;

    const contextA = await browser.newContext();
    const contextB = await browser.newContext();

    try {
      const pageA = await contextA.newPage();
      const pageB = await contextB.newPage();

      await loginViaUi(pageA, creds.technician);
      await loginViaUi(pageB, creds.auditor);

      await expect(pageA.getByTestId(`cell-${targetSlot}`)).toHaveAttribute(
        'data-status',
        'free',
      );
      await expect(pageB.getByTestId(`cell-${targetSlot}`)).toHaveAttribute(
        'data-status',
        'free',
      );
      await expect(pageB.getByTestId('last-updated')).not.toHaveText(/—/);

      // Context A loads pallet
      await pageA.getByTestId('open-load-btn').click();
      const loadDialog = pageA.getByTestId('load-pallet-dialog');
      await loadDialog.getByLabel('Pallet Number').fill(palletNumber);
      await loadDialog.getByLabel('Barcode').fill(barcode);
      await loadDialog.getByLabel('Item Name').fill('E2E Cross-Session Pallet');
      await loadDialog.getByLabel('Quantity').fill('5');
      await loadDialog.getByLabel('Destination').selectOption(targetSlot);
      await loadDialog.getByTestId('load-submit-btn').click();
      await expect(loadDialog).toBeHidden();
      await expect(pageA.getByTestId(`cell-${targetSlot}`)).toHaveAttribute(
        'data-status',
        'occupied',
      );

      // Context B reflects occupied within <= 5s without reload
      await expect(pageB.getByTestId(`cell-${targetSlot}`)).toHaveAttribute(
        'data-status',
        'occupied',
        { timeout: 5_000 },
      );

      // Context A unloads pallet
      await pageA.getByTestId(`cell-${targetSlot}`).click();
      await pageA.getByTestId('open-unload-btn').click();
      await pageA.getByTestId('confirm-unload-btn').click();
      await expect(pageA.getByTestId(`cell-${targetSlot}`)).toHaveAttribute(
        'data-status',
        'free',
      );

      // Context B reflects free within <= 5s without reload
      await expect(pageB.getByTestId(`cell-${targetSlot}`)).toHaveAttribute(
        'data-status',
        'free',
        { timeout: 5_000 },
      );
    } finally {
      await safeCleanupSlot(request, techAuth.token, targetSlot, palletNumber);
      await contextA.close();
      await contextB.close();
    }
  });
});
