import { Loader2 } from 'lucide-react';

import styles from './Spinner.module.css';

export interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  showLabel?: boolean;
  className?: string;
}

const SIZE_PX: Record<NonNullable<SpinnerProps['size']>, number> = {
  sm: 16,
  md: 20,
  lg: 28,
};

export function Spinner({
  size = 'md',
  label = 'Loading…',
  showLabel = false,
  className,
}: SpinnerProps) {
  return (
    <span
      className={[styles.spinner, className].filter(Boolean).join(' ')}
      role="status"
      aria-live="polite"
    >
      <Loader2
        size={SIZE_PX[size]}
        className={styles.icon}
        aria-hidden="true"
      />
      {showLabel ? (
        <span className={styles.label}>{label}</span>
      ) : (
        <span className="sr-only">{label}</span>
      )}
    </span>
  );
}
