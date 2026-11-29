import { vi } from 'vitest';

import type {
  DashboardSummaryResponse,
  LocationPallet,
  LocationsResponse,
  Pallet,
  PalletDetail,
  PalletMovement,
  ShuttleStatus,
  UserRecord,
  WarehouseLocation,
} from '../types/api';

const COLUMNS = ['A', 'B', 'C', 'D', 'E'] as const;
const ROWS = [1, 2, 3, 4, 5] as const;

export function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function makeLocationPallet(overrides: Partial<LocationPallet> = {}): LocationPallet {
  return {
    id: 1,
    pallet_number: 'PAL-001',
    barcode: 'BC-10001',
    item_name: 'Stepper Motor Kit',
    quantity: 12,
    status: 'ACTIVE',
    created_at: '2026-11-28T10:00:00Z',
    updated_at: '2026-11-28T10:00:00Z',
    ...overrides,
  };
}

export function makeLocationsResponse(
  occupiedByCode: Record<string, LocationPallet> = {},
): LocationsResponse {
  const locations: WarehouseLocation[] = [];
  let idCounter = 1;

  for (const row of ROWS) {
    for (const column of COLUMNS) {
      const code = `${column}${row}`;
      const isTransfer = code === 'A1';
      const pallet = !isTransfer ? occupiedByCode[code] ?? null : null;
      locations.push({
        id: idCounter++,
        code,
        row,
        column,
        location_type: isTransfer ? 'TRANSFER' : 'STORAGE',
        is_occupied: pallet !== null,
        pallet,
      });
    }
  }

  const occupied_count = locations.filter(
    (loc) => loc.location_type === 'STORAGE' && loc.is_occupied,
  ).length;
  const total_capacity = 24;
  return {
    locations,
    occupied_count,
    free_count: total_capacity - occupied_count,
    total_capacity,
  };
}

export function makePalletDetail(overrides: Partial<PalletDetail> = {}): PalletDetail {
  return {
    id: 1,
    pallet_number: 'PAL-001',
    barcode: 'BC-10001',
    item_name: 'Stepper Motor Kit',
    quantity: 12,
    status: 'ACTIVE',
    current_location_code: 'B2',
    created_at: '2026-11-28T10:00:00Z',
    updated_at: '2026-11-28T10:00:00Z',
    movements: [
      {
        id: 101,
        operation: 'LOAD',
        pallet_id: 1,
        pallet_number: 'PAL-001',
        barcode: 'BC-10001',
        item_name: 'Stepper Motor Kit',
        quantity: 12,
        source_code: 'A1',
        destination_code: 'B2',
        actor_username: 'demo_technician',
        timestamp: '2026-11-28T10:00:00Z',
      },
    ],
    ...overrides,
  };
}

export function makeShuttleStatus(overrides: Partial<ShuttleStatus> = {}): ShuttleStatus {
  return {
    id: 1,
    identifier: 'SH-01',
    status: 'IDLE',
    battery_percentage: 87,
    updated_at: '2026-11-29T09:00:00Z',
    ...overrides,
  };
}

