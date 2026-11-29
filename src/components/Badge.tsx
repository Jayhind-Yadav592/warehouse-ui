import type { ReactNode } from 'react';

import styles from './Badge.module.css';

export type BadgeVariant = 'neutral' | 'primary' | 'success' | 'danger' | 'warning';

export interface BadgeProps {
  variant?: BadgeVariant;
  icon?: ReactNode;
  testId?: string;
  className?: string;
  children: ReactNode;
}

export function Badge({
  variant = 'neutral',
  icon,
  testId,
  className,
  children,
}: BadgeProps) {
  return (
    <span
      className={[styles.badge, styles[variant], className].filter(Boolean).join(' ')}
      data-testid={testId}
    >
      {icon && (
        <span className={styles.icon} aria-hidden="true">
          {icon}
        </span>
      )}
      <span>{children}</span>
    </span>
  );
}
