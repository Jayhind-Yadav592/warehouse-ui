import type { ReactNode } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

import styles from './Banner.module.css';

export type BannerVariant = 'info' | 'success' | 'warning' | 'error';

export interface BannerProps {
  variant?: BannerVariant;
  title?: string;
  children: ReactNode;
  action?: ReactNode;
  onDismiss?: () => void;
  testId?: string;
  className?: string;
}

const ICONS = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: AlertCircle,
} as const;

export function Banner({
  variant = 'info',
  title,
  children,
  action,
  onDismiss,
  testId,
  className,
}: BannerProps) {
  const Icon = ICONS[variant];
  const isAlert = variant === 'error';
  const resolvedTestId =
    testId ?? (variant === 'error' ? 'error-banner' : 'status-banner');

  return (
    <div
      className={[styles.banner, styles[variant], className].filter(Boolean).join(' ')}
      role={isAlert ? 'alert' : 'status'}
      aria-live={isAlert ? 'assertive' : 'polite'}
      data-testid={resolvedTestId}
    >
      <Icon size={20} className={styles.icon} aria-hidden="true" />
      <div className={styles.content}>
        {title && <div className={styles.title}>{title}</div>}
        <div className={styles.message}>{children}</div>
        {action && <div className={styles.action}>{action}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          className={styles.dismiss}
          onClick={onDismiss}
          aria-label="Dismiss message"
        >
          <X size={18} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
