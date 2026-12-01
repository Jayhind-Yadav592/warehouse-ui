import { Route, Routes } from 'react-router-dom';

import { AppShell } from '../components/AppShell';
import { DashboardPage } from '../pages/DashboardPage';
import { HomePage } from '../pages/HomePage';
import { LoginPage } from '../pages/LoginPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { ShuttlePage } from '../pages/ShuttlePage';
import { UsersPage } from '../pages/UsersPage';
import { WarehouseMapPage } from '../pages/WarehouseMapPage';
import { ProtectedRoute } from './ProtectedRoute';
import { RoleRoute } from './RoleRoute';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<LoginPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/map" element={<WarehouseMapPage />} />
          <Route path="/shuttle" element={<ShuttlePage />} />

          <Route
            element={
              <RoleRoute
                allowedRoles={['ADMIN', 'AUDITOR']}
                featureName="Auditor Dashboard"
              />
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
          </Route>

          <Route
            element={
              <RoleRoute
                allowedRoles={['ADMIN']}
                featureName="User Administration"
              />
            }
          >
            <Route path="/users" element={<UsersPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
