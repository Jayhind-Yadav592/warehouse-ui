import type { WarehouseLocation } from '../../types/api';

export const MAP_COLUMNS = ['A', 'B', 'C', 'D', 'E'] as const;
export const MAP_ROWS = [1, 2, 3, 4, 5] as const;
export const STORAGE_CAPACITY = 24;
export const MAP_POLL_INTERVAL_MS = 2200;

export type CellVisualStatus = 'transfer' | 'free' | 'occupied';

export function getCellStatus(location: WarehouseLocation): CellVisualStatus {
  if (location.location_type === 'TRANSFER') {
    return 'transfer';
  }
  return location.is_occupied ? 'occupied' : 'free';
}

export function buildCellAriaLabel(location: WarehouseLocation): string {
  if (location.location_type === 'TRANSFER') {
    return `Location ${location.code}, Transfer Point, non-storage`;
  }
  if (location.is_occupied && location.pallet) {
    return `Location ${location.code}, Storage slot, Occupied by pallet ${location.pallet.pallet_number} (${location.pallet.item_name})`;
  }
  return `Location ${location.code}, Storage slot, Free`;
}

export function sortLocationsRowMajor(
  locations: readonly WarehouseLocation[],
): WarehouseLocation[] {
  return [...locations].sort((a, b) => {
    if (a.row !== b.row) {
      return a.row - b.row;
    }
    return a.column.localeCompare(b.column);
  });
}

export function getFreeStorageLocations(
  locations: readonly WarehouseLocation[],
): WarehouseLocation[] {
  return sortLocationsRowMajor(locations).filter(
    (loc) => loc.location_type === 'STORAGE' && !loc.is_occupied,
  );
}
