import { useId, useState, type KeyboardEvent } from 'react';

import { Badge } from '../../components/Badge';
import { Banner } from '../../components/Banner';
import sharedStyles from '../../styles/shared.module.css';
import type { DailySnapshot, DashboardHistoryMetadata } from '../../types/api';
import { formatShortDate } from '../../utils/format';
import styles from './OccupancyHistoryChart.module.css';

export interface OccupancyHistoryChartProps {
  history: DailySnapshot[];
  metadata: DashboardHistoryMetadata;
}

const SVG_WIDTH = 680;
const SVG_HEIGHT = 260;
const MARGIN = { top: 26, right: 20, bottom: 44, left: 42 };
const PLOT_WIDTH = SVG_WIDTH - MARGIN.left - MARGIN.right;
const PLOT_HEIGHT = SVG_HEIGHT - MARGIN.top - MARGIN.bottom;

export function OccupancyHistoryChart({
  history,
  metadata,
}: OccupancyHistoryChartProps) {
  const titleId = useId();
  const descId = useId();
  const [activeIndex, setActiveIndex] = useState<number>(() =>
    history.length > 0 ? history.length - 1 : 0,
  );

  const capacity = metadata.total_capacity > 0 ? metadata.total_capacity : 24;
  const safeActiveIndex =
    history.length > 0 ? Math.min(activeIndex, history.length - 1) : -1;
  const activeDay = safeActiveIndex >= 0 ? history[safeActiveIndex] : null;
  const yTicks = [0, 6, 12, 18, capacity].filter(
    (value, idx, arr) => value <= capacity && arr.indexOf(value) === idx,
  );

  const handleBarKeyDown = (event: KeyboardEvent<SVGGElement>, index: number) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setActiveIndex(index);
    }
  };

  return (
    <section
      className={[sharedStyles.card, styles.chartCard].join(' ')}
      data-testid="occupancy-history-chart"
      aria-labelledby={titleId}
    >
      <div className={styles.headerRow}>
        <div>
          <h2 id={titleId} className={sharedStyles.cardTitle}>
            {metadata.title}
          </h2>
          <p className={sharedStyles.cardSubtitle}>
            7-day sample stacked capacity chart (0–{capacity} storage slots, excluding A1)
          </p>
        </div>

        <div className={styles.chartLegend}>
          <Badge variant="warning">Sample History</Badge>
          <span className={styles.legendEntry}>
            <span
              className={[styles.swatch, styles.swatchOccupied].join(' ')}
              aria-hidden="true"
            />
            <span>Occupied</span>
          </span>
          <span className={styles.legendEntry}>
            <span
              className={[styles.swatch, styles.swatchFree].join(' ')}
              aria-hidden="true"
            />
            <span>Free Capacity</span>
          </span>
        </div>
      </div>

      <Banner variant="info" testId="history-disclaimer">
        <div>
          <strong>Sample History Definition:</strong> {metadata.daily_value_definition}{' '}
          {metadata.live_state_relation}
        </div>
      </Banner>

      {history.length === 0 ? (
        <div className={sharedStyles.emptyState}>
          No historical daily occupancy snapshots have been recorded yet.
        </div>
      ) : (
        <>
          <div className={styles.svgWrap}>
            <svg
              className={styles.svg}
              viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
              role="img"
              aria-labelledby={titleId}
              aria-describedby={descId}
            >
              <title>{metadata.title}</title>
              <desc id={descId}>
                Stacked daily bar chart over {history.length} prior sample days showing
                occupied storage slots in red and complementary free slots in green out of{' '}
                {capacity} total storage capacity.
              </desc>

              {yTicks.map((tick) => {
                const y = MARGIN.top + PLOT_HEIGHT - (tick / capacity) * PLOT_HEIGHT;
                return (
                  <g key={tick}>
                    <line
                      x1={MARGIN.left}
                      y1={y}
                      x2={SVG_WIDTH - MARGIN.right}
                      y2={y}
                      stroke={tick === 0 ? 'var(--color-border-strong)' : 'var(--color-border)'}
                      strokeDasharray={tick === 0 ? undefined : '4 4'}
                      strokeWidth={1}
                    />
                    <text
                      x={MARGIN.left - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="11"
                      fill="var(--color-text-muted)"
                      fontFamily="var(--font-mono)"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {history.map((day, index) => {
                const slotWidth = PLOT_WIDTH / history.length;
                const barWidth = Math.min(52, slotWidth * 0.56);
                const x = MARGIN.left + index * slotWidth + (slotWidth - barWidth) / 2;

                const occupiedClamped = Math.max(0, Math.min(capacity, day.occupied_count));
                const freeClamped = Math.max(0, Math.min(capacity, day.free_count));

                const occupiedHeight = (occupiedClamped / capacity) * PLOT_HEIGHT;
                const freeHeight = (freeClamped / capacity) * PLOT_HEIGHT;

                const occupiedY = MARGIN.top + PLOT_HEIGHT - occupiedHeight;
                const freeY = MARGIN.top + PLOT_HEIGHT - occupiedHeight - freeHeight;
                const isSelected = index === safeActiveIndex;

                return (
                  <g
                    key={day.date}
                    className={styles.barGroup}
                    tabIndex={0}
                    role="button"
                    aria-label={`${day.date}: ${day.occupied_count} occupied, ${day.free_count} free out of ${capacity}${day.notes ? `, ${day.notes}` : ''}`}
                    onMouseEnter={() => setActiveIndex(index)}
                    onFocus={() => setActiveIndex(index)}
                    onClick={() => setActiveIndex(index)}
                    onKeyDown={(event) => handleBarKeyDown(event, index)}
                  >
                    <rect
                      className={styles.barFocusOutline}
                      x={x - 4}
                      y={MARGIN.top - 4}
                      width={barWidth + 8}
                      height={PLOT_HEIGHT + 8}
                      rx={8}
                      fill={isSelected ? 'rgba(29, 78, 216, 0.05)' : 'transparent'}
                      stroke={isSelected ? 'var(--color-primary)' : 'transparent'}
                      strokeWidth={isSelected ? 1.75 : 0}
                    />

                    {freeHeight > 0 && (
                      <rect
                        x={x}
                        y={freeY}
                        width={barWidth}
                        height={freeHeight}
                        rx={4}
                        fill="#a7f3d0"
                        stroke="var(--color-free-border)"
                        strokeOpacity={0.55}
                        strokeWidth={1}
                      />
                    )}

                    {occupiedHeight > 0 && (
                      <rect
                        x={x}
                        y={occupiedY}
                        width={barWidth}
                        height={occupiedHeight}
                        rx={4}
                        fill="var(--color-occupied-border)"
                        stroke="#ffffff"
                        strokeWidth={1}
                      />
                    )}

                    <text
                      x={x + barWidth / 2}
                      y={MARGIN.top - 9}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill={isSelected ? 'var(--color-primary-text)' : 'var(--color-text-primary)'}
                      fontFamily="var(--font-mono)"
                    >
                      {day.occupied_count}/{capacity}
                    </text>

                    <text
                      x={x + barWidth / 2}
                      y={MARGIN.top + PLOT_HEIGHT + 21}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight={isSelected ? '700' : '500'}
                      fill={
                        isSelected
                          ? 'var(--color-primary-text)'
                          : 'var(--color-text-secondary)'
                      }
                    >
                      {formatShortDate(day.date)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {activeDay && (
            <div
              className={styles.activeReadout}
              data-testid="chart-active-day-detail"
              aria-live="polite"
            >
              <div className={styles.readoutMetrics}>
                <strong className={sharedStyles.mono}>{activeDay.date}</strong>
                <span>
                  Occupied: <strong>{activeDay.occupied_count} / {capacity}</strong>
                </span>
                <span>
                  Free: <strong>{activeDay.free_count} / {capacity}</strong>
                </span>
                <Badge variant={activeDay.is_sample ? 'warning' : 'neutral'}>
                  {activeDay.is_sample ? 'Sample Snapshot' : 'Recorded'}
                </Badge>
              </div>
              {activeDay.notes && (
                <span className={styles.readoutNotes}>{activeDay.notes}</span>
              )}
            </div>
          )}

          <div className={sharedStyles.tableScroll}>
            <table className={sharedStyles.table} aria-label="7-day sample occupancy breakdown">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Occupied</th>
                  <th scope="col">Free</th>
                  <th scope="col">Source</th>
                  <th scope="col">Notes</th>
                </tr>
              </thead>
              <tbody>
                {history.map((day) => (
                  <tr key={day.date}>
                    <td className={sharedStyles.mono}>{day.date}</td>
                    <td className={sharedStyles.mono}>
                      {day.occupied_count} / {capacity}
                    </td>
                    <td className={sharedStyles.mono}>
                      {day.free_count} / {capacity}
                    </td>
                    <td>
                      <Badge variant={day.is_sample ? 'warning' : 'neutral'}>
                        {day.is_sample ? 'Sample' : 'Snapshot'}
                      </Badge>
                    </td>
                    <td>{day.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
