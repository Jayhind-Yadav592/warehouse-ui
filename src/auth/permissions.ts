import type { Role } from '../types/api';

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Admin',
  AUDITOR: 'Auditor',
  TECHNICIAN: 'Technician',
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  ADMIN: 'Full warehouse, dashboard, stock operations, and user administration access.',
  AUDITOR: 'Read-only access to warehouse map, pallet details, shuttle status, and auditor dashboard.',
  TECHNICIAN: 'Warehouse map, pallet details, shuttle status, and pallet load/unload operations.',
};

export function hasAnyRole(role: Role | undefined | null, allowed: readonly Role[]): boolean {
  return Boolean(role && allowed.includes(role));
}

export function canViewMap(role: Role | undefined | null): boolean {
  return hasAnyRole(role, ['ADMIN', 'AUDITOR', 'TECHNICIAN']);
}

export function canViewShuttle(role: Role | undefined | null): boolean {
  return hasAnyRole(role, ['ADMIN', 'AUDITOR', 'TECHNICIAN']);
}

export function canViewDashboard(role: Role | undefined | null): boolean {
  return hasAnyRole(role, ['ADMIN', 'AUDITOR']);
}

export function canManageUsers(role: Role | undefined | null): boolean {
  return hasAnyRole(role, ['ADMIN']);
}

export function canOperateStock(role: Role | undefined | null): boolean {
  return hasAnyRole(role, ['ADMIN', 'TECHNICIAN']);
}
