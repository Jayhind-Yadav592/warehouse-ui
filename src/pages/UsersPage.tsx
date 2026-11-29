import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyRound, RefreshCw, ShieldOff, UserCheck, UserPlus } from 'lucide-react';

import { ApiError } from '../api/client';
import { useApis, useAuth } from '../auth/AuthContext';
import { ROLE_LABELS } from '../auth/permissions';
import { Badge, type BadgeVariant } from '../components/Badge';
import { Banner } from '../components/Banner';
import { Button } from '../components/Button';
import { Spinner } from '../components/Spinner';
import { CreateUserModal } from '../features/users/CreateUserModal';
import { DeactivateUserModal } from '../features/users/DeactivateUserModal';
import { EditUserModal } from '../features/users/EditUserModal';
import sharedStyles from '../styles/shared.module.css';
import type { DeactivateUserResponse, Role, UserRecord } from '../types/api';
import { formatDateTime, isAbortError } from '../utils/format';

const ROLE_BADGE_VARIANT: Record<Role, BadgeVariant> = {
  ADMIN: 'primary',
  AUDITOR: 'warning',
  TECHNICIAN: 'success',
};

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const { usersApi } = useApis();

  const [users, setUsers] = useState<UserRecord[]>([]);
  const [hasLoaded, setHasLoaded] = useState(false);
  const hasLoadedRef = useRef(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRecord | null>(null);
  const [deactivatingUser, setDeactivatingUser] = useState<UserRecord | null>(null);
  const [reactivatingUserId, setReactivatingUserId] = useState<number | null>(null);

  const fetchUsers = useCallback(
    async (isManual = false, signal?: AbortSignal) => {
      if (isManual) {
        setIsRefreshing(true);
      } else if (!hasLoadedRef.current) {
        setIsLoading(true);
      }
      setErrorMessage(null);

      try {
        const list = await usersApi.list(signal);
        if (!signal?.aborted) {
          hasLoadedRef.current = true;
          setUsers(list);
          setHasLoaded(true);
        }
      } catch (error) {
        if (isAbortError(error) || signal?.aborted) {
          return;
        }
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Unable to load warehouse user directory.',
        );
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [usersApi],
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchUsers(false, controller.signal);
    return () => {
      controller.abort();
    };
  }, [fetchUsers]);

  const handleCreateSuccess = async (created: UserRecord) => {
    setCreateOpen(false);
    await fetchUsers(true);
    setStatusMessage(
      `Created ${ROLE_LABELS[created.role].toLowerCase()} account '${created.username}'.`,
    );
  };

  const handleEditSuccess = async (updated: UserRecord) => {
    setEditingUser(null);
    await fetchUsers(true);
    setStatusMessage(`Updated account settings for '${updated.username}'.`);
  };

  const handleDeactivateSuccess = async (response: DeactivateUserResponse) => {
    setDeactivatingUser(null);
    await fetchUsers(true);
    setStatusMessage(response.detail);
  };

  const handleReactivate = async (target: UserRecord) => {
    setErrorMessage(null);
    setReactivatingUserId(target.id);
    try {
      const updated = await usersApi.update(target.id, { is_active: true });
      await fetchUsers(true);
      setStatusMessage(`Reactivated user '${updated.username}'.`);
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message || error.detail);
      } else if (error instanceof Error && error.message) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage(`Unable to reactivate '${target.username}'.`);
      }
    } finally {
      setReactivatingUserId(null);
    }
  };

  return (
    <section className={sharedStyles.page} data-testid="page-users">
      <div className={sharedStyles.pageHeader}>
        <div className={sharedStyles.headerTitleBlock}>
          <h1 className={sharedStyles.pageTitle}>User Administration</h1>
          <p className={sharedStyles.pageSubtitle}>
            Create Auditor/Technician accounts, assign roles, reset passwords, and
            deactivate or restore access.
          </p>
        </div>

        <div className={sharedStyles.headerActions}>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void fetchUsers(true)}
            loading={isRefreshing}
            leftIcon={<RefreshCw size={15} aria-hidden="true" />}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            data-testid="create-user-btn"
            onClick={() => setCreateOpen(true)}
            leftIcon={<UserPlus size={16} aria-hidden="true" />}
          >
            + Create User
          </Button>
        </div>
      </div>

      {statusMessage && (
        <Banner
          variant="success"
          testId="status-banner"
          onDismiss={() => setStatusMessage(null)}
        >
          {statusMessage}
        </Banner>
      )}

      {isLoading && !hasLoaded ? (
        <div className={[sharedStyles.card, sharedStyles.loadingBox].join(' ')}>
          <Spinner size="lg" showLabel label="Loading user directory…" />
        </div>
      ) : errorMessage && !hasLoaded ? (
        <Banner
          variant="error"
          title="Unable to load users"
          action={
            <Button variant="primary" size="sm" onClick={() => void fetchUsers(false)}>
              Retry
            </Button>
          }
        >
          {errorMessage}
        </Banner>
      ) : (
        <div className={sharedStyles.card}>
          {errorMessage && (
            <div style={{ marginBottom: 'var(--space-4)' }}>
              <Banner variant="error" onDismiss={() => setErrorMessage(null)}>
                {errorMessage}
              </Banner>
            </div>
          )}

          <div className={sharedStyles.cardHeader}>
            <div>
              <h2 className={sharedStyles.cardTitle}>Warehouse Accounts</h2>
              <p className={sharedStyles.cardSubtitle}>
                {users.length} total account{users.length === 1 ? '' : 's'} configured
              </p>
            </div>
            <Badge variant="primary">Admin Only</Badge>
          </div>

          {users.length === 0 ? (
            <div className={sharedStyles.emptyState}>No user accounts found.</div>
          ) : (
            <div className={sharedStyles.tableScroll}>
              <table className={sharedStyles.table} data-testid="users-table">
                <thead>
                  <tr>
                    <th scope="col">Username</th>
                    <th scope="col">Role</th>
                    <th scope="col">Status</th>
                    <th scope="col">Last Login</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((record) => {
                    const isSelf =
                      currentUser !== null && record.id === currentUser.id;
                    const isReactivating = reactivatingUserId === record.id;

                    return (
                      <tr key={record.id} data-testid={`user-row-${record.username}`}>
                        <td>
                          <div
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.5rem',
                              flexWrap: 'wrap',
                            }}
                          >
                            <span className={sharedStyles.mono}>{record.username}</span>
                            {isSelf && <Badge variant="neutral">You</Badge>}
                          </div>
                        </td>
                        <td>
                          <Badge variant={ROLE_BADGE_VARIANT[record.role]}>
                            {ROLE_LABELS[record.role]}
                          </Badge>
                        </td>
                        <td>
                          <Badge variant={record.is_active ? 'success' : 'danger'}>
                            {record.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </td>
                        <td>{formatDateTime(record.last_login, 'Never')}</td>
                        <td>
                          <div
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.5rem',
                              flexWrap: 'wrap',
                            }}
                          >
                            <Button
                              variant="secondary"
                              size="sm"
                              data-testid={`reset-password-btn-${record.username}`}
                              onClick={() => setEditingUser(record)}
                              leftIcon={<KeyRound size={14} aria-hidden="true" />}
                            >
                              Edit / Reset Password
                            </Button>

                            {record.is_active ? (
                              <Button
                                variant="danger"
                                size="sm"
                                disabled={isSelf}
                                title={
                                  isSelf
                                    ? 'You cannot deactivate your own account.'
                                    : `Deactivate ${record.username}`
                                }
                                data-testid={`toggle-active-btn-${record.username}`}
                                onClick={() => setDeactivatingUser(record)}
                                leftIcon={<ShieldOff size={14} aria-hidden="true" />}
                              >
                                Deactivate
                              </Button>
                            ) : (
                              <Button
                                variant="secondary"
                                size="sm"
                                loading={isReactivating}
                                disabled={isSelf || isReactivating}
                                data-testid={`toggle-active-btn-${record.username}`}
                                onClick={() => void handleReactivate(record)}
                                leftIcon={<UserCheck size={14} aria-hidden="true" />}
                              >
                                Reactivate
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <CreateUserModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onSuccess={handleCreateSuccess}
      />

      <EditUserModal
        user={editingUser}
        currentUserId={currentUser?.id ?? null}
        onClose={() => setEditingUser(null)}
        onSuccess={handleEditSuccess}
      />

      <DeactivateUserModal
        user={deactivatingUser}
        onClose={() => setDeactivatingUser(null)}
        onSuccess={handleDeactivateSuccess}
      />
    </section>
  );
}
