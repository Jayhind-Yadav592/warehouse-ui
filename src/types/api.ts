export type Role = 'ADMIN' | 'AUDITOR' | 'TECHNICIAN';

export type LocationType = 'TRANSFER' | 'STORAGE';

export type PalletStatus = 'ACTIVE' | 'UNLOADED';

export type MovementOperation = 'LOAD' | 'UNLOAD';

export interface AuthUser {
  id: number;
  username: string;
  role: Role;
  is_active: boolean;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  expires_at: string | null;
  user: AuthUser;
}

export interface LogoutResponse {
  detail: string;
}

export interface ApiErrorPayload {
  detail: string;
  code: string;
  errors: Record<string, unknown>;
}

export interface LocationPallet {
  id: number;
  pallet_number: string;
  barcode: string;
  item_name: string;
  quantity: number;
  status: PalletStatus;
  created_at: string;
  updated_at: string;
}

export interface WarehouseLocation {
  id: number;
  code: string;
  row: number;
  column: string;
  location_type: LocationType;
  is_occupied: boolean;
  pallet: LocationPallet | null;
}

export interface LocationsResponse {
  locations: WarehouseLocation[];
  occupied_count: number;
  free_count: number;
  total_capacity: number;
}

export interface Pallet {
  id: number;
  pallet_number: string;
  barcode: string;
  item_name: string;
  quantity: number;
  status: PalletStatus;
  current_location_code: string | null;
  created_at: string;
  updated_at: string;
}

export interface PalletListResponse {
  pallets: Pallet[];
  count: number;
}

export interface PalletMovement {
  id: number;
  operation: MovementOperation;
  pallet_id: number;
  pallet_number: string;
  barcode: string;
  item_name: string;
  quantity: number;
  source_code: string | null;
  destination_code: string | null;
  actor_username: string;
  timestamp: string;
}

export interface MovementListResponse {
  movements: PalletMovement[];
  count: number;
}

export interface PalletDetail extends Pallet {
  movements: PalletMovement[];
}

export interface LoadOperationPayload {
  pallet_number: string;
  barcode: string;
  item_name: string;
  quantity: number;
  destination: string;
}

export interface UnloadOperationPayload {
  location: string;
  pallet_id?: number | null;
}

export interface OperationResponse {
  detail: string;
  pallet: Pallet;
  movement: PalletMovement;
}

export interface ShuttleStatus {
  id: number;
  identifier: string;
  status: string;
  battery_percentage: number;
  updated_at: string;
}

export interface DailySnapshot {
  date: string;
  occupied_count: number;
  free_count: number;
  is_sample: boolean;
  notes: string;
}

export interface DashboardHistoryMetadata {
  title: string;
  daily_value_definition: string;
  live_state_relation: string;
  total_capacity: number;
  snapshot_count: number;
}

export interface DashboardSummaryResponse {
  total_capacity: number;
  occupied_count: number;
  free_count: number;
  utilization_percentage: number;
  history: DailySnapshot[];
  history_metadata: DashboardHistoryMetadata;
  active_pallets: Pallet[];
  recent_movements: PalletMovement[];
  shuttle: ShuttleStatus | null;
}

export interface UserRecord {
  id: number;
  username: string;
  role: Role;
  is_active: boolean;
  date_joined: string;
  last_login: string | null;
}

export interface CreateUserPayload {
  username: string;
  password: string;
  role: Extract<Role, 'AUDITOR' | 'TECHNICIAN'>;
  is_active?: boolean;
}

export interface UpdateUserPayload {
  role?: Role;
  is_active?: boolean;
  password?: string;
}

export interface DeactivateUserResponse {
  detail: string;
  user: UserRecord;
}

export interface HealthResponse {
  status: 'ok' | 'error';
  database: string;
}
