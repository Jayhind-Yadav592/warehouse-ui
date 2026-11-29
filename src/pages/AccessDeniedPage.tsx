import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';

import { useAuth } from '../auth/AuthContext';
import { ROLE_LABELS } from '../auth/permissions';
import { Badge } from '../components/Badge';
import type { Role } from '../types/api';
import styles from './StatusPage.module.css';

export interface AccessDeniedPageProps {
  featureName?: string;
  requiredRoles?: readonly Role[];
}

export function AccessDeniedPage({
  featureName = 'this page',
  requiredRoles = [],
}: AccessDeniedPageProps) {
  const { user } = useAuth();

  return (
    <section
      className={styles.card}
      aria-labelledby="access-denied-title"
      data-testid="access-denied"
    >
      <div className={styles.statusHeader}>
        <span className={[styles.iconBox, styles.iconDanger].join(' ')} aria-hidden="true">
          <ShieldAlert size={22} />
        </span>
        <div>
          <h1 id="access-denied-title" className={styles.title}>
            Access Denied
          </h1>
          <p className={styles.description}>
            Your account does not have permission to view {featureName}.
          </p>
        </div>
      </div>

      <div className={styles.metaRow}>
        {user && (
          <>
            <span>Signed in as</span>
            <strong>{user.username}</strong>
            <Badge variant="neutral">{ROLE_LABELS[user.role]}</Badge>
          </>
        )}
        {requiredRoles.length > 0 && (
          <span>
            Required role:{' '}
            {requiredRoles.map((role) => ROLE_LABELS[role]).join(' or ')}.
          </span>
        )}
      </div>

      <div className={styles.actions}>
        <Link to="/map" className={styles.actionLink}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Return to Warehouse Map</span>
        </Link>
      </div>
    </section>
  );
}
