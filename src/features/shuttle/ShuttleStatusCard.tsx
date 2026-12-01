import { BatteryCharging, Bot, CheckCircle2 } from 'lucide-react';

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

function getBatteryStateLabel(battery: number): { label: string; variant: BadgeVariant } {
  if (battery <= 15) {
    return { label: 'Critical Charge', variant: 'danger' };
  }
  if (battery <= 30) {
    return { label: 'Low Charge', variant: 'warning' };
  }
  return { label: 'Optimal Charge', variant: 'success' };
}

export function ShuttleStatusCard({ shuttle }: ShuttleStatusCardProps) {
  const battery = clampBattery(shuttle.battery_percentage);
  const batteryBarClass =
    battery <= 15
      ? styles.batteryLow
      : battery <= 30
        ? styles.batteryMedium
        : styles.batteryHigh;
  const batteryState = getBatteryStateLabel(battery);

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
            <p className={styles.shuttleCaption}>
              Automated 5×5 Warehouse Shuttle · Transfer Hub A1
            </p>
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
          <div className={styles.batteryValueGroup}>
            <Badge variant={batteryState.variant}>{batteryState.label}</Badge>
            <span className={styles.batteryValue} data-testid="shuttle-battery">
              {battery}%
            </span>
          </div>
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
          <dt className={sharedStyles.detailTerm}>Transfer Interface</dt>
          <dd className={sharedStyles.detailValue}>A1 Entry / Exit</dd>
        </div>
        <div className={sharedStyles.detailItem}>
          <dt className={sharedStyles.detailTerm}>Last Telemetry Update</dt>
          <dd className={sharedStyles.detailValue}>
            {formatDateTime(shuttle.updated_at)}
          </dd>
        </div>
      </dl>

      <Banner variant="info" testId="shuttle-scope-note">
        Read-only telemetry: shuttle state is persisted in the database and visible to all
        roles. Physical shuttle hardware control and battery simulation are out of scope.
      </Banner>
    </div>
  );
}
