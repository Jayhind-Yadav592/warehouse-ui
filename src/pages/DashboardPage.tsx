import { useCallback, useEffect, useState } from 'react';
import { Activity, Bot, CheckCircle2, Package, RefreshCw } from 'lucide-react';

import { useApis } from '../auth/AuthContext';
import { Badge } from '../components/Badge';
import { Banner } from '../components/Banner';
import { Button } from '../components/Button';
import { Spinner } from '../components/Spinner';
import {
  ActivePalletsTable,
  RecentMovementsTable,
} from '../features/dashboard/DashboardTables';
import { FloorSlotMatrixCard } from '../features/dashboard/FloorSlotMatrixCard';
import { OccupancyHistoryChart } from '../features/dashboard/OccupancyHistoryChart';
import sharedStyles from '../styles/shared.module.css';
import type { DashboardSummaryResponse } from '../types/api';
import { isAbortError } from '../utils/format';
import styles from './DashboardPage.module.css';

export function DashboardPage() {
  const { dashboardApi } = useApis();

  const [summary, setSummary] = useState<DashboardSummaryResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadSummary = useCallback(
    async (isManual = false, signal?: AbortSignal) => {
      if (isManual) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setErrorMessage(null);

      try {
        const data = await dashboardApi.summary(signal);
        if (!signal?.aborted) {
          setSummary(data);
        }
      } catch (error) {
        if (isAbortError(error) || signal?.aborted) {
          return;
        }
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Unable to load auditor dashboard metrics.',
        );
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [dashboardApi],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadSummary(false, controller.signal);
    return () => {
      controller.abort();
    };
  }, [loadSummary]);

  const clampedUtilization = summary
    ? Math.max(0, Math.min(100, Number(summary.utilization_percentage) || 0))
    : 0;

  return (
    <section className={sharedStyles.page} data-testid="page-dashboard">
      <div className={sharedStyles.pageHeader}>
        <div className={sharedStyles.headerTitleBlock}>
          <h1 className={sharedStyles.pageTitle}>Auditor Dashboard</h1>
          <p className={sharedStyles.pageSubtitle}>
            Live warehouse capacity out of 24 storage slots, 7-day sample occupancy trend,
            and stock inspection tables.
          </p>
        </div>

        <div className={sharedStyles.headerActions}>
          <Badge variant="primary">Admin &amp; Auditor</Badge>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadSummary(true)}
            loading={isRefreshing}
            leftIcon={<RefreshCw size={15} aria-hidden="true" />}
          >
            Refresh
          </Button>
        </div>
      </div>

      {isLoading && !summary ? (
        <div className={[sharedStyles.card, sharedStyles.loadingBox].join(' ')}>
          <Spinner size="lg" showLabel label="Loading auditor dashboard…" />
        </div>
      ) : errorMessage && !summary ? (
        <Banner
          variant="error"
          title="Dashboard data unavailable"
          action={
            <Button variant="primary" size="sm" onClick={() => void loadSummary(false)}>
              Retry
            </Button>
          }
        >
          {errorMessage}
        </Banner>
      ) : summary ? (
        <>
          {errorMessage && (
            <Banner
              variant="error"
              action={
                <Button variant="secondary" size="sm" onClick={() => void loadSummary(true)}>
                  Retry
                </Button>
              }
            >
              {errorMessage}
            </Banner>
          )}

          <section className={styles.liveSection} aria-labelledby="live-state-heading">
            <div className={styles.sectionHeadingRow}>
              <h2 id="live-state-heading" className={styles.sectionHeading}>
                Live Warehouse State
              </h2>
              <Badge variant="success">Live Database Query</Badge>
            </div>

            <div className={styles.kpiGrid}>
              <article className={styles.kpiCard}>
                <div className={styles.kpiTop}>
                  <span>Occupied Storage Slots</span>
                  <span className={[styles.kpiIconChip, styles.chipOccupied].join(' ')}>
                    <Package size={16} aria-hidden="true" />
                  </span>
                </div>
                <div className={styles.kpiValueRow}>
                  <div
                    className={[styles.kpiValue, styles.kpiOccupied].join(' ')}
                    data-testid="stat-occupied-count"
                  >
                    {summary.occupied_count} / {summary.total_capacity}
                  </div>
                  <Badge variant="danger">In Use</Badge>
                </div>
                <p className={styles.kpiHint}>Active pallets across A2–E5</p>
              </article>

              <article className={styles.kpiCard}>
                <div className={styles.kpiTop}>
                  <span>Free Storage Slots</span>
                  <span className={[styles.kpiIconChip, styles.chipFree].join(' ')}>
                    <CheckCircle2 size={16} aria-hidden="true" />
                  </span>
                </div>
                <div className={styles.kpiValueRow}>
                  <div
                    className={[styles.kpiValue, styles.kpiFree].join(' ')}
                    data-testid="stat-free-count"
                  >
                    {summary.free_count} / {summary.total_capacity}
                  </div>
                  <Badge variant="success">Available</Badge>
                </div>
                <p className={styles.kpiHint}>Available capacity (excluding A1)</p>
              </article>

              <article className={styles.kpiCard}>
                <div className={styles.kpiTop}>
                  <span>Live Utilization</span>
                  <span className={[styles.kpiIconChip, styles.chipPrimary].join(' ')}>
                    <Activity size={16} aria-hidden="true" />
                  </span>
                </div>
                <div className={styles.kpiValueRow}>
                  <div className={styles.kpiValue} data-testid="stat-utilization">
                    {summary.utilization_percentage}%
                  </div>
                  <Badge variant="primary">Live Rate</Badge>
                </div>
                <div className={styles.miniTrack} aria-hidden="true">
                  <div
                    className={styles.miniFillPrimary}
                    style={{ width: `${clampedUtilization}%` }}
                  />
                </div>
                <p className={styles.kpiHint}>
                  Computed from {summary.total_capacity} storage cells
                </p>
              </article>

              <article className={styles.kpiCard} data-testid="dashboard-shuttle-card">
                <div className={styles.kpiTop}>
                  <span>Shuttle Snapshot</span>
                  <span className={[styles.kpiIconChip, styles.chipDark].join(' ')}>
                    <Bot size={16} aria-hidden="true" />
                  </span>
                </div>
                {summary.shuttle ? (
                  <>
                    <div className={styles.kpiValueRow}>
                      <div className={styles.kpiValue}>
                        {summary.shuttle.battery_percentage}%
                      </div>
                      <Badge variant="success">{summary.shuttle.status}</Badge>
                    </div>
                    <div className={styles.miniTrack} aria-hidden="true">
                      <div
                        className={styles.miniFillFree}
                        style={{
                          width: `${Math.max(
                            0,
                            Math.min(100, summary.shuttle.battery_percentage),
                          )}%`,
                        }}
                      />
                    </div>
                    <p className={styles.kpiHint}>
                      <strong className={sharedStyles.mono}>
                        {summary.shuttle.identifier}
                      </strong>{' '}
                      · {summary.shuttle.status}
                    </p>
                  </>
                ) : (
                  <>
                    <div className={styles.kpiValue}>—</div>
                    <p className={styles.kpiHint}>No shuttle telemetry found</p>
                  </>
                )}
              </article>
            </div>
          </section>

          <div className={styles.bentoGrid}>
            <FloorSlotMatrixCard
              activePallets={summary.active_pallets}
              occupiedCount={summary.occupied_count}
              freeCount={summary.free_count}
              totalCapacity={summary.total_capacity}
              utilizationPercentage={summary.utilization_percentage}
            />
            <OccupancyHistoryChart
              history={summary.history}
              metadata={summary.history_metadata}
            />
          </div>

          <div className={styles.tablesGrid}>
            <ActivePalletsTable pallets={summary.active_pallets} />
            <RecentMovementsTable movements={summary.recent_movements} />
          </div>
        </>
      ) : null}
    </section>
  );
}
