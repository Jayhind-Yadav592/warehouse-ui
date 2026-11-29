import { useEffect, useMemo, useState } from 'react';

import { ApiError } from '../../api/client';
import { useApis } from '../../auth/AuthContext';
import { Banner } from '../../components/Banner';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import sharedStyles from '../../styles/shared.module.css';
import type {
  LocationPallet,
  OperationResponse,
  WarehouseLocation,
} from '../../types/api';

export interface UnloadConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  locationCode: string | null;
  initialPallet: LocationPallet | null;
  locations: WarehouseLocation[];
  onSuccess: (response: OperationResponse, unloadedCode: string) => Promise<void> | void;
  onConflictRefresh?: () => void;
}

export function UnloadConfirmModal({
  isOpen,
  onClose,
  locationCode,
  initialPallet,
  locations,
  onSuccess,
  onConflictRefresh,
}: UnloadConfirmModalProps) {
  const { operationsApi } = useApis();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setErrorMessage(null);
      setIsSubmitting(false);
    }
  }, [isOpen, locationCode, initialPallet?.id]);

  const liveLocation = useMemo(
    () => (locationCode ? locations.find((loc) => loc.code === locationCode) ?? null : null),
    [locationCode, locations],
  );

  const staleReason = useMemo(() => {
    if (!isOpen || !locationCode || !initialPallet) {
      return null;
    }
    if (!liveLocation || liveLocation.location_type !== 'STORAGE') {
      return `Storage location ${locationCode} is unavailable.`;
    }
    if (!liveLocation.is_occupied || !liveLocation.pallet) {
      return `Location ${locationCode} was already unloaded in another session and is now free.`;
    }
    if (liveLocation.pallet.id !== initialPallet.id) {
      return `Location ${locationCode} now holds a different pallet (${liveLocation.pallet.pallet_number}) loaded in another session.`;
    }
    return null;
  }, [initialPallet, isOpen, liveLocation, locationCode]);

  const isStale = Boolean(staleReason);

  const handleConfirm = async () => {
    if (!locationCode || !initialPallet || isStale) {
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const response = await operationsApi.unload({
        location: locationCode,
        pallet_id: initialPallet.id,
      });
      await onSuccess(response, locationCode);
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message || error.detail);
        if (error.isConflict) {
          onConflictRefresh?.();
        }
      } else if (error instanceof Error && error.message) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Unable to unload pallet. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={isSubmitting ? () => undefined : onClose}
      closeOnBackdropClick={!isSubmitting}
      title="Confirm Unload"
      description="Remove an active pallet from warehouse stock."
      testId="unload-confirm-dialog"
      size="md"
      footer={
        <>
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={isSubmitting}
            data-testid="cancel-unload-btn"
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => void handleConfirm()}
            loading={isSubmitting}
            disabled={isSubmitting || isStale || !initialPallet || !locationCode}
            data-testid="confirm-unload-btn"
          >
            {isSubmitting ? 'Unloading…' : 'Confirm Unload'}
          </Button>
        </>
      }
    >
      <div className={sharedStyles.form}>
        {staleReason && (
          <Banner variant="warning" testId="unload-stale-warning">
            {staleReason}
          </Banner>
        )}

        {errorMessage && (
          <Banner variant="error" testId="unload-form-error">
            {errorMessage}
          </Banner>
        )}

        <Banner variant="info">
          Unloading immediately returns this pallet through transfer point <strong>A1</strong>{' '}
          and removes it from active warehouse stock. No separate A1 tray-clear step is
          required.
        </Banner>

        {initialPallet && locationCode && (
          <dl className={sharedStyles.detailList}>
            <div className={sharedStyles.detailItem}>
              <dt className={sharedStyles.detailTerm}>Storage Slot</dt>
              <dd className={[sharedStyles.detailValue, sharedStyles.mono].join(' ')}>
                {locationCode}
              </dd>
            </div>
            <div className={sharedStyles.detailItem}>
              <dt className={sharedStyles.detailTerm}>Pallet Number</dt>
              <dd className={[sharedStyles.detailValue, sharedStyles.mono].join(' ')}>
                {initialPallet.pallet_number}
              </dd>
            </div>
            <div className={sharedStyles.detailItem}>
              <dt className={sharedStyles.detailTerm}>Barcode</dt>
              <dd className={[sharedStyles.detailValue, sharedStyles.mono].join(' ')}>
                {initialPallet.barcode}
              </dd>
            </div>
            <div className={sharedStyles.detailItem}>
              <dt className={sharedStyles.detailTerm}>Item &amp; Qty</dt>
              <dd className={sharedStyles.detailValue}>
                {initialPallet.item_name} ({initialPallet.quantity})
              </dd>
            </div>
          </dl>
        )}
      </div>
    </Modal>
  );
}
