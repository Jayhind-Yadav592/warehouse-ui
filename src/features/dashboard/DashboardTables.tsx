import { History, PackageCheck } from 'lucide-react';

import { Badge } from '../../components/Badge';
import sharedStyles from '../../styles/shared.module.css';
import type { Pallet, PalletMovement } from '../../types/api';
import { formatDateTime } from '../../utils/format';

export interface ActivePalletsTableProps {
  pallets: Pallet[];
}

export function ActivePalletsTable({ pallets }: ActivePalletsTableProps) {
  return (
    <section className={sharedStyles.card}>
      <div className={sharedStyles.cardHeader}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
          <span
            aria-hidden="true"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '36px',
              height: '36px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-primary-soft)',
              color: 'var(--color-primary-text)',
              border: '1px solid var(--color-primary-border)',
              flexShrink: 0,
            }}
          >
            <PackageCheck size={18} />
          </span>
          <div>
            <h2 className={sharedStyles.cardTitle}>Active Pallets</h2>
            <p className={sharedStyles.cardSubtitle}>
              Live active stock currently stored in slots A2–E5 ({pallets.length} active)
            </p>
          </div>
        </div>
        <Badge variant="neutral">{pallets.length} Active</Badge>
      </div>

      {pallets.length === 0 ? (
        <div className={sharedStyles.emptyState}>
          No active pallets are currently stored in the warehouse.
        </div>
      ) : (
        <div className={sharedStyles.tableScroll}>
          <table className={sharedStyles.table} data-testid="active-pallets-table">
            <thead>
              <tr>
                <th scope="col">Slot</th>
                <th scope="col">Pallet #</th>
                <th scope="col">Barcode</th>
                <th scope="col">Item Name</th>
                <th scope="col">Qty</th>
                <th scope="col">Loaded At</th>
              </tr>
            </thead>
            <tbody>
              {pallets.map((pallet) => (
                <tr key={pallet.id}>
                  <td>
                    <Badge variant="danger">{pallet.current_location_code ?? '—'}</Badge>
                  </td>
                  <td className={sharedStyles.mono}>{pallet.pallet_number}</td>
                  <td className={sharedStyles.mono}>{pallet.barcode}</td>
                  <td>{pallet.item_name}</td>
                  <td className={sharedStyles.mono}>{pallet.quantity}</td>
                  <td>{formatDateTime(pallet.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export interface RecentMovementsTableProps {
  movements: PalletMovement[];
}

export function RecentMovementsTable({ movements }: RecentMovementsTableProps) {
  return (
    <section className={sharedStyles.card}>
      <div className={sharedStyles.cardHeader}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
          <span
            aria-hidden="true"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '36px',
              height: '36px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-bg-subtle)',
              color: 'var(--color-text-secondary)',
              border: '1px solid var(--color-border)',
              flexShrink: 0,
            }}
          >
            <History size={18} />
          </span>
          <div>
            <h2 className={sharedStyles.cardTitle}>Recent Stock Movements</h2>
            <p className={sharedStyles.cardSubtitle}>
              Latest load and unload audit entries across transfer point A1 and storage slots
            </p>
          </div>
        </div>
        <Badge variant="neutral">{movements.length} Entries</Badge>
      </div>

      {movements.length === 0 ? (
        <div className={sharedStyles.emptyState}>
          No pallet movements have been recorded yet.
        </div>
      ) : (
        <div className={sharedStyles.tableScroll}>
          <table className={sharedStyles.table} data-testid="recent-movements-table">
            <thead>
              <tr>
                <th scope="col">Operation</th>
                <th scope="col">Pallet</th>
                <th scope="col">Route</th>
                <th scope="col">Actor</th>
                <th scope="col">Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((move) => (
                <tr key={move.id}>
                  <td>
                    <Badge variant={move.operation === 'LOAD' ? 'primary' : 'warning'}>
                      {move.operation}
                    </Badge>
                  </td>
                  <td>
                    <span className={sharedStyles.mono}>{move.pallet_number}</span> ·{' '}
                    {move.item_name}
                  </td>
                  <td className={sharedStyles.mono}>
                    {move.source_code ?? '—'} → {move.destination_code ?? '—'}
                  </td>
                  <td>{move.actor_username}</td>
                  <td>{formatDateTime(move.timestamp)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
