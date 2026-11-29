import { BatteryCharging, Bot, CheckCircle2, Info } from 'lucide-react';

import { Badge, type BadgeVariant } from '../../components/Badge';
import { Banner } from '../../components/Banner';
import sharedStyles from '../../styles/shared.module.css';
import type { ShuttleStatus } from '../../types/api';
import { formatDateTime } from '../../utils/format';
import styles from './ShuttleStatusCard.module.css';

export interface ShuttleStatusCardProps {
  shuttle: ShuttleStatus;
}

function getShuttleBadgeVariant(status: string): BadgeVariant {
  const normalized = status.trim().toUpperCase();
  if (normalized === 'IDLE' || normalized === 'READY' || normalized === 'ACTIVE') {
    return 'success';
  }
  if (normalized === 'CHARGING' || normalized === 'MAINTENANCE') {
    return 'warning';
  }
  if (normalized === 'FAULT' || normalized === 'ERROR' || normalized === 'OFFLINE') {
    return 'danger';
  }
  return 'primary';
}

function clampBattery(pct: number): number {
  return Math.max(0, Math.min(100, Math.round(pct)));
}

export function ShuttleStatusCard({ shuttle }: ShuttleStatusCardProps) {
  const battery = clampBattery(shuttle.battery_percentage);
  const batteryBarClass =
    battery <= 15
      ? styles.batteryLow
      : battery <= 30
        ? styles.batteryMedium
        : styles.batteryHigh;

  return (
    <div className={[sharedStyles.card, styles.cardLayout].join(' ')}>
      <div className={styles.topRow}>
        <div className={styles.identityGroup}>
          <span className={styles.iconTile} aria-hidden="true">
            <Bot size={24} />
          </span>
          <div>
            <h2 className={styles.shuttleTitle} data-testid="shuttle-id">
              {shuttle.identifier}
            </h2>
            <p className={styles.shuttleCaption}>Automated 5×5 Warehouse Shuttle</p>
          </div>
        </div>

        <Badge
          variant={getShuttleBadgeVariant(shuttle.status)}
          icon={<CheckCircle2 size={14} />}
          testId="shuttle-status"
        >
          {shuttle.status}
        </Badge>
      </div>

      <div className={styles.batterySection}>
        <div className={styles.batteryHeader}>
          <span className={styles.batteryLabel}>
            <BatteryCharging size={18} aria-hidden="true" />
            <span>Battery Charge</span>
          </span>
          <span className={styles.batteryValue} data-testid="shuttle-battery">
            {battery}%
          </span>
        </div>

        <div
          className={styles.progressTrack}
          role="progressbar"
          aria-label="Shuttle battery level"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={battery}
          aria-valuetext={`${battery}%`}
        >
          <div
            className={[styles.progressFill, batteryBarClass].join(' ')}
            style={{ width: `${battery}%` }}
          />
        </div>
      </div>

      <dl className={sharedStyles.detailList}>
        <div className={sharedStyles.detailItem}>
          <dt className={sharedStyles.detailTerm}>Shuttle Identifier</dt>
          <dd className={[sharedStyles.detailValue, sharedStyles.mono].join(' ')}>
            {shuttle.identifier}
          </dd>
        </div>
        <div className={sharedStyles.detailItem}>
          <dt className={sharedStyles.detailTerm}>Operational Status</dt>
          <dd className={sharedStyles.detailValue}>{shuttle.status}</dd>
        </div>
        <div className={sharedStyles.detailItem}>
          <dt className={sharedStyles.detailTerm}>Last Telemetry Update</dt>
          <dd className={sharedStyles.detailValue}>
            {formatDateTime(shuttle.updated_at)}
          </dd>
        </div>
      </dl>

      <Banner variant="info" testId="shuttle-scope-note">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <Info size={16} aria-hidden="true" />
          <span>
            Read-only telemetry: shuttle state is persisted in the database and visible to
            all roles. Physical shuttle hardware control and battery simulation are out of
            scope.
          </span>
        </span>
      </Banner>
    </div>
  );
}
