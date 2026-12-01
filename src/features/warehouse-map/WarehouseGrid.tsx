import { Fragment } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Package,
  Plus,
  RefreshCw,
  WifiOff,
} from 'lucide-react';

import { Button } from '../../components/Button';
import type { WarehouseLocation } from '../../types/api';
import { formatTimeOnly } from '../../utils/format';
import {
  buildCellAriaLabel,
  getCellStatus,
  MAP_COLUMNS,
  MAP_ROWS,
  STORAGE_CAPACITY,
} from './warehouseMapUtils';
import styles from './WarehouseGrid.module.css';

export interface WarehouseGridProps {
  locations: WarehouseLocation[];
  occupiedCount: number;
  freeCount: number;
  totalCapacity?: number;
  selectedLocationCode: string | null;
  onSelectLocation: (code: string) => void;
  canOperateStock: boolean;
  onOpenLoadModal: () => void;
  onManualRefresh: () => void;
  isManualRefreshing: boolean;
  isReconnecting: boolean;
  isPageVisible: boolean;
  lastUpdated: Date | null;
}

export function WarehouseGrid({
  locations,
  occupiedCount,
  freeCount,
  totalCapacity = STORAGE_CAPACITY,
  selectedLocationCode,
  onSelectLocation,
  canOperateStock,
  onOpenLoadModal,
  onManualRefresh,
  isManualRefreshing,
  isReconnecting,
  isPageVisible,
  lastUpdated,
}: WarehouseGridProps) {
  const byCode = new Map(locations.map((loc) => [loc.code, loc]));
  const utilizationPct =
    totalCapacity > 0 ? Math.round((occupiedCount / totalCapacity) * 100) : 0;

  return (
    <div className={styles.wrapper}>
      <div className={styles.summaryBar} data-testid="map-summary">
        <div className={styles.summaryMetricsCol}>
          <div className={styles.countsGroup}>
            <span className={[styles.countPill, styles.countOccupied].join(' ')}>
              <Package size={15} aria-hidden="true" />
              <span>
                Occupied: {occupiedCount} / {totalCapacity}
              </span>
            </span>
            <span className={[styles.countPill, styles.countFree].join(' ')}>
              <CheckCircle2 size={15} aria-hidden="true" />
              <span>
                Free: {freeCount} / {totalCapacity}
              </span>
            </span>
          </div>
          <div className={styles.utilizationRow}>
            <div className={styles.capacityTrack} aria-hidden="true">
              <div
                className={styles.capacityFill}
                style={{ width: `${Math.max(0, Math.min(100, utilizationPct))}%` }}
              />
            </div>
            <span className={styles.utilizationLabel}>{utilizationPct}% filled</span>
          </div>
        </div>

        <div className={styles.summaryActions}>
          <Button
            variant="secondary"
            size="sm"
            onClick={onManualRefresh}
            loading={isManualRefreshing}
            leftIcon={<RefreshCw size={15} aria-hidden="true" />}
          >
            Refresh
          </Button>
          {canOperateStock && (
            <Button
              variant="primary"
              size="sm"
              onClick={onOpenLoadModal}
              data-testid="open-load-btn"
              leftIcon={<Plus size={16} aria-hidden="true" />}
            >
              Load Pallet
            </Button>
          )}
        </div>
      </div>

      <div className={styles.syncMetaBar}>
        <div className={styles.syncIndicator}>
          {isReconnecting ? (
            <span
              className={styles.reconnectingBadge}
              data-testid="reconnecting-indicator"
              role="status"
              aria-live="polite"
            >
              <WifiOff size={14} aria-hidden="true" />
              <span>Reconnecting… (showing last known state)</span>
            </span>
          ) : (
            <span className={styles.syncLivePill}>
              <span className={styles.syncLiveDot} aria-hidden="true" />
              <span>
                {isPageVisible ? 'Live · auto-refreshing' : 'Sync paused while tab hidden'}
              </span>
            </span>
          )}
        </div>

        <div className={styles.lastUpdatedText} data-testid="last-updated">
          Last updated:{' '}
          {lastUpdated ? (
            <time dateTime={lastUpdated.toISOString()} className={styles.lastUpdatedTime}>
              {formatTimeOnly(lastUpdated)}
            </time>
          ) : (
            '—'
          )}
        </div>
      </div>

      <div
        className={styles.legend}
        data-testid="warehouse-legend"
        aria-label="Warehouse grid status legend"
      >
        <span className={[styles.legendItem, styles.legendTransfer].join(' ')}>
          <ArrowLeftRight size={14} aria-hidden="true" />
          <span>Transfer Point (A1 · Non-storage)</span>
        </span>
        <span className={[styles.legendItem, styles.legendFree].join(' ')}>
          <CheckCircle2 size={14} aria-hidden="true" />
          <span>Free (Green)</span>
        </span>
        <span className={[styles.legendItem, styles.legendOccupied].join(' ')}>
          <Package size={14} aria-hidden="true" />
          <span>Occupied (Red)</span>
        </span>
      </div>

      <div className={styles.floorBezel}>
        <div
          className={styles.gridMatrix}
          role="group"
          aria-label="5 by 5 warehouse floor grid A1 to E5"
        >
          <div className={styles.cornerHeader} aria-hidden="true">
            #
          </div>
          {MAP_COLUMNS.map((col) => (
            <div key={col} className={styles.colHeader} aria-hidden="true">
              {col}
            </div>
          ))}

          {MAP_ROWS.map((row) => (
            <Fragment key={row}>
              <div className={styles.rowHeader} aria-hidden="true">
                {row}
              </div>
              {MAP_COLUMNS.map((col) => {
                const code = `${col}${row}`;
                const loc = byCode.get(code);
                if (!loc) {
                  return (
                    <div key={code} className={styles.cell} aria-hidden="true">
                      {code}
                    </div>
                  );
                }
                const status = getCellStatus(loc);
                const isSelected = selectedLocationCode === loc.code;

                const statusClass =
                  status === 'transfer'
                    ? styles.cellTransfer
                    : status === 'occupied'
                      ? styles.cellOccupied
                      : styles.cellFree;

                const StatusIcon =
                  status === 'transfer'
                    ? ArrowLeftRight
                    : status === 'occupied'
                      ? Package
                      : CheckCircle2;

                const statusText =
                  status === 'transfer'
                    ? 'Transfer'
                    : status === 'occupied'
                      ? 'Occupied'
                      : 'Free';

                return (
                  <button
                    key={loc.code}
                    type="button"
                    data-testid={`cell-${loc.code}`}
                    data-status={status}
                    aria-label={buildCellAriaLabel(loc)}
                    aria-pressed={isSelected}
                    onClick={() => onSelectLocation(loc.code)}
                    className={[
                      styles.cell,
                      statusClass,
                      isSelected ? styles.cellSelected : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <span className={styles.cellTop}>
                      <StatusIcon size={13} aria-hidden="true" />
                      <span className={styles.cellCode}>{loc.code}</span>
                    </span>
                    <span className={styles.cellStatusText}>{statusText}</span>
                    {status === 'occupied' && loc.pallet && (
                      <span className={styles.cellPallet} title={loc.pallet.pallet_number}>
                        {loc.pallet.pallet_number}
                      </span>
                    )}
                  </button>
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}
