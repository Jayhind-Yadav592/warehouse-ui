import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';

import styles from './StatusPage.module.css';

export function NotFoundPage() {
  return (
    <section
      className={styles.card}
      aria-labelledby="not-found-title"
      data-testid="not-found"
    >
      <div className={styles.statusHeader}>
        <span className={[styles.iconBox, styles.iconNeutral].join(' ')} aria-hidden="true">
          <Compass size={22} />
        </span>
        <div>
          <h1 id="not-found-title" className={styles.title}>
            Page Not Found
          </h1>
          <p className={styles.description}>
            The requested WareFlow route does not exist or has moved.
          </p>
        </div>
      </div>

      <div className={styles.actions}>
        <Link to="/map" className={styles.actionLink}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to Warehouse Map</span>
        </Link>
      </div>
    </section>
  );
}
