# WareFlow UI (`warehouse-ui`)

Frontend web console for the **WareFlow** 5×5 Automated Warehouse Management System (WMS), built with **React `18.3.1`**, **TypeScript `5.9.3`** (`^5.6.3` in `package.json`), and **Vite `6.4.6`** (`^6.0.11` in `package.json`).

### Documentation & Companion Repository Links

- **Frontend Repository:** `https://github.com/Jayhind-Yadav592/warehouse-ui`
- **Backend API Repository:** [`https://github.com/Jayhind-Yadav592/warehouse-api`](https://github.com/Jayhind-Yadav592/warehouse-api) (setup guide: [`warehouse-api/README.md`](https://github.com/Jayhind-Yadav592/warehouse-api/blob/main/README.md))
- **Design & Architecture:** [`./DESIGN.md`](./DESIGN.md)
- **AI Usage & Verification Log:** [`./AI_USAGE.md`](./AI_USAGE.md)
- **Hosted HTTPS URLs:** **Frontend UI (Vercel):** https://warehouse-ui-psi.vercel.app | **Backend API (Railway):** https://warehouse-api-production-086d2c68.up.railway.app

---

## 1. Prerequisites & Local Setup

- **Node.js & npm:** Node.js `v24.x` / npm `11.x` (verified locally on **Node.js `v24.12.0`** and **npm `11.6.2`**).
- **Backend API:** Ensure `warehouse-api` has been migrated (`python manage.py migrate --noinput`), seeded (`python manage.py seed_demo`), and started locally (`python manage.py runserver 127.0.0.1:8000 --noreload`). See [`warehouse-api/README.md`](https://github.com/Jayhind-Yadav592/warehouse-api/blob/main/README.md).

### Install & Run Locally

```bash
cd warehouse-ui
npm install
npm start
```

> Use `npm ci` for reproducible clean installs from `package-lock.json`.

`npm start` executes `node scripts/start.mjs`, which spawns Vite (`--host`, `--port`, `--strictPort`) using `HOST` and `PORT` from the environment.

---

## 2. Configuration & Environment Variables

[`warehouse-ui/.env.example`](./.env.example) contains **placeholder values only** (zero real secrets or hosted passwords; `.env` and `.env.*` are gitignored while keeping `!.env.example`).

| Variable | Default | Purpose & Resolution Rules |
| :--- | :--- | :--- |
| `HOST` | `127.0.0.1` | Dev server bind host honored by `scripts/start.mjs`. Falls back to hostname of `UI_BASE_URL` / `BASE_URL`, then `127.0.0.1`. |
| `PORT` | `5173` | Dev server port honored by `scripts/start.mjs` (`--strictPort`). Falls back to port of `UI_BASE_URL` / `BASE_URL`, then `5173`. |
| `API_BASE_URL` | `http://127.0.0.1:8000` (on localhost) | Primary backend API base URL. |
| `VITE_API_BASE_URL` | — | Secondary backend API base URL. |
| `REACT_APP_API_BASE_URL` | — | Tertiary backend API base URL (supported for evaluator compatibility). |
| `UI_BASE_URL` | `http://127.0.0.1:5173` | Used both to extract optional Vite `base` pathname / React Router `basename` (defaults to `/`) and as Playwright `baseURL`. |
| `BASE_URL` | `http://127.0.0.1:5173` | Fallback for `UI_BASE_URL`. |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | `test-results/results.json` | Destination file for Playwright's full JSON test report. |
| `EVAL_ADMIN_USERNAME`, `EVAL_ADMIN_PASSWORD` | Required for `npm test` | Admin test credentials read by Playwright (`tests/helpers/env.ts`). |
| `EVAL_AUDITOR_USERNAME`, `EVAL_AUDITOR_PASSWORD` | Required for `npm test` | Auditor test credentials read by Playwright. |
| `EVAL_TECHNICIAN_USERNAME`, `EVAL_TECHNICIAN_PASSWORD` | Required for `npm test` | Technician test credentials read by Playwright. |

### API Base URL Precedence & Normalization

`vite.config.ts` and `src/api/env.ts` resolve the backend API URL in strict priority order:

1. `API_BASE_URL`
2. `VITE_API_BASE_URL`
3. `REACT_APP_API_BASE_URL`

Shell `process.env` values **always override** `.env` file values. `normalizeApiBaseUrl` automatically trims whitespace, strips trailing `/`, and strips a single trailing `/api` segment so endpoint requests never generate `//api/...` or `/api/api/...`. When no API URL env var is provided on `localhost`, `127.0.0.1`, or `[::1]`, `src/api/config.ts` defaults to `http://127.0.0.1:8000`.

---

## 3. Authentication, Roles & Demo Usernames

- **Multi-Session Bearer Token:** On sign-in (`POST /api/auth/login/`), the frontend stores the Bearer token in `localStorage` under `wareflow_auth_token` and attaches `Authorization: Bearer <token>` on API calls (`src/api/client.ts`). A `storage` event listener synchronizes sign-out/token updates across browser tabs.
- **Roles:**
  - **Admin (`ADMIN`):** Full access — 5×5 Warehouse Map, Load/Unload operations, Shuttle status, Auditor Dashboard, and User Administration (`/users`).
  - **Auditor (`AUDITOR`):** Read-only access — 5×5 Warehouse Map, Pallet details & movement history, Shuttle status, and Auditor Dashboard (`/dashboard`). Cannot load/unload stock or manage users.
  - **Technician (`TECHNICIAN`):** Operations access — 5×5 Warehouse Map, Load/Unload operations, Pallet details, and Shuttle status (`/shuttle`). Cannot access Auditor Dashboard or User Administration.
- **Demo Usernames:**
  - `demo_admin` (`Admin`)
  - `demo_auditor` (`Auditor`)
  - `demo_technician` (`Technician`)
  - **Security Notice:** Hosted demo passwords are **never** committed to source control or documentation. For hosted evaluation, credentials are provided separately in the submission form; for local evaluation, passwords come from your `EVAL_*` environment variables passed to `seed_demo` and Playwright.

---

## 4. TypeScript, Build, Unit Tests & Playwright E2E

### Type-Checking & Production Build

```bash
npm run typecheck                  # tsc --noEmit && tsc -p tsconfig.e2e.json --noEmit
npx tsc -p tsconfig.node.json --noEmit
npm run build                      # Builds production static bundle into dist/
```

### Unit Tests (Vitest)

```bash
npm run test:unit
```

- **Observed Result:** **`9` test files, `43/43` tests passed** (`client`, `config`, `loginPage`, `modal`, `routesAndRoles`, `warehouseMapPage`, `shuttlePage`, `dashboardPage`, `usersPage`, including public `/` `HomePage` unauthenticated check and `/login` password visibility toggle).

### End-to-End Tests (Playwright Chromium)

1. Install Playwright Chromium browser (one-time per environment):
   ```bash
   npx playwright install chromium
   ```
2. Ensure `warehouse-api` (migrated + seeded with the same six `EVAL_*` credentials) and `warehouse-ui` (`npm start`) are running externally.
   - **Important:** [`playwright.config.ts`](./playwright.config.ts) intentionally **omits `webServer`** so Playwright never spawns a competing dev server during automated evaluation.
3. Run the noninteractive Chromium suite (`npm test` -> `playwright test`):

**Linux / macOS (bash):**

```bash
UI_BASE_URL="http://127.0.0.1:5173" \
API_BASE_URL="http://127.0.0.1:8000" \
PLAYWRIGHT_JSON_OUTPUT_FILE="test-results/results.json" \
EVAL_ADMIN_USERNAME="demo_admin" \
EVAL_ADMIN_PASSWORD="replace-with-local-admin-password" \
EVAL_AUDITOR_USERNAME="demo_auditor" \
EVAL_AUDITOR_PASSWORD="replace-with-local-auditor-password" \
EVAL_TECHNICIAN_USERNAME="demo_technician" \
EVAL_TECHNICIAN_PASSWORD="replace-with-local-technician-password" \
npm test
```

**Windows (PowerShell):**

```powershell
$env:UI_BASE_URL = "http://127.0.0.1:5173"
$env:API_BASE_URL = "http://127.0.0.1:8000"
$env:PLAYWRIGHT_JSON_OUTPUT_FILE = "test-results/results.json"
$env:EVAL_ADMIN_USERNAME = "demo_admin"
$env:EVAL_ADMIN_PASSWORD = "replace-with-local-admin-password"
$env:EVAL_AUDITOR_USERNAME = "demo_auditor"
$env:EVAL_AUDITOR_PASSWORD = "replace-with-local-auditor-password"
$env:EVAL_TECHNICIAN_USERNAME = "demo_technician"
$env:EVAL_TECHNICIAN_PASSWORD = "replace-with-local-technician-password"

npm test
```

- **Strict Credential Requirement:** `tests/helpers/env.ts` fails loudly if any of the six `EVAL_*` variables is missing or blank (no hardcoded fallback passwords).
- **JSON Reporting:** Configured with `[['list'], ['json', { outputFile }]]` where `outputFile` reads `PLAYWRIGHT_JSON_OUTPUT_FILE` (defaulting to `test-results/results.json`, creating parent directories automatically).
- **Observed Result:** **`15/15` Chromium tests passed** across 5 spec files (`auth.spec.ts`, `warehouse.spec.ts`, `rbac-and-reporting.spec.ts`, `users.spec.ts`, `responsive.spec.ts`) with **`0` failed, `0` skipped, `0` flaky** (`1.7m`, producing a `23,594`-byte JSON report) on `timeout: 60_000` (`workers: 1`, `fullyParallel: false`). *(Note: `playwright.config.ts` was raised from `30_000` to `60_000` after `users.spec.ts:29` timed out once at `32.87s` executing 12 sequential Django PBKDF2-SHA256 hashes; two earlier runs in Phases 6–7 also passed `15/15` under `30_000`. Corresponding backend API suite passes `65/65` tests in `warehouse-api`.)*

---

## 5. Known Limitations & Hosting Notes

- **Hosting Architecture:** Frontend on **Vercel (Hobby free tier)** (`https://warehouse-ui-psi.vercel.app`, `vercel.json` SPA rewrite configured), API on **Railway** (`https://warehouse-api-production-086d2c68.up.railway.app`, Serverless App Sleeping enabled), and persistent database on **Neon Free Tier PostgreSQL** (`DATABASE_URL` + `conn_health_checks=True`).
- **Railway Card-Free Trial Limits (`30 days or $5.00`):** The Railway backend runs without any payment card or paid upgrade on a 30-day / \$5.00 trial started `2026-11-29`. While 30 calendar days covers beyond the 14-day post-deadline window (~`2026-12-29`), Railway stops running deployments if **either** 30 days elapse **or** the \$5.00 usage credit runs out early (requiring a manual switch to Railway's \$1/month Free plan capped at `0.5 GB` RAM / `1 vCPU` rather than purchasing an upgrade).
- **Cold-Start Latency:** When Railway Serverless sleeps after idle inactivity or Neon Free Tier compute auto-suspends (5 min idle), `LoginPage` and `ProtectedRoute` automatically display a non-blocking wake-up banner if authentication or session hydration takes longer than `3000ms`.
- **Neon Free Tier Compute Budget:** Neon Free Tier auto-suspends compute after 5 minutes of inactivity (~sub-second to ~2s wake latency) and provides 100 CU-hours/month. To conserve compute quota and Railway active credits, the Warehouse Map pauses `2200ms` polling (`visibilitychange`) when the browser tab is hidden, unmounted, or signed out.
- **Vercel Free Tier Limits:** Vercel Hobby free tier is for personal/non-commercial projects (100 GB/month bandwidth) and supports automatic HTTPS and SPA deep-link routing via `vercel.json`.
- **Post-Deadline Availability:** Hosted services are configured on card-free tiers to support the 14-day post-submission evaluation window subject to Railway's 30-day / \$5.00 trial limits noted above.
