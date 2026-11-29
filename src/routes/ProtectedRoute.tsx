import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { useAuth } from '../auth/AuthContext';
import { Banner } from '../components/Banner';
import { Button } from '../components/Button';
import { Spinner } from '../components/Spinner';
import statusStyles from '../pages/StatusPage.module.css';

export function ProtectedRoute() {
  const {
    status,
    isAuthenticated,
    isColdStartSlow,
    hydrationError,
    retryHydration,
    resetInvalidSession,
  } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div className={statusStyles.centeredScreen} data-testid="auth-loading">
        <div className={statusStyles.card}>
          <Spinner size="lg" showLabel label="Verifying warehouse session…" />
          {isColdStartSlow && (
            <Banner variant="info" testId="cold-start-banner">
              Waking up the warehouse API server… Hosted free-tier servers can take up
              to 60 seconds after an idle period.
            </Banner>
          )}
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div
        className={statusStyles.centeredScreen}
        data-testid="auth-hydration-error"
      >
        <div className={statusStyles.card}>
          <Banner
            variant="error"
            title="Unable to verify your session"
            testId="hydration-error-banner"
          >
            {hydrationError ??
              'Could not reach the warehouse API to confirm your login session.'}
          </Banner>
          <div className={statusStyles.actions}>
            <Button variant="primary" onClick={retryHydration}>
              Retry Connection
            </Button>
            <Button variant="secondary" onClick={resetInvalidSession}>
              Return to Sign In
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}
