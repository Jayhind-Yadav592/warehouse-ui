import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useApis, useAuth } from '../auth/AuthContext';
import { canOperateStock, ROLE_LABELS } from '../auth/permissions';
import { Badge } from '../components/Badge';
import { Banner } from '../components/Banner';
import { Button } from '../components/Button';
import { Spinner } from '../components/Spinner';
import { LoadPalletModal } from '../features/pallets/LoadPalletModal';
import { UnloadConfirmModal } from '../features/pallets/UnloadConfirmModal';
import { CellDetailsPanel } from '../features/warehouse-map/CellDetailsPanel';
import { WarehouseGrid } from '../features/warehouse-map/WarehouseGrid';
import {
  MAP_POLL_INTERVAL_MS,
  STORAGE_CAPACITY,
} from '../features/warehouse-map/warehouseMapUtils';
import sharedStyles from '../styles/shared.module.css';
import type {
  LocationPallet,
  LocationsResponse,
  OperationResponse,
  WarehouseLocation,
} from '../types/api';
import { isAbortError } from '../utils/format';
import styles from './WarehouseMapPage.module.css';

type FetchSource = 'initial' | 'poll' | 'manual' | 'operation' | 'visibility' | 'focus';

interface StatusBannerState {
  variant: 'success' | 'info' | 'warning';
  message: string;
}

interface ViewedCellSnapshot {
  code: string;
  isOccupied: boolean;
  palletId: number | null;
}

