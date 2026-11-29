import type { APIRequestContext, APIResponse } from '@playwright/test';

import { getApiBaseUrl } from './env';

export type ApiRole = 'ADMIN' | 'AUDITOR' | 'TECHNICIAN';

export interface ApiAuthUser {
  id: number;
  username: string;
  role: ApiRole;
  is_active: boolean;
}

export interface ApiLoginResult {
  token: string;
  expires_at: string | null;
  user: ApiAuthUser;
}

export interface ApiLocationPallet {
  id: number;
  pallet_number: string;
  barcode: string;
  item_name: string;
  quantity: number;
  status: 'ACTIVE' | 'UNLOADED';
  created_at: string;
  updated_at: string;
}

export interface ApiWarehouseLocation {
  id: number;
  code: string;
  row: number;
  column: string;
  location_type: 'TRANSFER' | 'STORAGE';
  is_occupied: boolean;
  pallet: ApiLocationPallet | null;
}

export interface ApiLocationsResponse {
  locations: ApiWarehouseLocation[];
  occupied_count: number;
  free_count: number;
  total_capacity: number;
}

export interface ApiLoadPayload {
  pallet_number: string;
  barcode: string;
  item_name: string;
  quantity: number;
  destination: string;
}

export interface ApiUnloadPayload {
  location: string;
  pallet_id?: number;
}

export interface ApiPallet {
  id: number;
  pallet_number: string;
  barcode: string;
  item_name: string;
  quantity: number;
  status: 'ACTIVE' | 'UNLOADED';
  current_location_code: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiOperationResponse {
  detail: string;
  pallet: ApiPallet;
  movement: {
    id: number;
    operation: 'LOAD' | 'UNLOAD';
    source_code: string | null;
    destination_code: string | null;
    actor_username: string;
    timestamp: string;
  };
}

export interface ApiUserRecord {
  id: number;
  username: string;
  role: ApiRole;
  is_active: boolean;
  date_joined: string;
  last_login: string | null;
}

export interface ApiCreateUserPayload {
  username: string;
  password: string;
  role: Extract<ApiRole, 'AUDITOR' | 'TECHNICIAN'>;
  is_active?: boolean;
}

export interface ApiUpdateUserPayload {
  role?: ApiRole;
  is_active?: boolean;
  password?: string;
}

export function buildApiEndpoint(path: string): string {
  const base = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}

function authHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
  };
}

async function assertOkJson<T>(response: APIResponse, actionLabel: string): Promise<T> {
  if (!response.ok()) {
    const bodyText = await response.text();
    throw new Error(
      `${actionLabel} failed with HTTP ${response.status()}: ${bodyText}`,
    );
  }
  return (await response.json()) as T;
}

export async function apiLogin(
  request: APIRequestContext,
  username: string,
  password: string,
): Promise<ApiLoginResult> {
  const response = await request.post(buildApiEndpoint('/api/auth/login/'), {
    data: { username, password },
    headers: { Accept: 'application/json' },
  });
  return assertOkJson<ApiLoginResult>(response, `apiLogin(${username})`);
}

export async function apiGetLocations(
  request: APIRequestContext,
  token: string,
): Promise<ApiLocationsResponse> {
  const response = await request.get(buildApiEndpoint('/api/locations/'), {
    headers: authHeaders(token),
  });
  return assertOkJson<ApiLocationsResponse>(response, 'apiGetLocations');
}

export async function apiLoadPallet(
  request: APIRequestContext,
  token: string,
  payload: ApiLoadPayload,
): Promise<ApiOperationResponse> {
  const response = await request.post(buildApiEndpoint('/api/operations/load/'), {
    headers: authHeaders(token),
    data: payload,
  });
  return assertOkJson<ApiOperationResponse>(
    response,
    `apiLoadPallet(${payload.pallet_number} -> ${payload.destination})`,
  );
}

export async function apiUnloadPallet(
  request: APIRequestContext,
  token: string,
  payload: ApiUnloadPayload,
): Promise<ApiOperationResponse> {
  const response = await request.post(buildApiEndpoint('/api/operations/unload/'), {
    headers: authHeaders(token),
    data: payload,
  });
  return assertOkJson<ApiOperationResponse>(
    response,
    `apiUnloadPallet(${payload.location})`,
  );
}

export async function apiGetUsers(
  request: APIRequestContext,
  token: string,
): Promise<ApiUserRecord[]> {
  const response = await request.get(buildApiEndpoint('/api/users/'), {
    headers: authHeaders(token),
  });
  return assertOkJson<ApiUserRecord[]>(response, 'apiGetUsers');
}

export async function apiUpdateUser(
  request: APIRequestContext,
  token: string,
  userId: number,
  payload: ApiUpdateUserPayload,
): Promise<ApiUserRecord> {
  const response = await request.patch(buildApiEndpoint(`/api/users/${userId}/`), {
    headers: authHeaders(token),
    data: payload,
  });
  return assertOkJson<ApiUserRecord>(response, `apiUpdateUser(${userId})`);
}

/**
 * Dynamically locate any currently free storage slot (`A2`–`E5`, never `A1`).
 */
export function findFreeStorageSlot(
  locationsInput: ApiLocationsResponse | readonly ApiWarehouseLocation[],
): string {
  const locations = Array.isArray(locationsInput)
    ? locationsInput
    : (locationsInput as ApiLocationsResponse).locations;

  const freeLoc = locations.find(
    (loc) => loc.location_type === 'STORAGE' && !loc.is_occupied && loc.code !== 'A1',
  );

  if (!freeLoc) {
    throw new Error('No free storage slots (A2–E5) are currently available.');
  }

  return freeLoc.code;
}

/**
 * Dynamically locate a currently occupied storage slot (`A2`–`E5`), or `null` if none.
 */
export function findOccupiedStorageLocation(
  locationsInput: ApiLocationsResponse | readonly ApiWarehouseLocation[],
): ApiWarehouseLocation | null {
  const locations = Array.isArray(locationsInput)
    ? locationsInput
    : (locationsInput as ApiLocationsResponse).locations;

  return (
    locations.find(
      (loc) =>
        loc.location_type === 'STORAGE' &&
        loc.is_occupied &&
        loc.pallet !== null,
    ) ?? null
  );
}

/**
 * Best-effort cleanup helper for `try/finally` blocks: unloads a slot only if it is
 * still occupied (and matches `expectedPalletNumber` when supplied).
 */
export async function safeCleanupSlot(
  request: APIRequestContext,
  token: string,
  locationCode: string,
  expectedPalletNumber?: string,
): Promise<void> {
  try {
    const locationsData = await apiGetLocations(request, token);
    const target = locationsData.locations.find((loc) => loc.code === locationCode);
    if (!target || !target.is_occupied || !target.pallet) {
      return;
    }
    if (
      expectedPalletNumber &&
      target.pallet.pallet_number !== expectedPalletNumber
    ) {
      return;
    }
    await apiUnloadPallet(request, token, {
      location: locationCode,
      pallet_id: target.pallet.id,
    });
  } catch {
    // Cleanup is best-effort so real test failures are never masked.
  }
}
