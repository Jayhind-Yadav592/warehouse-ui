import { ArrowUpRight } from 'lucide-react';

import type { Pallet } from '../../types/api';
import { MAP_COLUMNS, MAP_ROWS } from '../warehouse-map/warehouseMapUtils';
import styles from './FloorSlotMatrixCard.module.css';

interface FloorSlotMatrixCardProps {
  activePallets: Pallet[];
  occupiedCount: number;
  freeCount: number;
  totalCapacity: number;
  utilizationPercentage: number;
}

const ROW_SCALE_LABELS = ['R1', 'R2', 'R3', 'R4', 'R5'] as const;

export function FloorSlotMatrixCard({
  activePallets,
  occupiedCount,
  freeCount,
  totalCapacity,
  utilizationPercentage,
}: FloorSlotMatrixCardProps) {
  const occupiedByCode = new Map<string, Pallet>();
  for (const pallet of activePallets) {
    if (pallet.current_location_code) {
      occupiedByCode.set(pallet.current_location_code, pallet);
    }
  }

  const slots = MAP_ROWS.flatMap((row) =>
    MAP_COLUMNS.map((col) => `${col}${row}`).filter((code) => code !== 'A1'),
  );

  const rowBreakdown = MAP_ROWS.map((row) => {
    const rowSlots = MAP_COLUMNS.map((col) => `${col}${row}`).filter(
      (code) => code !== 'A1',
    );
    const occupied = rowSlots.filter((code) => occupiedByCode.has(code)).length;
    return {
      row,
      label: `Row ${row}`,
      range: row === 1 ? 'B1–E1' : `A${row}–E${row}`,
      occupied,
      total: rowSlots.length,
    };
  });

  return (
    <section
      className={styles.card}
      aria-labelledby="floor-matrix-heading"
      data-testid="dashboard-floor-matrix"
    >
      <div className={styles.header}>
        <div>
          <h3 id="floor-matrix-heading" className={styles.title}>
            Floor Slot Occupancy Matrix
          </h3>
          <p className={styles.subtitle}>24 storage slots (A2–E5) from live database</p>
        </div>
        <span className={styles.scopeChip}>A2–E5 · Live</span>
      </div>

      <div className={styles.body}>
        <div className={styles.summaryCol}>
          <div className={styles.metricBlock}>
            <div className={styles.metricRow}>
              <span className={styles.metricValue}>
                {utilizationPercentage.toFixed(1)}%
              </span>
              <span className={styles.metricIcon} aria-hidden="true">
                <ArrowUpRight size={14} />
              </span>
            </div>
            <p className={styles.metricLabel}>Active bay utilization</p>
            <p className={styles.metricMeta}>
              {occupiedCount} occupied · {freeCount} of {totalCapacity} free
            </p>
          </div>

          <ul className={styles.legendList}>
            <li className={styles.legendItem}>
              <span
                className={[styles.legendSwatch, styles.swatchOccupied].join(' ')}
                aria-hidden="true"
              />
              <span>Occupied slots ({occupiedCount})</span>
            </li>
            <li className={styles.legendItem}>
              <span
                className={[styles.legendSwatch, styles.swatchFree].join(' ')}
                aria-hidden="true"
              />
              <span>Available slots ({freeCount})</span>
            </li>
          </ul>
        </div>

        <div className={styles.matrixArea}>
          <div className={styles.matrixGrid} role="list" aria-label="24 floor storage bays">
            {slots.map((code) => {
              const pallet = occupiedByCode.get(code);
              const isOccupied = Boolean(pallet);
              return (
                <div
                  key={code}
                  role="listitem"
                  className={[
                    styles.slotBlock,
                    isOccupied ? styles.slotOccupied : styles.slotFree,
                  ].join(' ')}
                  title={
                    pallet
                      ? `${code} · Occupied by ${pallet.pallet_number} (${pallet.item_name})`
                      : `${code} · Available storage slot`
                  }
                  aria-label={
                    pallet
                      ? `Slot ${code}: Occupied by pallet ${pallet.pallet_number}`
                      : `Slot ${code}: Free`
                  }
                >
                  <span className={styles.slotCode}>{code}</span>
                </div>
              );
            })}
          </div>

          <div className={styles.rowAxis} aria-hidden="true">
            {ROW_SCALE_LABELS.map((label) => (
              <div key={label} className={styles.rowTick}>
                <span className={styles.rowTickLine} />
                <span>{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className={styles.rowTelemetry}>
        <div className={styles.telemetryHeading}>Live Row Fill Breakdown</div>
        <div className={styles.telemetryBars}>
          {rowBreakdown.map((item) => {
            const pct = Math.round((item.occupied / item.total) * 100);
            return (
              <div key={item.row} className={styles.telemetryRow}>
                <span className={styles.telemetryLabel}>
                  {item.label} <span className={styles.telemetryRange}>({item.range})</span>
                </span>
                <div className={styles.telemetryTrack} aria-hidden="true">
                  <div
                    className={styles.telemetryFill}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className={styles.telemetryCount}>
                  {item.occupied}/{item.total}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
