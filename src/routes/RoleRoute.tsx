import { Outlet } from 'react-router-dom';

import { useAuth } from '../auth/AuthContext';
import { hasAnyRole } from '../auth/permissions';
import { AccessDeniedPage } from '../pages/AccessDeniedPage';
import type { Role } from '../types/api';

export interface RoleRouteProps {
  allowedRoles: readonly Role[];
  featureName: string;
}

export function RoleRoute({ allowedRoles, featureName }: RoleRouteProps) {
  const { user } = useAuth();

  if (!user || !hasAnyRole(user.role, allowedRoles)) {
    return (
      <AccessDeniedPage
        featureName={featureName}
        requiredRoles={allowedRoles}
      />
    );
  }

  return <Outlet />;
}
