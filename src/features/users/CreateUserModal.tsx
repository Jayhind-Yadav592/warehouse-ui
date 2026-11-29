import { useEffect, useId, useState, type FormEvent } from 'react';

import { ApiError } from '../../api/client';
import { useApis } from '../../auth/AuthContext';
import { Banner } from '../../components/Banner';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import sharedStyles from '../../styles/shared.module.css';
import type { Role, UserRecord } from '../../types/api';
import { validatePasswordInput } from './userValidation';

export interface CreateUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (createdUser: UserRecord) => Promise<void> | void;
}

type AssignableRole = Extract<Role, 'AUDITOR' | 'TECHNICIAN'>;
type CreateField = 'username' | 'password' | 'role' | 'is_active';
type CreateFieldErrors = Partial<Record<CreateField, string>>;

export function CreateUserModal({
  isOpen,
  onClose,
  onSuccess,
}: CreateUserModalProps) {
  const { usersApi } = useApis();
  const formId = useId();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AssignableRole>('TECHNICIAN');
  const [isActive, setIsActive] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<CreateFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setUsername('');
    setPassword('');
    setRole('TECHNICIAN');
    setIsActive(true);
    setFieldErrors({});
    setFormError(null);
    setIsSubmitting(false);
  }, [isOpen]);

  const validateClient = (): boolean => {
    const nextErrors: CreateFieldErrors = {};
    const trimmedUsername = username.trim();

    if (!trimmedUsername) {
      nextErrors.username = 'Username is required.';
    } else if (trimmedUsername.length > 150) {
      nextErrors.username = 'Username must be 150 characters or fewer.';
    }

    const passwordErr = validatePasswordInput(password);
    if (passwordErr) {
      nextErrors.password = passwordErr;
    }

    if (role !== 'AUDITOR' && role !== 'TECHNICIAN') {
      nextErrors.role = 'Role assignment is restricted to Auditor or Technician.';
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setFormError('Please fix the highlighted validation errors before creating.');
      return false;
    }
    return true;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validateClient()) {
      return;
    }

    setFormError(null);
    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const created = await usersApi.create({
        username: username.trim(),
        password,
        role,
        is_active: isActive,
      });
      await onSuccess(created);
    } catch (error) {
      if (error instanceof ApiError) {
        setFormError(error.message || error.detail);
        const mapped: CreateFieldErrors = {};
        for (const field of ['username', 'password', 'role', 'is_active'] as const) {
          const msg = error.getFieldError(field);
          if (msg) {
            mapped[field] = msg;
          }
        }
        setFieldErrors(mapped);
      } else if (error instanceof Error && error.message) {
        setFormError(error.message);
      } else {
        setFormError('Unable to create user account. Please try again.');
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
      title="Create User"
      description="Provision a new Auditor or Technician account."
      testId="create-user-dialog"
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
            data-testid="create-user-submit-btn"
          >
            {isSubmitting ? 'Creating…' : 'Create User'}
          </Button>
        </>
      }
    >
      <form id={formId} className={sharedStyles.form} onSubmit={handleSubmit} noValidate>
        {formError && (
          <Banner variant="error" testId="create-user-error">
            {formError}
          </Banner>
        )}

        <div className={sharedStyles.field}>
          <label htmlFor="create-username" className={sharedStyles.label}>
            Username
          </label>
          <input
            id="create-username"
            name="username"
            type="text"
            autoComplete="off"
            maxLength={150}
            className={[
              sharedStyles.input,
              fieldErrors.username ? sharedStyles.inputError : '',
            ]
              .filter(Boolean)
              .join(' ')}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            aria-invalid={Boolean(fieldErrors.username)}
            aria-describedby={fieldErrors.username ? 'create-username-error' : undefined}
            disabled={isSubmitting}
            placeholder="e.g. ops_technician"
          />
          {fieldErrors.username && (
            <p id="create-username-error" className={sharedStyles.fieldError} role="alert">
              {fieldErrors.username}
            </p>
          )}
        </div>

        <div className={sharedStyles.field}>
          <label htmlFor="create-password" className={sharedStyles.label}>
            Password
          </label>
          <input
            id="create-password"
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
              fieldErrors.password ? 'create-password-error' : 'create-password-hint'
            }
            disabled={isSubmitting}
            placeholder="8–128 characters, no whitespace"
          />
          <p id="create-password-hint" className={sharedStyles.fieldHint}>
            Must be 8–128 characters with no spaces or whitespace.
          </p>
          {fieldErrors.password && (
            <p id="create-password-error" className={sharedStyles.fieldError} role="alert">
              {fieldErrors.password}
            </p>
          )}
        </div>

        <div className={sharedStyles.field}>
          <label htmlFor="create-role" className={sharedStyles.label}>
            Role
          </label>
          <select
            id="create-role"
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
            aria-describedby={fieldErrors.role ? 'create-role-error' : undefined}
            disabled={isSubmitting}
          >
            <option value="TECHNICIAN">Technician (Load &amp; Unload)</option>
            <option value="AUDITOR">Auditor (Read-Only &amp; Dashboard)</option>
          </select>
          {fieldErrors.role && (
            <p id="create-role-error" className={sharedStyles.fieldError} role="alert">
              {fieldErrors.role}
            </p>
          )}
        </div>

        <label className={sharedStyles.checkboxRow} htmlFor="create-is-active">
          <input
            id="create-is-active"
            name="is_active"
            type="checkbox"
            className={sharedStyles.checkbox}
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            disabled={isSubmitting}
          />
          <span className={sharedStyles.label}>Account is active (can sign in immediately)</span>
        </label>
      </form>
    </Modal>
  );
}
