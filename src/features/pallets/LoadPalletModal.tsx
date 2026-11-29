import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';

import { ApiError } from '../../api/client';
import { useApis } from '../../auth/AuthContext';
import { Banner } from '../../components/Banner';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import sharedStyles from '../../styles/shared.module.css';
import type { OperationResponse, WarehouseLocation } from '../../types/api';
import { getFreeStorageLocations } from '../warehouse-map/warehouseMapUtils';

export interface LoadPalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  locations: WarehouseLocation[];
  initialDestination?: string | null;
  onSuccess: (response: OperationResponse) => Promise<void> | void;
  onConflictRefresh?: () => void;
}

type LoadField = 'pallet_number' | 'barcode' | 'item_name' | 'quantity' | 'destination';
type LoadFieldErrors = Partial<Record<LoadField, string>>;

const MAX_POSTGRES_INT = 2147483647;

export function LoadPalletModal({
  isOpen,
  onClose,
  locations,
  initialDestination = null,
  onSuccess,
  onConflictRefresh,
}: LoadPalletModalProps) {
  const { operationsApi } = useApis();
  const formId = useId();

  const freeStorageLocations = useMemo(
    () => getFreeStorageLocations(locations),
    [locations],
  );

  const [palletNumber, setPalletNumber] = useState('');
  const [barcode, setBarcode] = useState('');
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [destination, setDestination] = useState('');
  const [fieldErrors, setFieldErrors] = useState<LoadFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset fields only when opening the modal (preserving inputs across polls and errors).
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setPalletNumber('');
    setBarcode('');
    setItemName('');
    setQuantity('1');
    setFieldErrors({});
    setFormError(null);
    setIsSubmitting(false);

    const freeCodes = new Set(freeStorageLocations.map((loc) => loc.code));
    if (initialDestination && freeCodes.has(initialDestination)) {
      setDestination(initialDestination);
    } else {
      setDestination(freeStorageLocations[0]?.code ?? '');
    }
    // Intentionally depend only on `isOpen` and `initialDestination` so live polls never clear user inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialDestination]);

  const selectedLocation = useMemo(
    () => locations.find((loc) => loc.code === destination) ?? null,
    [destination, locations],
  );

  const destinationBecameOccupied = Boolean(
    destination &&
      selectedLocation &&
      (selectedLocation.location_type !== 'STORAGE' || selectedLocation.is_occupied),
  );

  const noFreeSlots = freeStorageLocations.length === 0;

  const validateClient = (): { valid: boolean; parsedQuantity: number } => {
    const nextErrors: LoadFieldErrors = {};
    const trimmedPallet = palletNumber.trim();
    const trimmedBarcode = barcode.trim();
    const trimmedItem = itemName.trim();
    const trimmedQty = quantity.trim();

    if (!trimmedPallet) {
      nextErrors.pallet_number = 'Pallet number is required.';
    } else if (trimmedPallet.length > 64) {
      nextErrors.pallet_number = 'Pallet number must be 64 characters or fewer.';
    }

    if (!trimmedBarcode) {
      nextErrors.barcode = 'Barcode is required.';
    } else if (trimmedBarcode.length > 64) {
      nextErrors.barcode = 'Barcode must be 64 characters or fewer.';
    }

    if (!trimmedItem) {
      nextErrors.item_name = 'Item name is required.';
    } else if (trimmedItem.length > 128) {
      nextErrors.item_name = 'Item name must be 128 characters or fewer.';
    }

    let parsedQuantity = 0;
    if (!/^\d+$/.test(trimmedQty)) {
      nextErrors.quantity = 'Quantity must be a positive whole number.';
    } else {
      parsedQuantity = Number(trimmedQty);
      if (
        !Number.isInteger(parsedQuantity) ||
        parsedQuantity < 1 ||
        parsedQuantity > MAX_POSTGRES_INT
      ) {
        nextErrors.quantity = 'Quantity must be an integer of 1 or greater.';
      }
    }

    if (!destination) {
      nextErrors.destination = 'Select a free storage destination.';
    } else if (
      !selectedLocation ||
      selectedLocation.location_type !== 'STORAGE'
    ) {
      nextErrors.destination =
        'Destination must be a valid storage location (never A1).';
    } else if (selectedLocation.is_occupied) {
      nextErrors.destination = `Storage location ${destination} is occupied. Choose another free slot.`;
    }

    setFieldErrors(nextErrors);
    const hasErrors = Object.keys(nextErrors).length > 0;
    if (hasErrors) {
      setFormError('Please correct the validation errors below before loading.');
    }
    return { valid: !hasErrors, parsedQuantity };
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { valid, parsedQuantity } = validateClient();
    if (!valid) {
      return;
    }

    setFormError(null);
    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const response = await operationsApi.load({
        pallet_number: palletNumber.trim(),
        barcode: barcode.trim(),
        item_name: itemName.trim(),
        quantity: parsedQuantity,
        destination,
      });
      await onSuccess(response);
    } catch (error) {
      if (error instanceof ApiError) {
        setFormError(error.message || error.detail);
        const mapped: LoadFieldErrors = {};
        for (const field of [
          'pallet_number',
          'barcode',
          'item_name',
          'quantity',
          'destination',
        ] as const) {
          const msg = error.getFieldError(field);
          if (msg) {
            mapped[field] = msg;
          }
        }
        setFieldErrors(mapped);
        if (error.isConflict) {
          onConflictRefresh?.();
        }
      } else if (error instanceof Error && error.message) {
        setFormError(error.message);
      } else {
        setFormError('Unable to load pallet. Please check your entries and try again.');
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
      title="Load Pallet"
      description="Load a new active pallet from transfer point A1 into a free storage slot (A2–E5)."
      testId="load-pallet-dialog"
      size="md"
      footer={
        <>
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            loading={isSubmitting}
            disabled={isSubmitting || noFreeSlots}
            data-testid="load-submit-btn"
          >
            {isSubmitting ? 'Loading Pallet…' : 'Load Pallet'}
          </Button>
        </>
      }
    >
      <form id={formId} className={sharedStyles.form} onSubmit={handleSubmit} noValidate>
        {formError && (
          <Banner variant="error" testId="load-form-error">
            {formError}
          </Banner>
        )}

        {destinationBecameOccupied && (
          <Banner variant="warning" testId="load-destination-conflict">
            Storage location <strong>{destination}</strong> became occupied in another
            session. Your inputs have been preserved — please pick a different free slot.
          </Banner>
        )}

        {noFreeSlots && (
          <Banner variant="warning">
            All 24 storage slots are currently occupied. Unload a pallet before loading a
            new one.
          </Banner>
        )}

        <div className={sharedStyles.field}>
          <label htmlFor="load-pallet-number" className={sharedStyles.label}>
            Pallet Number
          </label>
          <input
            id="load-pallet-number"
            name="pallet_number"
            type="text"
            maxLength={64}
            className={[
              sharedStyles.input,
              fieldErrors.pallet_number ? sharedStyles.inputError : '',
            ]
              .filter(Boolean)
              .join(' ')}
            value={palletNumber}
            onChange={(e) => setPalletNumber(e.target.value)}
            aria-invalid={Boolean(fieldErrors.pallet_number)}
            aria-describedby={
              fieldErrors.pallet_number ? 'load-pallet-number-error' : undefined
            }
            disabled={isSubmitting}
            placeholder="e.g. PAL-105"
          />
          {fieldErrors.pallet_number && (
            <p
              id="load-pallet-number-error"
              className={sharedStyles.fieldError}
              role="alert"
            >
              {fieldErrors.pallet_number}
            </p>
          )}
        </div>

        <div className={sharedStyles.field}>
          <label htmlFor="load-barcode" className={sharedStyles.label}>
            Barcode
          </label>
          <input
            id="load-barcode"
            name="barcode"
            type="text"
            maxLength={64}
            className={[
              sharedStyles.input,
              fieldErrors.barcode ? sharedStyles.inputError : '',
            ]
              .filter(Boolean)
              .join(' ')}
            value={barcode}
            onChange={(e) => setBarcode(e.target.value)}
            aria-invalid={Boolean(fieldErrors.barcode)}
            aria-describedby={fieldErrors.barcode ? 'load-barcode-error' : undefined}
            disabled={isSubmitting}
            placeholder="e.g. BC-880105"
          />
          {fieldErrors.barcode && (
            <p id="load-barcode-error" className={sharedStyles.fieldError} role="alert">
              {fieldErrors.barcode}
            </p>
          )}
        </div>

        <div className={sharedStyles.field}>
          <label htmlFor="load-item-name" className={sharedStyles.label}>
            Item Name
          </label>
          <input
            id="load-item-name"
            name="item_name"
            type="text"
            maxLength={128}
            className={[
              sharedStyles.input,
              fieldErrors.item_name ? sharedStyles.inputError : '',
            ]
              .filter(Boolean)
              .join(' ')}
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            aria-invalid={Boolean(fieldErrors.item_name)}
            aria-describedby={fieldErrors.item_name ? 'load-item-name-error' : undefined}
            disabled={isSubmitting}
            placeholder="e.g. Servo Motor Pack"
          />
          {fieldErrors.item_name && (
            <p id="load-item-name-error" className={sharedStyles.fieldError} role="alert">
              {fieldErrors.item_name}
            </p>
          )}
        </div>

        <div className={sharedStyles.field}>
          <label htmlFor="load-quantity" className={sharedStyles.label}>
            Quantity
          </label>
          <input
            id="load-quantity"
            name="quantity"
            type="text"
            inputMode="numeric"
            className={[
              sharedStyles.input,
              fieldErrors.quantity ? sharedStyles.inputError : '',
            ]
              .filter(Boolean)
              .join(' ')}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            aria-invalid={Boolean(fieldErrors.quantity)}
            aria-describedby={fieldErrors.quantity ? 'load-quantity-error' : undefined}
            disabled={isSubmitting}
            placeholder="Positive whole number (≥ 1)"
          />
          {fieldErrors.quantity && (
            <p id="load-quantity-error" className={sharedStyles.fieldError} role="alert">
              {fieldErrors.quantity}
            </p>
          )}
        </div>

        <div className={sharedStyles.field}>
          <label htmlFor="load-destination" className={sharedStyles.label}>
            Destination
          </label>
          <select
            id="load-destination"
            name="destination"
            className={[
              sharedStyles.select,
              fieldErrors.destination ? sharedStyles.inputError : '',
            ]
              .filter(Boolean)
              .join(' ')}
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            aria-invalid={Boolean(fieldErrors.destination)}
            aria-describedby={
              fieldErrors.destination ? 'load-destination-error' : 'load-destination-hint'
            }
            disabled={isSubmitting || (noFreeSlots && !destinationBecameOccupied)}
          >
            {destinationBecameOccupied && (
              <option value={destination} disabled>
                {destination} (Occupied in another session)
              </option>
            )}
            {freeStorageLocations.length === 0 && !destinationBecameOccupied && (
              <option value="">No free storage slots available</option>
            )}
            {freeStorageLocations.map((loc) => (
              <option key={loc.code} value={loc.code}>
                {loc.code} (Row {loc.row}, Col {loc.column})
              </option>
            ))}
          </select>
          <p id="load-destination-hint" className={sharedStyles.fieldHint}>
            Only free storage slots are listed (transfer point A1 is excluded).
          </p>
          {fieldErrors.destination && (
            <p
              id="load-destination-error"
              className={sharedStyles.fieldError}
              role="alert"
            >
              {fieldErrors.destination}
            </p>
          )}
        </div>
      </form>
    </Modal>
  );
}