export function makeDashboardSummary(
  overrides: Partial<DashboardSummaryResponse> = {},
): DashboardSummaryResponse {
  const active_pallets: Pallet[] = [
    {
      id: 1,
      pallet_number: 'PAL-001',
      barcode: 'BC-10001',
      item_name: 'Stepper Motor Kit',
      quantity: 12,
      status: 'ACTIVE',
      current_location_code: 'B2',
      created_at: '2026-11-28T10:00:00Z',
      updated_at: '2026-11-28T10:00:00Z',
    },
    {
      id: 2,
      pallet_number: 'PAL-002',
      barcode: 'BC-10002',
      item_name: 'Linear Actuator',
      quantity: 6,
      status: 'ACTIVE',
      current_location_code: 'C3',
      created_at: '2026-11-28T11:30:00Z',
      updated_at: '2026-11-28T11:30:00Z',
    },
  ];

  const recent_movements: PalletMovement[] = [
    {
      id: 202,
      operation: 'LOAD',
      pallet_id: 2,
      pallet_number: 'PAL-002',
      barcode: 'BC-10002',
      item_name: 'Linear Actuator',
      quantity: 6,
      source_code: 'A1',
      destination_code: 'C3',
      actor_username: 'demo_technician',
      timestamp: '2026-11-28T11:30:00Z',
    },
    {
      id: 201,
      operation: 'UNLOAD',
      pallet_id: 9,
      pallet_number: 'PAL-000',
      barcode: 'BC-09999',
      item_name: 'Optical Sensor Pack',
      quantity: 4,
      source_code: 'D4',
      destination_code: 'A1',
      actor_username: 'demo_admin',
      timestamp: '2026-11-28T09:15:00Z',
    },
  ];

  return {
    total_capacity: 24,
    occupied_count: 4,
    free_count: 20,
    utilization_percentage: 16.7,
    history: [
      { date: '2026-11-22', occupied_count: 6, free_count: 18, is_sample: true, notes: 'Sample D-7' },
      { date: '2026-11-23', occupied_count: 9, free_count: 15, is_sample: true, notes: 'Sample D-6' },
      { date: '2026-11-24', occupied_count: 12, free_count: 12, is_sample: true, notes: 'Sample D-5' },
      { date: '2026-11-25', occupied_count: 10, free_count: 14, is_sample: true, notes: 'Sample D-4' },
      { date: '2026-11-26', occupied_count: 14, free_count: 10, is_sample: true, notes: 'Sample D-3' },
      { date: '2026-11-27', occupied_count: 11, free_count: 13, is_sample: true, notes: 'Sample D-2' },
      { date: '2026-11-28', occupied_count: 8, free_count: 16, is_sample: true, notes: 'Sample D-1' },
    ],
    history_metadata: {
      title: 'Sample 7-Day Historical Occupancy',
      daily_value_definition:
        'Each daily point records end-of-day occupied storage slots (0-24) and complementary free slots (24 - occupied), excluding transfer point A1.',
      live_state_relation:
        "The 7-day series displays reproducible sample history for prior completed days and may differ from today's live KPI counts, which are queried directly from active pallets in the database.",
      total_capacity: 24,
      snapshot_count: 7,
    },
    active_pallets,
    recent_movements,
    shuttle: makeShuttleStatus(),
    ...overrides,
  };
}

export function makeUsersList(): UserRecord[] {
  return [
    {
      id: 10,
      username: 'demo_admin',
      role: 'ADMIN',
      is_active: true,
      date_joined: '2026-11-20T08:00:00Z',
      last_login: '2026-11-29T08:00:00Z',
    },
    {
      id: 11,
      username: 'demo_auditor',
      role: 'AUDITOR',
      is_active: true,
      date_joined: '2026-11-20T08:05:00Z',
      last_login: null,
    },
    {
      id: 12,
      username: 'demo_technician',
      role: 'TECHNICIAN',
      is_active: true,
      date_joined: '2026-11-20T08:10:00Z',
      last_login: '2026-11-28T16:30:00Z',
    },
  ];
}

export function createDefaultRouteFetchMock() {
  const defaultLocations = makeLocationsResponse({
    B2: makeLocationPallet({ id: 1, pallet_number: 'PAL-001' }),
  });

  return vi.fn<typeof fetch>(async (input) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url.includes('/api/locations/')) {
      return jsonResponse(200, defaultLocations);
    }
    if (/\/api\/pallets\/\d+\//.test(url)) {
      return jsonResponse(200, makePalletDetail());
    }
    if (url.includes('/api/shuttle/')) {
      return jsonResponse(200, makeShuttleStatus());
    }
    if (url.includes('/api/dashboard/summary/')) {
      return jsonResponse(200, makeDashboardSummary());
    }
    if (url.includes('/api/users/')) {
      return jsonResponse(200, makeUsersList());
    }
    return jsonResponse(404, { detail: 'Not found.', code: 'not_found', errors: {} });
  });
}
