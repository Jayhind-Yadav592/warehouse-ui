import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiClient } from '../api/client';
import { AUTH_TOKEN_STORAGE_KEY, AuthProvider } from '../auth/AuthContext';
import { WarehouseMapPage } from '../pages/WarehouseMapPage';
import type { AuthUser, Role } from '../types/api';
import {
  jsonResponse,
  makeLocationPallet,
  makeLocationsResponse,
  makePalletDetail,
} from './fixtures';

afterEach(() => {
  vi.useRealTimers();
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    value: 'visible',
  });
});

function renderMapPage(
  fetchMock: ReturnType<typeof vi.fn<typeof fetch>>,
  role: Role = 'TECHNICIAN',
) {
  window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'tok-map');
  const client = new ApiClient({
    baseUrl: 'http://127.0.0.1:8000',
    fetchImpl: fetchMock,
  });
  const authService = {
    login: vi.fn(),
    me: vi.fn(
      async (): Promise<AuthUser> => ({
        id: 20,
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
        <WarehouseMapPage />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('WarehouseMapPage', () => {
  it('renders 25 cells A1–E5, legend, non-colour status labels, A1 transfer details, and occupied pallet details', async () => {
    const user = userEvent.setup();
    const palletB2 = makeLocationPallet({
      id: 7,
      pallet_number: 'PAL-707',
      barcode: 'BC-70700',
      item_name: 'Brushless Servo',
      quantity: 8,
    });
    const locationsPayload = makeLocationsResponse({ B2: palletB2 });
    const detailPayload = makePalletDetail({
      id: 7,
      pallet_number: 'PAL-707',
      barcode: 'BC-70700',
      item_name: 'Brushless Servo',
      quantity: 8,
      current_location_code: 'B2',
    });

    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/locations/')) {
        return jsonResponse(200, locationsPayload);
      }
      if (url.includes('/api/pallets/7/')) {
        return jsonResponse(200, detailPayload);
      }
      return jsonResponse(404, { detail: 'Not found', code: 'not_found', errors: {} });
    });

    renderMapPage(fetchMock, 'TECHNICIAN');

    expect(await screen.findByTestId('cell-A1')).toHaveAttribute('data-status', 'transfer');
    expect(screen.getByTestId('cell-B2')).toHaveAttribute('data-status', 'occupied');
    expect(screen.getByTestId('cell-C3')).toHaveAttribute('data-status', 'free');
    expect(screen.getByTestId('cell-E5')).toBeInTheDocument();

    const allCells = screen.getAllByTestId(/^cell-[A-E][1-5]$/);
    expect(allCells).toHaveLength(25);

    expect(screen.getByTestId('map-summary')).toHaveTextContent('Occupied: 1 / 24');
    expect(screen.getByTestId('map-summary')).toHaveTextContent('Free: 23 / 24');

    const legend = screen.getByTestId('warehouse-legend');
    expect(legend).toHaveTextContent(/transfer point \(a1/i);
    expect(legend).toHaveTextContent(/free \(green\)/i);
    expect(legend).toHaveTextContent(/occupied \(red\)/i);

    // Select A1 -> shows transfer-point-info with zero load/unload controls
    await user.click(screen.getByTestId('cell-A1'));
    expect(screen.getByTestId('transfer-point-info')).toBeInTheDocument();
    expect(screen.queryByTestId('load-into-cell-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('open-unload-btn')).not.toBeInTheDocument();

    // Select B2 -> shows pallet details and movement history
    await user.click(screen.getByTestId('cell-B2'));
    expect(screen.getByTestId('pallet-detail-number')).toHaveTextContent('PAL-707');
    expect(screen.getByTestId('pallet-detail-barcode')).toHaveTextContent('BC-70700');
    expect(screen.getByTestId('pallet-detail-item')).toHaveTextContent('Brushless Servo');
    expect(screen.getByTestId('pallet-detail-quantity')).toHaveTextContent('8');
    expect(await screen.findByText(/demo_technician/i)).toBeInTheDocument();
    expect(screen.getByTestId('open-unload-btn')).toBeInTheDocument();
  });

  it('keeps Auditor view strictly read-only with no load or unload buttons', async () => {
    const user = userEvent.setup();
    const palletB2 = makeLocationPallet({ id: 1, pallet_number: 'PAL-001' });
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/locations/')) {
        return jsonResponse(200, makeLocationsResponse({ B2: palletB2 }));
      }
      return jsonResponse(200, makePalletDetail());
    });

    renderMapPage(fetchMock, 'AUDITOR');

    expect(await screen.findByTestId('cell-A1')).toBeInTheDocument();
    expect(screen.queryByTestId('open-load-btn')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('cell-C3'));
    expect(screen.queryByTestId('load-into-cell-btn')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('cell-B2'));
    expect(screen.getByTestId('pallet-detail-number')).toHaveTextContent('PAL-001');
    expect(screen.queryByTestId('open-unload-btn')).not.toBeInTheDocument();
  });

  it('validates Load Pallet modal, excludes A1, preserves inputs on 409 conflict, and refreshes map on 201', async () => {
    const user = userEvent.setup();
    let currentLocations = makeLocationsResponse({});
    let loadCalls = 0;

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url.includes('/api/locations/')) {
        return jsonResponse(200, currentLocations);
      }
      if (url.includes('/api/operations/load/') && method === 'POST') {
        loadCalls += 1;
        if (loadCalls === 1) {
          return jsonResponse(409, {
            detail: 'Load operation conflicts with current warehouse state.',
            code: 'conflict',
            errors: {
              pallet_number: ["An active pallet with pallet number 'PAL-500' already exists."],
            },
          });
        }
        const loadedPallet = makeLocationPallet({
          id: 55,
          pallet_number: 'PAL-501',
          barcode: 'BC-500501',
          item_name: 'Conveyor Belt',
          quantity: 4,
        });
        currentLocations = makeLocationsResponse({ C4: loadedPallet });
        return jsonResponse(201, {
          detail: 'Pallet PAL-501 loaded into C4.',
          pallet: { ...loadedPallet, current_location_code: 'C4' },
          movement: {
            id: 300,
            operation: 'LOAD',
            pallet_id: 55,
            pallet_number: 'PAL-501',
            barcode: 'BC-500501',
            item_name: 'Conveyor Belt',
            quantity: 4,
            source_code: 'A1',
            destination_code: 'C4',
            actor_username: 'demo_technician',
            timestamp: '2026-11-29T10:00:00Z',
          },
        });
      }
      if (url.includes('/api/pallets/55/')) {
        return jsonResponse(
          200,
          makePalletDetail({
            id: 55,
            pallet_number: 'PAL-501',
            barcode: 'BC-500501',
            item_name: 'Conveyor Belt',
            quantity: 4,
            current_location_code: 'C4',
          }),
        );
      }
      return jsonResponse(404, { detail: 'Not found', code: 'not_found', errors: {} });
    });

    renderMapPage(fetchMock, 'TECHNICIAN');
    await screen.findByTestId('cell-C4');

    await user.click(screen.getByTestId('cell-C4'));
    await user.click(screen.getByTestId('load-into-cell-btn'));

    const dialog = screen.getByTestId('load-pallet-dialog');
    const destSelect = within(dialog).getByLabelText('Destination');
    const optionValues = Array.from(destSelect.querySelectorAll('option')).map(
      (opt) => opt.value,
    );
    expect(optionValues).not.toContain('A1');
    expect(destSelect).toHaveValue('C4');

    // Client validation rejects decimal quantity 1.5 without POSTing
    await user.type(within(dialog).getByLabelText('Pallet Number'), 'PAL-500');
    await user.type(within(dialog).getByLabelText('Barcode'), 'BC-500501');
    await user.type(within(dialog).getByLabelText('Item Name'), 'Conveyor Belt');
    const qtyInput = within(dialog).getByLabelText('Quantity');
    await user.clear(qtyInput);
    await user.type(qtyInput, '1.5');
    await user.click(within(dialog).getByTestId('load-submit-btn'));

    expect(within(dialog).getByTestId('load-form-error')).toBeInTheDocument();
    expect(loadCalls).toBe(0);

    // Fix quantity -> first POST returns 409 Conflict -> preserves ALL inputs
    await user.clear(qtyInput);
    await user.type(qtyInput, '4');
    await user.click(within(dialog).getByTestId('load-submit-btn'));

    expect(await within(dialog).findByTestId('load-form-error')).toHaveTextContent(
      /load operation conflicts with current warehouse state/i,
    );
    expect(
      within(dialog).getByText(
        /an active pallet with pallet number 'PAL-500' already exists/i,
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Pallet Number')).toHaveValue('PAL-500');
    expect(within(dialog).getByLabelText('Barcode')).toHaveValue('BC-500501');
    expect(within(dialog).getByLabelText('Item Name')).toHaveValue('Conveyor Belt');
    expect(within(dialog).getByLabelText('Quantity')).toHaveValue('4');

    // Change pallet number -> 201 succeeds, refreshes map, selects C4
    const palletInput = within(dialog).getByLabelText('Pallet Number');
    await user.clear(palletInput);
    await user.type(palletInput, 'PAL-501');
    await user.click(within(dialog).getByTestId('load-submit-btn'));

    expect(await screen.findByTestId('status-banner')).toHaveTextContent(
      'Pallet PAL-501 loaded into C4.',
    );
    expect(screen.queryByTestId('load-pallet-dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('cell-C4')).toHaveAttribute('data-status', 'occupied');
    expect(screen.getByTestId('pallet-detail-number')).toHaveTextContent('PAL-501');
  });

  it('supports Unload Cancel vs Confirm and removes pallet from active stock', async () => {
    const user = userEvent.setup();
    const palletB2 = makeLocationPallet({ id: 7, pallet_number: 'PAL-707' });
    let currentLocations = makeLocationsResponse({ B2: palletB2 });
    let unloadCalls = 0;

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url.includes('/api/locations/')) {
        return jsonResponse(200, currentLocations);
      }
      if (url.includes('/api/pallets/7/')) {
        return jsonResponse(200, makePalletDetail({ id: 7, pallet_number: 'PAL-707' }));
      }
      if (url.includes('/api/operations/unload/') && method === 'POST') {
        unloadCalls += 1;
        currentLocations = makeLocationsResponse({});
        return jsonResponse(200, {
          detail: 'Pallet PAL-707 unloaded from B2 to A1.',
          pallet: {
            id: 7,
            pallet_number: 'PAL-707',
            barcode: 'BC-10001',
            item_name: 'Stepper Motor Kit',
            quantity: 12,
            status: 'UNLOADED',
            current_location_code: null,
            created_at: '2026-11-28T10:00:00Z',
            updated_at: '2026-11-29T10:05:00Z',
          },
          movement: {
            id: 301,
            operation: 'UNLOAD',
            pallet_id: 7,
            pallet_number: 'PAL-707',
            barcode: 'BC-10001',
            item_name: 'Stepper Motor Kit',
            quantity: 12,
            source_code: 'B2',
            destination_code: 'A1',
            actor_username: 'demo_technician',
            timestamp: '2026-11-29T10:05:00Z',
          },
        });
      }
      return jsonResponse(404, { detail: 'Not found', code: 'not_found', errors: {} });
    });

    renderMapPage(fetchMock, 'ADMIN');
    await screen.findByTestId('cell-B2');

    await user.click(screen.getByTestId('cell-B2'));
    await user.click(screen.getByTestId('open-unload-btn'));
    expect(screen.getByTestId('unload-confirm-dialog')).toBeInTheDocument();

    // Cancel closes without calling unload API
    await user.click(screen.getByTestId('cancel-unload-btn'));
    expect(screen.queryByTestId('unload-confirm-dialog')).not.toBeInTheDocument();
    expect(unloadCalls).toBe(0);

    // Confirm unloads and frees B2
    await user.click(screen.getByTestId('open-unload-btn'));
    await user.click(screen.getByTestId('confirm-unload-btn'));

    expect(await screen.findByTestId('status-banner')).toHaveTextContent(
      'Pallet PAL-707 unloaded from B2 to A1.',
    );
    expect(unloadCalls).toBe(1);
    expect(screen.getByTestId('cell-B2')).toHaveAttribute('data-status', 'free');
    expect(screen.getByTestId('map-summary')).toHaveTextContent('Occupied: 0 / 24');
  });

  it('polls sequentially every 2200ms while visible, pauses when hidden, handles transient errors, and flags cross-session cell changes', async () => {
    vi.useFakeTimers();

    const palletB2 = makeLocationPallet({ id: 7, pallet_number: 'PAL-707' });
    let pollStep = 0;

    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/pallets/7/')) {
        return jsonResponse(200, makePalletDetail({ id: 7, pallet_number: 'PAL-707' }));
      }
      if (url.includes('/api/locations/')) {
        pollStep += 1;
        if (pollStep === 1) {
          return jsonResponse(200, makeLocationsResponse({ B2: palletB2 }));
        }
        if (pollStep === 2) {
          return jsonResponse(503, {
            detail: 'Transient error',
            code: 'server_error',
            errors: {},
          });
        }
        // Step 3+: B2 became free in another session!
        return jsonResponse(200, makeLocationsResponse({}));
      }
      return jsonResponse(404, { detail: 'Not found', code: 'not_found', errors: {} });
    });

    renderMapPage(fetchMock, 'TECHNICIAN');

    // Flush initial mount fetch
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByTestId('cell-B2')).toHaveAttribute('data-status', 'occupied');

    // Select B2 while occupied
    fireEvent.click(screen.getByTestId('cell-B2'));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByTestId('pallet-detail-number')).toHaveTextContent('PAL-707');

    // Advance 2200ms -> pollStep 2 fails transiently -> preserves last state + shows Reconnecting...
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2200);
    });

    expect(screen.getByTestId('reconnecting-indicator')).toHaveTextContent(
      /reconnecting/i,
    );
    expect(screen.getByTestId('cell-B2')).toHaveAttribute('data-status', 'occupied');

    // Hide tab -> advancing 5000ms must NOT trigger another poll
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'hidden',
    });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    const callsWhileHidden = fetchMock.mock.calls.filter(([u]) =>
      String(u).includes('/api/locations/'),
    ).length;

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });

    const callsAfterHiddenWait = fetchMock.mock.calls.filter(([u]) =>
      String(u).includes('/api/locations/'),
    ).length;
    expect(callsAfterHiddenWait).toBe(callsWhileHidden);

    // Return to visible -> immediately refreshes -> detects B2 became free -> status-banner!
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.queryByTestId('reconnecting-indicator')).not.toBeInTheDocument();
    expect(screen.getByTestId('cell-B2')).toHaveAttribute('data-status', 'free');
    expect(screen.getByTestId('status-banner')).toHaveTextContent(
      /location B2 was updated in another session and is now free/i,
    );

    // Window focus while visible also triggers an immediate refresh
    const beforeFocusCalls = fetchMock.mock.calls.filter(([u]) =>
      String(u).includes('/api/locations/'),
    ).length;
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
      await Promise.resolve();
      await Promise.resolve();
    });
    const afterFocusCalls = fetchMock.mock.calls.filter(([u]) =>
      String(u).includes('/api/locations/'),
    ).length;
    expect(afterFocusCalls).toBe(beforeFocusCalls + 1);
  });

  it('guards Load destination conflict and Unload stale-pallet state across live updates', async () => {
    vi.useFakeTimers();

    const palletB2 = makeLocationPallet({ id: 7, pallet_number: 'PAL-707' });
    const palletC3 = makeLocationPallet({ id: 8, pallet_number: 'PAL-808' });
    let phase: 'initial' | 'b2_freed' | 'c3_occupied' = 'initial';

    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/pallets/7/')) {
        return jsonResponse(200, makePalletDetail({ id: 7, pallet_number: 'PAL-707' }));
      }
      if (url.includes('/api/locations/')) {
        if (phase === 'initial') {
          return jsonResponse(200, makeLocationsResponse({ B2: palletB2 }));
        }
        if (phase === 'b2_freed') {
          return jsonResponse(200, makeLocationsResponse({}));
        }
        return jsonResponse(200, makeLocationsResponse({ C3: palletC3 }));
      }
      return jsonResponse(404, { detail: 'Not found', code: 'not_found', errors: {} });
    });

    renderMapPage(fetchMock, 'TECHNICIAN');
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    // Open Unload modal for B2, then B2 becomes free via poll -> confirm disabled & warning shown
    fireEvent.click(screen.getByTestId('cell-B2'));
    fireEvent.click(screen.getByTestId('open-unload-btn'));
    expect(screen.getByTestId('confirm-unload-btn')).toBeEnabled();

    phase = 'b2_freed';
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2200);
    });

    expect(screen.getByTestId('unload-stale-warning')).toBeInTheDocument();
    expect(screen.getByTestId('confirm-unload-btn')).toBeDisabled();

    fireEvent.click(screen.getByTestId('cancel-unload-btn'));

    // Open Load modal pre-filled with C3, type values, then C3 becomes occupied via poll -> inline warning & values preserved
    fireEvent.click(screen.getByTestId('cell-C3'));
    fireEvent.click(screen.getByTestId('load-into-cell-btn'));
    const loadDialog = screen.getByTestId('load-pallet-dialog');
    fireEvent.change(within(loadDialog).getByLabelText('Pallet Number'), {
      target: { value: 'PAL-KEEP' },
    });
    expect(within(loadDialog).getByLabelText('Destination')).toHaveValue('C3');

    phase = 'c3_occupied';
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2200);
    });

    expect(within(loadDialog).getByTestId('load-destination-conflict')).toHaveTextContent(
      /C3/,
    );
    expect(within(loadDialog).getByLabelText('Pallet Number')).toHaveValue('PAL-KEEP');
  });
});
