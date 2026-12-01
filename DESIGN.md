# WareFlow System Design (`DESIGN.md`)

This document explains the architectural, data-model, security, concurrency, UX, polling, and reporting decisions behind **WareFlow**, linking [`./README.md`](./README.md), [`./AI_USAGE.md`](./AI_USAGE.md), and [`warehouse-api/README.md`](https://github.com/Jayhind-Yadav592/warehouse-api/blob/main/README.md).

---

## 1. Interpretation of the IIT Bombay Brief

The implementation follows the original IIT Bombay **"Full-stack take-home: Warehouse Management System"** brief as the primary source of truth:

- **5×5 Floor Layout (`A1`–`E5`):** Columns `A`–`E` and rows `1`–`5` form 25 discrete `WarehouseLocation` cells in row-major order.
- **Transfer Point `A1` vs 24 Storage Slots (`A2`–`E5`):** Cell `A1` is designated as `location_type="TRANSFER"`. It is excluded from the 24-slot storage capacity (`STORAGE_CAPACITY = 24`), excluded from load destination dropdowns, and rejected by backend validation (`400 Bad Request`) for load destinations and unload targets.
- **Immediate Load & Unload Lifecycle:**
  - **Load:** Moves a new pallet through `A1` into a free storage slot (`A2`–`E5`) immediately in a single atomic transaction (`A1 -> <slot>`).
  - **Unload:** Immediately returns an active pallet out through `A1` (`<slot> -> A1`) and removes it from active stock (`status="UNLOADED"`, `current_location=None`). No separate `A1` tray-clear step exists.
- **Backend-Authoritative RBAC:** Role permissions (`ADMIN`, `AUDITOR`, `TECHNICIAN`) are enforced on every Django REST Framework view, independent of frontend UI visibility rules.
- **Synthetic Data:** Sample occupancy snapshots (`D-7`..`D-1`) and initial sample pallets (`PLT-1001`..`PLT-1004` when empty) are deterministic, synthetic data clearly separated from live database counts.

---

## 2. System Architecture & Relational Data Relationships

### High-Level Architecture

```text
+-----------------------------------+        HTTPS / JSON        +-----------------------------------+
|  Browser (React 18 + TypeScript)  | <------------------------> |   WareFlow API (Django 5.1 / DRF) |
|  - AuthProvider (localStorage)    |   Authorization: Bearer    |   - BearerTokenAuthentication     |
|  - WarehouseMapPage (2200ms poll) |                            |   - Role RBAC Permissions         |
|  - Modals / SVG Chart / Users     |                            |   - Atomic Load/Unload Txns       |
+-----------------------------------+                            +-----------------------------------+
                                                                                   |
                                                                      SQLite (SQLITE_PATH, local eval)
                                                                       or PostgreSQL (DATABASE_URL)
                                                                                   v
                                                                 +-----------------------------------+
                                                                 |       Relational Database         |
                                                                 |  User, AuthToken, Shuttle,        |
                                                                 |  WarehouseLocation, Pallet,       |
                                                                 |  PalletMovement,                  |
                                                                 |  DailyOccupancySnapshot           |
                                                                 +-----------------------------------+
```

### Relational Models & Cardinalities

```text
User (1) ───────────< (N) AuthToken               [on_delete=CASCADE]
User (1) ───────────< (N) PalletMovement          [actor, on_delete=PROTECT]

WarehouseLocation (1) ── (0..1 ACTIVE / N total) Pallet
                                                  [current_location, on_delete=PROTECT;
                                                   partial unique index on current_location
                                                   where status='ACTIVE']

WarehouseLocation (1) ──< (N) PalletMovement      [source_location / destination_location,
                                                   on_delete=PROTECT]

Pallet (1) ─────────< (N) PalletMovement          [on_delete=PROTECT]

Shuttle               (standalone DB-backed telemetry row: SH-01)
DailyOccupancySnapshot (1 row per date, invariant: occupied_count + free_count == 24)
```

### Why Unloading Sets `status="UNLOADED"` & `current_location=None`

Deleting a `Pallet` on unload would violate `PalletMovement.pallet` (`on_delete=PROTECT`) and destroy stock audit history. Leaving `current_location` populated on an unloaded pallet would occupy the slot or keep uniqueness locks. Instead, `Pallet` enforces database check constraint `chk_pallet_active_location_invariant`:

- `ACTIVE` pallets **must** have `current_location IS NOT NULL` (and `STORAGE` type via `clean()`).
- `UNLOADED` pallets **must** have `current_location IS NULL`.

Combining this invariant with three partial unique constraints (`condition=Q(status="ACTIVE")`):
1. `uniq_active_pallet_location` (`current_location`)
2. `uniq_active_pallet_number_ci` (`Lower("pallet_number")`)
3. `uniq_active_barcode_ci` (`Lower("barcode")`)

ensures unloading **atomically releases** the storage slot, pallet number, and barcode for future reuse while preserving immutable `Pallet` and `PalletMovement` audit records forever.

---

## 3. Frontend Component Structure & Routing

- **Routing (`src/routes/`):**
  - `AppRoutes`: defines public `/` (`HomePage` architectural landing overview, issuing zero protected API requests), public `/login`, protected authenticated shell (`ProtectedRoute` -> `AppShell`), `/map`, `/shuttle`, role-guarded `/dashboard` (`ADMIN`, `AUDITOR`), role-guarded `/users` (`ADMIN`), and fallback `*` -> `NotFoundPage`.
  - `ProtectedRoute`: gates routes behind `AuthProvider` hydration (`loading` spinner + `3000ms` cold-start banner, `error` retry screen, or redirect to `/login`).
  - `RoleRoute`: evaluates `hasAnyRole(user.role, allowedRoles)` and renders `AccessDeniedPage` in-place on unauthorized navigation.
- **Shared Shell & Primitives (`src/components/`):** `AppShell` (desktop sticky deep-navy sidebar + sticky white top header with role badge & logout; tablet/mobile collapsible navigation drawer), `Button`, `Badge`, `Banner`, `Modal`, `Spinner`.
- **Pages (`src/pages/`):**
  - `HomePage`: public landing overview at `/` with inline isometric 3D warehouse/shuttle illustration, interactive-looking architectural 5×5 preview schematic (`A1` Transfer Point + `24` storage slots `A2–E5`), capabilities, workflow, and Admin/Auditor/Technician role overview linking to `/login` (or `/map` when signed in).
  - `LoginPage`: full-viewport split sign-in experience (clean white credential form panel paired with royal-blue brand panel) with client validation, show/hide character toggle, cold-start notice, and session-expiry banner (`sessionNotice`).
  - `WarehouseMapPage`: 2-column desktop / stacked mobile layout integrating `WarehouseGrid`, `CellDetailsPanel`, `LoadPalletModal`, and `UnloadConfirmModal`.
  - `ShuttlePage`: read-only view rendering `ShuttleStatusCard` (`SH-01`, status badge, accessible `role="progressbar"` battery meter, charge status pill, `updated_at`, out-of-scope hardware note).
  - `DashboardPage`: light enterprise Bento analytics surface with live capacity KPI cards out of `24`, 2-column Bento row pairing `FloorSlotMatrixCard` (live 24-slot matrix and row breakdown) with `OccupancyHistoryChart`, plus `ActivePalletsTable` and `RecentMovementsTable`.
  - `UsersPage`: account summary counters (`Total Accounts`, `Active Operators`, `Inactive Accounts`), user table (never exposing password hashes or tokens) with `CreateUserModal`, `EditUserModal`, `DeactivateUserModal`, and reactivation action.
  - `AccessDeniedPage` & `NotFoundPage`: clean recovery pages linking back to `/map`.

---

## 4. Authentication Flow & API Client Architecture

### Decision D1 Rationale: Multi-Session Bearer Tokens vs Cookies

Separate hosted HTTPS domains (e.g., Vercel `*.vercel.app` UI calling Railway `*.up.railway.app` API) suffer from cross-site `SameSite=Lax`/`None` cookie blocking in modern browsers, and single-token-per-user models (like DRF's default `Token` with `OneToOneField`) cause multi-tab or multi-context Playwright runs using the same account to invalidate each other on logout.

Therefore, WareFlow uses **`AuthToken` (`ForeignKey(User)`)** with **`BearerTokenAuthentication`**:
- Each login issues an independent 24-hour token (`Authorization: Bearer <token>`).
- `AuthProvider` persists the token in `localStorage` under `wareflow_auth_token` and listens to `window`'s `storage` event so signing out in one tab logs out sibling tabs cleanly while leaving independent browser contexts (such as Playwright multi-role tests) isolated.
- `POST /api/auth/logout/` revokes only the active token; deactivation or password reset revokes all tokens for that user.

### `ApiClient` Error Parsing & `401` vs `403` Handling

- `src/api/client.ts` (`parseApiError` -> `ApiError`) normalizes backend `{detail, code, errors}` payloads, HTML error pages, and network failures (`status: 0`, `code: 'network_error'`), flattening nested DRF field arrays into `fieldErrors` (`getFieldError(field)`).
- **`401 Unauthorized`:** Except on `/api/auth/login/`, `/api/auth/logout/`, and `/api/health/`, `ApiClient` invokes `onUnauthorized` (`clearAuthState`), clearing `localStorage` and redirecting the user to `/login` with a clear session-expired banner.
- **`403 Forbidden`:** Surfaces as a permission error or `AccessDeniedPage` **without** logging the user out or clearing their active token.

---

## 5. Role-Based Behavior, Validation & Concurrency Safeguards

### Role Capability Matrix (UI + Backend)

| Feature / Endpoint | `ADMIN` | `AUDITOR` | `TECHNICIAN` |
| :--- | :---: | :---: | :---: |
| Warehouse Map & Cell Inspection (`/map`, `GET /api/locations/`, `/api/pallets/...`) | Full | Read-Only | Full |
| Load & Unload Stock (`/api/operations/load/`, `/api/operations/unload/`) | Allowed | Hidden + `403` | Allowed |
| Shuttle Status (`/shuttle`, `GET /api/shuttle/`) | Read-Only | Read-Only | Read-Only |
| Auditor Dashboard (`/dashboard`, `GET /api/dashboard/summary/`) | Allowed | Allowed | Hidden + `403` |
| User Administration (`/users`, `/api/users/...`) | Allowed | Hidden + `403` | Hidden + `403` |

### Validation Rules

- **Load Pallet (`LoadOperationSerializer` + `LoadPalletModal`):** `pallet_number` (non-blank trimmed, max 64 chars), `barcode` (non-blank trimmed, max 64 chars), `item_name` (non-blank trimmed, max 128 chars), `quantity` (`StrictPositiveIntField`: integer `>= 1`, rejecting booleans, floats, and decimal strings; client enforces positive whole integer up to `2147483647`), `destination` (existing `STORAGE` slot; `A1` rejected).
- **Unload Pallet (`UnloadOperationSerializer` + `UnloadConfirmModal`):** `location` (existing `STORAGE` slot; `A1` rejected), optional `pallet_id` (`StrictPositiveIntField`).
- **User Administration (`UserCreateSerializer` / `UserUpdateSerializer` + `userValidation.ts`):** unique case-insensitive `username` (max 150 chars), `password` (8–128 chars, zero whitespace), creation restricted to `AUDITOR` or `TECHNICIAN`, Admin role cannot be assigned or demoted via API, and self-deactivation, self-demotion, and deactivating/demoting the last active admin are blocked.

### Backend Concurrency & Frontend Stale-State Guards

- **Backend Atomic Locking:** `LoadOperationView` and `UnloadOperationView` wrap reads and writes inside `transaction.atomic()` using `select_for_update()` (PostgreSQL row locking) and SQLite `WAL` + `busy_timeout=20000` + `transaction_mode="IMMEDIATE"` (writer serialization). Database `IntegrityError` is caught outside `transaction.atomic()` and mapped cleanly to `409 Conflict` (`{detail, code: "conflict", errors}`).
- **Derived Selected Cell State:** `WarehouseMapPage` stores only `selectedLocationCode` (not a stale `WarehouseLocation` snapshot) and derives `selectedLocation` via `useMemo` from live polled `locationsData`.
- **Stale Unload Detection (`UnloadConfirmModal`):** Compares `initialPallet.id` against live polled `locations`, rendering a warning banner and disabling `Confirm Unload` if another session emptied or replaced the slot, and passes `pallet_id` to `POST /api/operations/unload/` for server-side race protection.
- **Load Input Preservation (`LoadPalletModal`):** Form state resets only when `[isOpen, initialDestination]` changes — never on background `locations` polls. If the chosen destination becomes occupied mid-edit, `destinationBecameOccupied` warns the operator while preserving all typed pallet fields so they only need to pick another free slot.

---

## 6. Warehouse Grid Design, Accessibility & Responsive Behavior

- **Non-Color-Dependent Status Coding:** Each cell displays a distinct status color, semantic icon (`ArrowLeftRight` for `A1` Transfer, `CheckCircle2` for Free, `Package` for Occupied), and explicit text label (`Transfer`, `Free`, `Occupied`), paired with an explicit `warehouse-legend` bar. `A1` also uses a dashed amber border (`--color-transfer-border`).
- **Accessibility:**
  - Every cell button carries descriptive `aria-label` (`buildCellAriaLabel`) and `aria-pressed`.
  - Shared `<Modal>` (`src/components/Modal.tsx`) uses `role="dialog"`, `aria-modal="true"`, `aria-labelledby`/`aria-describedby`, `Escape` dismissal, `Tab`/`Shift+Tab` focus trapping, body scroll locking, and focus restoration on close.
  - Global `:focus-visible` ring (`2px solid --color-focus-ring`), skip-to-content link (`.skip-link`), `aria-live="polite"` sync/chart readouts, and `prefers-reduced-motion` support (`src/styles/global.css`).
  - Interactive buttons, inputs, and selects share `--min-tap-target: 44px` (`Button.md` / `.input` / `.select` / `.navLink`); grid cells maintain `min-height: 54px` (`>= 36px` verified at `390x844`) on narrow viewports and `68px`–`82px` on wider screens.
- **Responsive Layout:**
  - Desktop (`>= 1024px`): 2-column CSS Grid (`minmax(0, 1.4fr) minmax(320px, 1fr)`) with sticky `CellDetailsPanel`.
  - Mobile (`390x844` / `375px`): collapsible hamburger navigation drawer in `AppShell`, single-column map + details stack, `minmax(0, 1fr)` grid tracks with `overflow-x: clip` (preserving `position: sticky` on desktop sidebar, header, and details panel while preventing horizontal overflow), responsive `<Modal>` sizing fitting within viewport bounds, and smooth `scrollIntoView` to the details panel when tapping a cell (`window.innerWidth < 1024`).

---

## 7. Polling & Cross-Session Update Strategy

- **Sequential `2200ms` Polling (`MAP_POLL_INTERVAL_MS = 2200`):** `WarehouseMapPage` schedules the next `setTimeout` poll only in `finally` after the active `GET /api/locations/` request completes, guaranteeing cross-session changes appear well within the `<= 5s` SLA without overlapping poll requests.
- **`visibilitychange` & `window.focus` Optimization:** When `document.visibilityState !== 'visible'`, scheduled poll timers are cleared and in-flight poll requests are aborted (preserving Neon compute hours); returning to the tab (`visibilitychange` or `focus`) triggers an immediate refresh.
- **Abort & Resilience:** `AbortController` cancels in-flight requests on unmount, logout, or superseded manual/operation refreshes; transient network/poll failures preserve the last valid map state and surface a subtle `Reconnecting… (showing last known state)` indicator instead of wiping the grid.
- **External Change Banner:** Comparing `viewedCellSnapshotRef` against refreshed locations notifies the operator (`statusBanner`) if the currently inspected cell changed in another session.

---

## 8. Dashboard Chart & Historical Data Presentation (`D6`)

- **Exact Daily Metric:** Each bar in `DailyOccupancySnapshot` represents end-of-day `occupied_count` (`0`–`24` active pallets in storage slots `A2`–`E5`) stacked with complementary `free_count = 24 - occupied_count`, explicitly excluding transfer point `A1` (`occupied_count + free_count == 24` enforced by DB `CheckConstraint`).
- **7-Day Sample History vs Live KPIs:** `seed_demo` populates 7 prior completed sample days (`D-7`..`D-1`, `[6, 9, 12, 10, 14, 11, 8]`, `is_sample=True`). `DashboardPage` separates **Live Warehouse State** KPIs (`occupied_count`, `free_count`, `utilization_percentage`, `shuttle`, `active_pallets`, `recent_movements` queried live from DB) from the **Sample 7-Day Historical Occupancy** panel (`Sample History` badge + `history-disclaimer` banner from `history_metadata`).
- **Custom Inline SVG Chart (`OccupancyHistoryChart.tsx`):** Zero external chart-library dependencies; renders responsive SVG (`viewBox="0 0 680 260"`), stacked occupied (red) and free (green) bars, keyboard-focusable bar groups (`tabIndex={0}`, `role="button"`), interactive `aria-live="polite"` readout (`chart-active-day-detail`), and a full accessible tabular breakdown (`7-day sample occupancy breakdown`).

---

## 9. Trade-Offs, Assumptions & Deferred / Out-of-Scope Work

- **No Physical Hardware Simulation or Shuttle Animation:** Shuttle `SH-01` is read-only database telemetry; physical PLC/shuttle motion simulation, animation, and shuttle control/editing are intentionally out of scope.
- **Soft-Deactivation Instead of User Deletion:** `DELETE /api/users/<id>/` sets `is_active=False` and deletes active `AuthToken`s rather than deleting the `User` row, preserving `PalletMovement.actor` (`on_delete=PROTECT`) audit integrity while allowing future reactivation.
- **Polling Instead of WebSockets / Redis:** Sequential `2200ms` HTTP polling satisfies the `<= 5s` cross-session freshness target cleanly without adding Redis, Channels, or worker dynos.
- **Hosted Deployment Stack:** Live frontend on **Vercel Hobby** (`https://warehouse-ui-psi.vercel.app`, `vercel.json` SPA routing), live API on **Railway** (`https://warehouse-api-production-086d2c68.up.railway.app`, Python `3.11`, Target Port `8080`, Serverless / App Sleeping enabled on Railway's card-free 30-day / \$5.00 trial), and persistent **Neon Free Tier PostgreSQL** (`DATABASE_URL` with `sslmode=require` and Django `conn_health_checks=True` to recover cleanly after Neon's 5-minute idle auto-suspend).
