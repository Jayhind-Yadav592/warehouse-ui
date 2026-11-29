import { useCallback, useEffect, useState, type RefObject } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  MapPin,
  Package,
  Plus,
  Trash2,
} from 'lucide-react';

import { useApis } from '../../auth/AuthContext';
import { Badge } from '../../components/Badge';
import { Banner } from '../../components/Banner';
import { Button } from '../../components/Button';
import { Spinner } from '../../components/Spinner';
import sharedStyles from '../../styles/shared.module.css';
import type { PalletDetail, WarehouseLocation } from '../../types/api';
import { formatDateTime, isAbortError } from '../../utils/format';
import styles from './CellDetailsPanel.module.css';

export interface CellDetailsPanelProps {
  panelRef?: RefObject<HTMLElement>;
  selectedLocation: WarehouseLocation | null;
  canOperateStock: boolean;
  onOpenLoadForLocation: (locationCode: string) => void;
  onOpenUnloadForLocation: (location: WarehouseLocation) => void;
}

export function CellDetailsPanel({
  panelRef,
  selectedLocation,
  canOperateStock,
  onOpenLoadForLocation,
  onOpenUnloadForLocation,
}: CellDetailsPanelProps) {
  const { palletsApi } = useApis();
  const activePallet = selectedLocation?.pallet ?? null;
  const activePalletId = activePallet?.id ?? null;
  const activePalletUpdatedAt = activePallet?.updated_at ?? null;

  const [palletDetail, setPalletDetail] = useState<PalletDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const fetchPalletDetail = useCallback(
    async (palletId: number, signal?: AbortSignal) => {
      setDetailLoading(true);
      setDetailError(null);
      try {
        const data = await palletsApi.detail(palletId, signal);
        if (!signal?.aborted) {
          setPalletDetail(data);
        }
      } catch (error) {
        if (isAbortError(error) || signal?.aborted) {
          return;
        }
        setDetailError(
          error instanceof Error
            ? error.message
            : 'Unable to load pallet movement history.',
        );
      } finally {
        if (!signal?.aborted) {
          setDetailLoading(false);
        }
      }
    },
    [palletsApi],
  );

  useEffect(() => {
    if (activePalletId === null) {
      setPalletDetail(null);
      setDetailError(null);
      setDetailLoading(false);
      return;
    }

    const controller = new AbortController();
    void fetchPalletDetail(activePalletId, controller.signal);
    return () => {
      controller.abort();
    };
  }, [activePalletId, activePalletUpdatedAt, fetchPalletDetail]);

  if (!selectedLocation) {
    return (
      <aside
        ref={panelRef}
        className={[sharedStyles.card, styles.panel].join(' ')}
        data-testid="cell-details-panel"
        aria-label="Selected cell details"
      >
        <div className={styles.emptySelection}>
          <MapPin size={24} aria-hidden="true" />
          <h2 className={sharedStyles.cardTitle}>Inspect a Warehouse Cell</h2>
          <p className={sharedStyles.cardSubtitle}>
            Select any cell (A1–E5) on the grid to inspect transfer point rules, free
            storage availability, or active pallet details.
          </p>
        </div>
      </aside>
    );
  }

  if (selectedLocation.location_type === 'TRANSFER') {
    return (
      <aside
        ref={panelRef}
        className={[sharedStyles.card, styles.panel].join(' ')}
        data-testid="cell-details-panel"
        aria-label="Selected cell details"
      >
        <div className={styles.headerRow}>
          <div>
            <h2 className={styles.locationHeading}>Cell {selectedLocation.code}</h2>
            <p className={styles.locationSub}>Row 1 · Column A · Entry / Exit</p>
          </div>
          <Badge variant="warning" icon={<ArrowLeftRight size={13} />}>
            Transfer Point
          </Badge>
        </div>

        <div className={styles.transferBox} data-testid="transfer-point-info">
          <strong>Transfer Point A1 (Non-storage)</strong>
          <ul className={styles.transferList}>
            <li>
              Pallets enter the warehouse floor through A1 into one of the 24 storage
              locations (A2–E5).
            </li>
            <li>
              Unloading a pallet immediately returns it via A1 and removes it from active
              stock — no separate tray-clear step exists.
            </li>
            <li>A1 is excluded from the 24-slot storage capacity count.</li>
          </ul>
        </div>
      </aside>
    );
  }

  if (!selectedLocation.is_occupied || !activePallet) {
    return (
      <aside
        ref={panelRef}
        className={[sharedStyles.card, styles.panel].join(' ')}
        data-testid="cell-details-panel"
        aria-label="Selected cell details"
      >
        <div className={styles.headerRow}>
          <div>
            <h2 className={styles.locationHeading}>Cell {selectedLocation.code}</h2>
            <p className={styles.locationSub}>
              Row {selectedLocation.row} · Column {selectedLocation.column} · Storage Slot
            </p>
          </div>
          <Badge variant="success" icon={<CheckCircle2 size={13} />}>
            Free
          </Badge>
        </div>

        <div className={sharedStyles.emptyState}>
          Storage slot <strong>{selectedLocation.code}</strong> is currently free and ready
          to store a pallet.
        </div>

        {canOperateStock ? (
          <div className={styles.actionRow}>
            <Button
              variant="primary"
              data-testid="load-into-cell-btn"
              onClick={() => onOpenLoadForLocation(selectedLocation.code)}
              leftIcon={<Plus size={16} aria-hidden="true" />}
            >
              Load Pallet into {selectedLocation.code}
            </Button>
          </div>
        ) : (
          <p className={styles.readOnlyNote}>
            Read-only role: only Admins and Technicians can load pallets.
          </p>
        )}
      </aside>
    );
  }

  const movements =
    palletDetail && palletDetail.id === activePallet.id ? palletDetail.movements : [];

  return (
    <aside
      ref={panelRef}
      className={[sharedStyles.card, styles.panel].join(' ')}
      data-testid="cell-details-panel"
      aria-label="Selected cell details"
    >
      <div className={styles.headerRow}>
        <div>
          <h2 className={styles.locationHeading}>Cell {selectedLocation.code}</h2>
          <p className={styles.locationSub}>
            Row {selectedLocation.row} · Column {selectedLocation.column} · Storage Slot
          </p>
        </div>
        <Badge variant="danger" icon={<Package size={13} />}>
          Occupied
        </Badge>
      </div>

      <dl className={sharedStyles.detailList}>
        <div className={sharedStyles.detailItem}>
          <dt className={sharedStyles.detailTerm}>Pallet Number</dt>
          <dd
            className={[sharedStyles.detailValue, sharedStyles.mono].join(' ')}
            data-testid="pallet-detail-number"
          >
            {activePallet.pallet_number}
          </dd>
        </div>
        <div className={sharedStyles.detailItem}>
          <dt className={sharedStyles.detailTerm}>Barcode</dt>
          <dd
            className={[sharedStyles.detailValue, sharedStyles.mono].join(' ')}
            data-testid="pallet-detail-barcode"
          >
            {activePallet.barcode}
          </dd>
        </div>
        <div className={sharedStyles.detailItem}>
          <dt className={sharedStyles.detailTerm}>Item Name</dt>
          <dd className={sharedStyles.detailValue} data-testid="pallet-detail-item">
            {activePallet.item_name}
          </dd>
        </div>
        <div className={sharedStyles.detailItem}>
          <dt className={sharedStyles.detailTerm}>Quantity</dt>
          <dd className={sharedStyles.detailValue} data-testid="pallet-detail-quantity">
            {activePallet.quantity}
          </dd>
        </div>
        <div className={sharedStyles.detailItem}>
          <dt className={sharedStyles.detailTerm}>Status</dt>
          <dd className={sharedStyles.detailValue}>{activePallet.status}</dd>
        </div>
        <div className={sharedStyles.detailItem}>
          <dt className={sharedStyles.detailTerm}>Loaded At</dt>
          <dd className={sharedStyles.detailValue}>
            {formatDateTime(activePallet.created_at)}
          </dd>
        </div>
      </dl>

      {canOperateStock ? (
        <div className={styles.actionRow}>
          <Button
            variant="danger"
            data-testid="open-unload-btn"
            onClick={() => onOpenUnloadForLocation(selectedLocation)}
            leftIcon={<Trash2 size={16} aria-hidden="true" />}
          >
            Unload Pallet
          </Button>
        </div>
      ) : (
        <p className={styles.readOnlyNote}>
          Read-only role: only Admins and Technicians can unload pallets.
        </p>
      )}

      <div className={styles.movementsSection}>
        <h3 className={styles.sectionTitle}>Recent Pallet Movements</h3>
        {detailLoading ? (
          <Spinner size="sm" showLabel label="Loading movement history…" />
        ) : detailError ? (
          <Banner
            variant="error"
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void fetchPalletDetail(activePallet.id)}
              >
                Retry
              </Button>
            }
          >
            {detailError}
          </Banner>
        ) : movements.length === 0 ? (
          <p className={styles.readOnlyNote}>No recorded movements for this pallet.</p>
        ) : (
          <ul className={styles.movementList}>
            {movements.map((move) => (
              <li key={move.id} className={styles.movementItem}>
                <div className={styles.movementTop}>
                  <Badge variant={move.operation === 'LOAD' ? 'primary' : 'warning'}>
                    {move.operation}
                  </Badge>
                  <span className={sharedStyles.mono}>
                    {move.source_code ?? '—'} → {move.destination_code ?? '—'}
                  </span>
                </div>
                <div className={styles.movementMeta}>
                  By <strong>{move.actor_username}</strong> · {formatDateTime(move.timestamp)}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
