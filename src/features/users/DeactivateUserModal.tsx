import { useEffect, useState } from 'react';

import { ApiError } from '../../api/client';
import { useApis } from '../../auth/AuthContext';
import { ROLE_LABELS } from '../../auth/permissions';
import { Banner } from '../../components/Banner';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import sharedStyles from '../../styles/shared.module.css';
import type { DeactivateUserResponse, UserRecord } from '../../types/api';

export interface DeactivateUserModalProps {
  user: UserRecord | null;
  onClose: () => void;
  onSuccess: (response: DeactivateUserResponse) => Promise<void> | void;
}

export function DeactivateUserModal({
  user,
  onClose,
  onSuccess,
}: DeactivateUserModalProps) {
  const { usersApi } = useApis();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      setErrorMessage(null);
      setIsSubmitting(false);
    }
  }, [user]);

  const handleConfirm = async () => {
    if (!user) {
      return;
    }
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const response = await usersApi.deactivate(user.id);
      await onSuccess(response);
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message || error.detail);
      } else if (error instanceof Error && error.message) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Unable to deactivate user account. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={user !== null}
      onClose={isSubmitting ? () => undefined : onClose}
      closeOnBackdropClick={!isSubmitting}
      title="Confirm User Deactivation"
      description="Revoke access and invalidate active sessions."
      testId="deactivate-user-dialog"
      size="sm"
      footer={
        <>
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={isSubmitting}
            data-testid="cancel-deactivate-btn"
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => void handleConfirm()}
            loading={isSubmitting}
            disabled={isSubmitting}
            data-testid="confirm-deactivate-btn"
          >
            {isSubmitting ? 'Deactivating…' : 'Deactivate User'}
          </Button>
        </>
      }
    >
      {user && (
        <div className={sharedStyles.form}>
          {errorMessage && (
            <Banner variant="error" testId="deactivate-user-error">
              {errorMessage}
            </Banner>
          )}

          <Banner variant="warning">
            Deactivating <strong>{user.username}</strong> ({ROLE_LABELS[user.role]})
            immediately revokes all active Bearer tokens and blocks future sign-ins until
            reactivated.
          </Banner>
        </div>
      )}
    </Modal>
  );
}
