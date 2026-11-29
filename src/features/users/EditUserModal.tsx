import { useEffect, useId, useState, type FormEvent } from 'react';

import { ApiError } from '../../api/client';
import { useApis } from '../../auth/AuthContext';
import { ROLE_LABELS } from '../../auth/permissions';
import { Badge } from '../../components/Badge';
import { Banner } from '../../components/Banner';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import sharedStyles from '../../styles/shared.module.css';
import type { Role, UpdateUserPayload, UserRecord } from '../../types/api';
import { validatePasswordInput } from './userValidation';

export interface EditUserModalProps {
  user: UserRecord | null;
  currentUserId: number | null;
  onClose: () => void;
  onSuccess: (updatedUser: UserRecord) => Promise<void> | void;
}

type AssignableRole = Extract<Role, 'AUDITOR' | 'TECHNICIAN'>;
type EditField = 'role' | 'password';
type EditFieldErrors = Partial<Record<EditField, string>>;

export function EditUserModal({
  user,
  currentUserId,
  onClose,
  onSuccess,
}: EditUserModalProps) {
  const { usersApi } = useApis();
  const formId = useId();

  const [role, setRole] = useState<Role>('TECHNICIAN');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<EditFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isOpen = user !== null;
  const isAdminAccount = user?.role === 'ADMIN';
  const isSelf = Boolean(user && currentUserId !== null && user.id === currentUserId);

  useEffect(() => {
    if (!user) {
      return;
    }
    setRole(user.role);
    setPassword('');
    setFieldErrors({});
    setFormError(null);
    setIsSubmitting(false);
  }, [user]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) {
      return;
    }

    const nextErrors: EditFieldErrors = {};
    const roleChanged = !isAdminAccount && role !== user.role;
    const hasPassword = password.length > 0;

    if (!isAdminAccount && role !== 'AUDITOR' && role !== 'TECHNICIAN') {
      nextErrors.role = 'Role assignment is restricted to Auditor or Technician.';
    }

    if (hasPassword) {
      const passwordErr = validatePasswordInput(password);
      if (passwordErr) {
        nextErrors.password = passwordErr;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setFormError('Please correct the highlighted validation errors.');
      return;
    }

    if (!roleChanged && !hasPassword) {
      setFieldErrors({});
      setFormError(
        isAdminAccount
          ? 'Enter a new password to reset this Admin account.'
          : 'Change the role or enter a new password to save updates.',
      );
      return;
    }

    const payload: UpdateUserPayload = {};
    if (roleChanged) {
      payload.role = role;
    }
    if (hasPassword) {
      payload.password = password;
    }

    setFormError(null);
    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const updated = await usersApi.update(user.id, payload);
      await onSuccess(updated);
    } catch (error) {
      if (error instanceof ApiError) {
        setFormError(error.message || error.detail);
        const mapped: EditFieldErrors = {};
        for (const field of ['role', 'password'] as const) {
          const msg = error.getFieldError(field);
          if (msg) {
            mapped[field] = msg;
          }
        }
        setFieldErrors(mapped);
      } else if (error instanceof Error && error.message) {
        setFormError(error.message);
      } else {
        setFormError('Unable to update user account. Please try again.');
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
      title="Edit User / Reset Password"
      description={
        user
          ? `Update permitted settings or reset password for ${user.username}.`
          : undefined
      }
      testId="edit-user-dialog"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            loading={isSubmitting}
            disabled={isSubmitting}
            data-testid="edit-user-submit-btn"
          >
            {isSubmitting ? 'Saving…' : 'Save Changes'}
          </Button>
        </>
      }
    >
      {user && (
        <form id={formId} className={sharedStyles.form} onSubmit={handleSubmit} noValidate>
          {formError && (
            <Banner variant="error" testId="edit-user-error">
              {formError}
            </Banner>
          )}

          <dl className={sharedStyles.detailList}>
            <div className={sharedStyles.detailItem}>
              <dt className={sharedStyles.detailTerm}>Username</dt>
              <dd className={[sharedStyles.detailValue, sharedStyles.mono].join(' ')}>
                {user.username}
              </dd>
            </div>
            <div className={sharedStyles.detailItem}>
              <dt className={sharedStyles.detailTerm}>Current Status</dt>
              <dd className={sharedStyles.detailValue}>
                <Badge variant={user.is_active ? 'success' : 'neutral'}>
                  {user.is_active ? 'Active' : 'Inactive'}
                </Badge>
              </dd>
            </div>
          </dl>

          {isAdminAccount ? (
            <Banner variant="info" testId="edit-role-readonly">
              Role: <strong>{ROLE_LABELS[user.role]}</strong>. Admin role assignment is
              read-only and cannot be changed or demoted here.
            </Banner>
          ) : (
            <div className={sharedStyles.field}>
              <label htmlFor="edit-role" className={sharedStyles.label}>
                Role
              </label>
              <select
                id="edit-role"
                name="role"
                className={[
                  sharedStyles.select,
                  fieldErrors.role ? sharedStyles.inputError : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                value={role}
                onChange={(e) => setRole(e.target.value as AssignableRole)}
                aria-invalid={Boolean(fieldErrors.role)}
                aria-describedby={fieldErrors.role ? 'edit-role-error' : undefined}
                disabled={isSubmitting}
              >
                <option value="TECHNICIAN">Technician (Load &amp; Unload)</option>
                <option value="AUDITOR">Auditor (Read-Only &amp; Dashboard)</option>
              </select>
              {fieldErrors.role && (
                <p id="edit-role-error" className={sharedStyles.fieldError} role="alert">
                  {fieldErrors.role}
                </p>
              )}
            </div>
          )}

          <div className={sharedStyles.field}>
            <label htmlFor="edit-password" className={sharedStyles.label}>
              New Password (optional)
            </label>
            <input
              id="edit-password"
              name="password"
              type="password"
              autoComplete="new-password"
              maxLength={128}
              className={[
                sharedStyles.input,
                fieldErrors.password ? sharedStyles.inputError : '',
              ]
                .filter(Boolean)
                .join(' ')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={
                fieldErrors.password ? 'edit-password-error' : 'edit-password-hint'
              }
              disabled={isSubmitting}
              placeholder="Leave blank to keep existing password"
            />
            <p id="edit-password-hint" className={sharedStyles.fieldHint}>
              {isSelf
                ? 'Optional (8–128 chars, no whitespace). Resetting your own password revokes active tokens and requires signing in again.'
                : 'Optional (8–128 chars, no whitespace). Resetting a password immediately revokes that user’s active sessions.'}
            </p>
            {fieldErrors.password && (
              <p id="edit-password-error" className={sharedStyles.fieldError} role="alert">
                {fieldErrors.password}
              </p>
            )}
          </div>
        </form>
      )}
    </Modal>
  );
}