export function WarehouseMapPage() {
  const { user, isAuthenticated } = useAuth();
  const { locationsApi } = useApis();
  const canMutate = canOperateStock(user?.role);

  const [locationsData, setLocationsData] = useState<LocationsResponse | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [initialError, setInitialError] = useState<string | null>(null);
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [isPageVisible, setIsPageVisible] = useState(() =>
    typeof document === 'undefined' ? true : document.visibilityState === 'visible',
  );

  // Derive active cell & pallet strictly from live polled locations via code only.
  const [selectedLocationCode, setSelectedLocationCode] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<StatusBannerState | null>(null);
  const [loadModalState, setLoadModalState] = useState<{
    open: boolean;
    initialDestination: string | null;
  }>({ open: false, initialDestination: null });
  const [unloadTarget, setUnloadTarget] = useState<{
    locationCode: string;
    pallet: LocationPallet;
  } | null>(null);

  const detailsPanelRef = useRef<HTMLElement>(null);
  const isMountedRef = useRef(true);
  const pollTimerRef = useRef<number | null>(null);
  const activeAbortRef = useRef<AbortController | null>(null);
  const inFlightSourceRef = useRef<FetchSource | null>(null);
  const requestSeqRef = useRef(0);
  const hasLoadedOnceRef = useRef(false);
  const selectedCodeRef = useRef<string | null>(null);
  const viewedCellSnapshotRef = useRef<ViewedCellSnapshot | null>(null);

  selectedCodeRef.current = selectedLocationCode;

  const clearPollTimer = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const fetchLocationsRef = useRef<
    (
      source: FetchSource,
      options?: { suppressCrossSessionBannerForCode?: string },
    ) => Promise<LocationsResponse | null>
  >(async () => null);

  const scheduleNextPoll = useCallback(() => {
    clearPollTimer();
    if (
      !isMountedRef.current ||
      !isAuthenticated ||
      !hasLoadedOnceRef.current ||
      typeof document === 'undefined' ||
      document.visibilityState !== 'visible'
    ) {
      return;
    }
    pollTimerRef.current = window.setTimeout(() => {
      void fetchLocationsRef.current('poll');
    }, MAP_POLL_INTERVAL_MS);
  }, [clearPollTimer, isAuthenticated]);

  const fetchLocations = useCallback(
    async (
      source: FetchSource,
      options?: { suppressCrossSessionBannerForCode?: string },
    ): Promise<LocationsResponse | null> => {
      if (!isMountedRef.current || !isAuthenticated) {
        return null;
      }

      if (
        (source === 'focus' || source === 'visibility') &&
        activeAbortRef.current !== null &&
        inFlightSourceRef.current !== 'poll'
      ) {
        return null;
      }

      clearPollTimer();
      activeAbortRef.current?.abort();

      const controller = new AbortController();
      activeAbortRef.current = controller;
      inFlightSourceRef.current = source;
      const seq = ++requestSeqRef.current;

      if (source === 'manual') {
        setIsManualRefreshing(true);
      }
      if (!hasLoadedOnceRef.current && (source === 'initial' || source === 'manual')) {
        setInitialLoading(true);
        setInitialError(null);
      }

      try {
        const data = await locationsApi.list(controller.signal);
        if (
          !isMountedRef.current ||
          controller.signal.aborted ||
          seq !== requestSeqRef.current
        ) {
          return null;
        }

        hasLoadedOnceRef.current = true;

        const currentCode = selectedCodeRef.current;
        if (currentCode) {
          const nextLoc = data.locations.find((loc) => loc.code === currentCode) ?? null;
          if (nextLoc) {
            const nextOccupied = nextLoc.is_occupied;
            const nextPalletId = nextLoc.pallet?.id ?? null;
            const prevSnapshot = viewedCellSnapshotRef.current;

            if (options?.suppressCrossSessionBannerForCode === currentCode) {
              viewedCellSnapshotRef.current = {
                code: currentCode,
                isOccupied: nextOccupied,
                palletId: nextPalletId,
              };
            } else if (prevSnapshot && prevSnapshot.code === currentCode) {
              if (
                prevSnapshot.isOccupied !== nextOccupied ||
                prevSnapshot.palletId !== nextPalletId
              ) {
                viewedCellSnapshotRef.current = {
                  code: currentCode,
                  isOccupied: nextOccupied,
                  palletId: nextPalletId,
                };
                setStatusBanner({
                  variant: 'info',
                  message:
                    nextOccupied && nextLoc.pallet
                      ? `Location ${currentCode} was updated in another session and now holds pallet ${nextLoc.pallet.pallet_number}.`
                      : `Location ${currentCode} was updated in another session and is now free.`,
                });
              }
            } else {
              viewedCellSnapshotRef.current = {
                code: currentCode,
                isOccupied: nextOccupied,
                palletId: nextPalletId,
              };
            }
          }
        }

        setLocationsData(data);
        setInitialLoading(false);
        setInitialError(null);
        setIsReconnecting(false);
        setLastUpdated(new Date());
        return data;
      } catch (error) {
        if (
          isAbortError(error) ||
          controller.signal.aborted ||
          !isMountedRef.current ||
          seq !== requestSeqRef.current
        ) {
          return null;
        }
        if (!hasLoadedOnceRef.current) {
          setInitialError(
            error instanceof Error
              ? error.message
              : 'Unable to load warehouse floor state.',
          );
          setInitialLoading(false);
        } else {
          // Preserve last known map state and show subtle reconnecting badge.
          setIsReconnecting(true);
        }
        return null;
      } finally {
        if (seq === requestSeqRef.current) {
          activeAbortRef.current = null;
          inFlightSourceRef.current = null;
          if (source === 'manual') {
            setIsManualRefreshing(false);
          }
          scheduleNextPoll();
        }
      }
    },
    [clearPollTimer, isAuthenticated, locationsApi, scheduleNextPoll],
  );

  fetchLocationsRef.current = fetchLocations;

  useEffect(() => {
    isMountedRef.current = true;
    if (!isAuthenticated) {
      clearPollTimer();
      activeAbortRef.current?.abort();
      return () => {
        isMountedRef.current = false;
      };
    }

    void fetchLocations('initial');

    const handleVisibilityChange = () => {
      const visible = document.visibilityState === 'visible';
      setIsPageVisible(visible);
      if (!visible) {
        clearPollTimer();
        if (inFlightSourceRef.current === 'poll') {
          activeAbortRef.current?.abort();
        }
      } else if (hasLoadedOnceRef.current) {
        void fetchLocations('visibility');
      }
    };

    const handleWindowFocus = () => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible' &&
        hasLoadedOnceRef.current
      ) {
        void fetchLocations('focus');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleWindowFocus);

    return () => {
      isMountedRef.current = false;
      clearPollTimer();
      activeAbortRef.current?.abort();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, [clearPollTimer, fetchLocations, isAuthenticated]);

  const locations = locationsData?.locations ?? [];

  const selectedLocation = useMemo(
    () =>
      selectedLocationCode
        ? locations.find((loc) => loc.code === selectedLocationCode) ?? null
        : null,
    [locations, selectedLocationCode],
  );

  const handleSelectLocation = (code: string) => {
    setSelectedLocationCode(code);
    selectedCodeRef.current = code;
    const loc = locations.find((item) => item.code === code) ?? null;
    viewedCellSnapshotRef.current = loc
      ? {
          code,
          isOccupied: loc.is_occupied,
          palletId: loc.pallet?.id ?? null,
        }
      : null;

    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      detailsPanelRef.current?.scrollIntoView?.({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  };

  const handleOpenLoadModal = (initialDestination: string | null = null) => {
    setLoadModalState({ open: true, initialDestination });
  };

  const handleOpenUnloadModal = (location: WarehouseLocation) => {
    if (!location.pallet) {
      return;
    }
    setUnloadTarget({
      locationCode: location.code,
      pallet: location.pallet,
    });
  };

  const handleLoadSuccess = async (response: OperationResponse) => {
    const destCode = response.pallet.current_location_code;
    setLoadModalState({ open: false, initialDestination: null });

    if (destCode) {
      setSelectedLocationCode(destCode);
      selectedCodeRef.current = destCode;
      viewedCellSnapshotRef.current = {
        code: destCode,
        isOccupied: true,
        palletId: response.pallet.id,
      };
    }

    await fetchLocations('operation', {
      suppressCrossSessionBannerForCode: destCode ?? undefined,
    });

    setStatusBanner({
      variant: 'success',
      message: response.detail,
    });
  };

  const handleUnloadSuccess = async (
    response: OperationResponse,
    unloadedCode: string,
  ) => {
    setUnloadTarget(null);
    setSelectedLocationCode(unloadedCode);
    selectedCodeRef.current = unloadedCode;
    viewedCellSnapshotRef.current = {
      code: unloadedCode,
      isOccupied: false,
      palletId: null,
    };

    await fetchLocations('operation', {
      suppressCrossSessionBannerForCode: unloadedCode,
    });

    setStatusBanner({
      variant: 'success',
      message: response.detail,
    });
  };

  return (
    <section className={sharedStyles.page} data-testid="page-map">
      <div className={sharedStyles.pageHeader}>
        <div className={sharedStyles.headerTitleBlock}>
          <h1 className={sharedStyles.pageTitle}>Warehouse Map</h1>
          <p className={sharedStyles.pageSubtitle}>
            5×5 automated storage floor (transfer point A1 and 24 storage slots A2–E5).
          </p>
        </div>
        {user && (
          <Badge variant={canMutate ? 'success' : 'warning'}>
            {ROLE_LABELS[user.role]} · {canMutate ? 'Load / Unload Enabled' : 'Read-Only'}
          </Badge>
        )}
      </div>

      {statusBanner && (
        <Banner
          variant={statusBanner.variant}
          testId="status-banner"
          onDismiss={() => setStatusBanner(null)}
        >
          {statusBanner.message}
        </Banner>
      )}

      {initialLoading && !locationsData ? (
        <div className={[sharedStyles.card, sharedStyles.loadingBox].join(' ')}>
          <Spinner size="lg" showLabel label="Loading warehouse floor…" />
        </div>
      ) : initialError && !locationsData ? (
        <Banner
          variant="error"
          title="Unable to load warehouse floor"
          action={
            <Button variant="primary" size="sm" onClick={() => void fetchLocations('manual')}>
              Retry
            </Button>
          }
        >
          {initialError}
        </Banner>
      ) : (
        <div className={styles.layout}>
          <div className={[sharedStyles.card, styles.gridCard].join(' ')}>
            <WarehouseGrid
              locations={locations}
              occupiedCount={locationsData?.occupied_count ?? 0}
              freeCount={locationsData?.free_count ?? STORAGE_CAPACITY}
              totalCapacity={locationsData?.total_capacity ?? STORAGE_CAPACITY}
              selectedLocationCode={selectedLocationCode}
              onSelectLocation={handleSelectLocation}
              canOperateStock={canMutate}
              onOpenLoadModal={() => handleOpenLoadModal(null)}
              onManualRefresh={() => void fetchLocations('manual')}
              isManualRefreshing={isManualRefreshing}
              isReconnecting={isReconnecting}
              isPageVisible={isPageVisible}
              lastUpdated={lastUpdated}
            />
          </div>

          <div className={styles.detailsSlot}>
            <CellDetailsPanel
              panelRef={detailsPanelRef}
              selectedLocation={selectedLocation}
              canOperateStock={canMutate}
              onOpenLoadForLocation={(code) => handleOpenLoadModal(code)}
              onOpenUnloadForLocation={handleOpenUnloadModal}
            />
          </div>
        </div>
      )}

      {canMutate && (
        <>
          <LoadPalletModal
            isOpen={loadModalState.open}
            onClose={() => setLoadModalState({ open: false, initialDestination: null })}
            locations={locations}
            initialDestination={loadModalState.initialDestination}
            onSuccess={handleLoadSuccess}
            onConflictRefresh={() => void fetchLocations('operation')}
          />

          <UnloadConfirmModal
            isOpen={unloadTarget !== null}
            onClose={() => setUnloadTarget(null)}
            locationCode={unloadTarget?.locationCode ?? null}
            initialPallet={unloadTarget?.pallet ?? null}
            locations={locations}
            onSuccess={handleUnloadSuccess}
            onConflictRefresh={() => void fetchLocations('operation')}
          />
        </>
      )}
    </section>
  );
}
