import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';

import { useApis } from '../auth/AuthContext';
import { Badge } from '../components/Badge';
import { Banner } from '../components/Banner';
import { Button } from '../components/Button';
import { Spinner } from '../components/Spinner';
import { ShuttleStatusCard } from '../features/shuttle/ShuttleStatusCard';
import sharedStyles from '../styles/shared.module.css';
import type { ShuttleStatus } from '../types/api';
import { isAbortError } from '../utils/format';

export function ShuttlePage() {
  const { shuttleApi } = useApis();

  const [shuttle, setShuttle] = useState<ShuttleStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadShuttle = useCallback(
    async (isManual = false, signal?: AbortSignal) => {
      if (isManual) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setErrorMessage(null);

      try {
        const data = await shuttleApi.get(signal);
        if (!signal?.aborted) {
          setShuttle(data);
        }
      } catch (error) {
        if (isAbortError(error) || signal?.aborted) {
          return;
        }
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Unable to retrieve shuttle status from the warehouse API.',
        );
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [shuttleApi],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadShuttle(false, controller.signal);
    return () => {
      controller.abort();
    };
  }, [loadShuttle]);

  return (
    <section className={sharedStyles.page} data-testid="page-shuttle">
      <div className={sharedStyles.pageHeader}>
        <div className={sharedStyles.headerTitleBlock}>
          <h1 className={sharedStyles.pageTitle}>Shuttle Status</h1>
          <p className={sharedStyles.pageSubtitle}>
            Database-backed shuttle identifier, operational status, and battery level.
          </p>
        </div>

        <div className={sharedStyles.headerActions}>
          <Badge variant="neutral">Read-Only · All Roles</Badge>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadShuttle(true)}
            loading={isRefreshing}
            leftIcon={<RefreshCw size={15} aria-hidden="true" />}
          >
            Refresh
          </Button>
        </div>
      </div>

      {isLoading && !shuttle ? (
        <div className={[sharedStyles.card, sharedStyles.loadingBox].join(' ')}>
          <Spinner size="lg" showLabel label="Loading shuttle status…" />
        </div>
      ) : errorMessage && !shuttle ? (
        <Banner
          variant="error"
          title="Shuttle status unavailable"
          action={
            <Button variant="primary" size="sm" onClick={() => void loadShuttle(false)}>
              Retry
            </Button>
          }
        >
          {errorMessage}
        </Banner>
      ) : shuttle ? (
        <>
          {errorMessage && (
            <Banner
              variant="error"
              action={
                <Button variant="secondary" size="sm" onClick={() => void loadShuttle(true)}>
                  Retry
                </Button>
              }
            >
              {errorMessage}
            </Banner>
          )}
          <ShuttleStatusCard shuttle={shuttle} />
        </>
      ) : null}
    </section>
  );
}
