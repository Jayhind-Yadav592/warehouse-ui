# AI Usage & Verification Disclosure (`AI_USAGE.md`)

This document provides an honest, factual disclosure of how AI tools were used during the design, implementation, testing, and documentation of **WareFlow** (`warehouse-api` and `warehouse-ui`), alongside human review and verified test outputs.

---

## 1. AI Tools & Agents Used

- **Antigravity AI Coding Assistant** operating with specialized **PM/Architect**, **Backend**, **Frontend**, **QA**, and **Documentation** subagents powered by **Gemini** models.
- No other AI tools, external code generators, or synthetic interaction transcripts are claimed.

---

## 2. AI-Assisted Work Across Phases 0–8

| Phase | Scope of AI Assistance |
| :--- | :--- |
| **Phase 0 — Workspace & Repo Setup** | Synthesizing supporting planning documents against the assessment brief, initializing separate `warehouse-api/` and `warehouse-ui/` Git repositories, and authoring `.gitignore` and placeholder `.env.example` templates. |
| **Phases 1–3 — Backend (`warehouse-api`)** | Scaffolding Django `5.1.15` + DRF `3.15.2` project structure (`config`, `accounts`, `warehouse`, `operations`, `dashboard`), database constraints, multi-session Bearer token auth & RBAC permissions, SQLite `WAL`/`IMMEDIATE` concurrency handling, atomic Load/Unload endpoints, `seed_demo` management command, `evaluation.json`, and 65 backend tests (including `GET /` `ApiRootView` and `conn_health_checks=True`). |
| **Phases 4–6 — Frontend (`warehouse-ui`) & Tests** | Building React `18.3.1` + TypeScript `5.9.3` (`^5.6.3`) + Vite `6.4.6` (`^6.0.11`) frontend foundation (`scripts/start.mjs`, `env.ts`/`config.ts`, `ApiClient`, `AuthContext`, `AppShell`, accessible `Modal`), 5×5 `WarehouseMapPage` with `2200ms` visibility-aware polling, `LoadPalletModal` / `UnloadConfirmModal`, `ShuttlePage`, `DashboardPage` + custom SVG `OccupancyHistoryChart`, `UsersPage` CRUD modals, `41` Vitest unit tests, and `15` Playwright Chromium E2E tests (`timeout: 60_000` in `playwright.config.ts`). |
| **Phases 7–8 — Deployment, Fixes & Documentation** | Publishing both GitHub repositories (`main`), deploying `warehouse-api` on **Railway** (Railpack Python `3.11`, Target Port `8080`, Serverless / App Sleeping ON) connected to **Neon Free Tier PostgreSQL** (`DATABASE_URL`), running one-time `seed_demo` for `demo_admin`/`demo_auditor`/`demo_technician`, deploying `warehouse-ui` on **Vercel Hobby** (`https://warehouse-ui-psi.vercel.app`), applying production/test fixes (`.python-version = 3.11`, `GET /` `ApiRootView`, `conn_health_checks=True`, Playwright `timeout: 60_000`), and finalizing [`warehouse-api/README.md`](https://github.com/Jayhind-Yadav592/warehouse-api/blob/main/README.md), [`./README.md`](./README.md), [`./DESIGN.md`](./DESIGN.md), and [`./AI_USAGE.md`](./AI_USAGE.md) against verified outputs. |
| **UI Redesign Pass — Enterprise Visual Upgrade** | Adding public `HomePage` at `/` (`AppRoutes`) with an inline isometric 3D warehouse/shuttle illustration, upgrading `AppShell` to a sticky deep-navy sidebar + sticky white top header, building a split-panel `LoginPage` (white credential panel + royal-blue brand panel) with character-visibility toggle (`aria-controls="login-password"`), adding `FloorSlotMatrixCard` alongside `OccupancyHistoryChart` in a light Bento layout on `DashboardPage`, refining 5×5 rack grid, `ShuttleStatusCard`, and `UsersPage` styling, switching `overflow-x: hidden` to `overflow-x: clip` so sticky scrolling works cleanly, and adding 2 Vitest unit tests (`43` total). |

---

## 3. Human Review, Decisions & Concrete Corrections

All architecture decisions, scope boundaries, deployment transitions, and deliverables were reviewed and gated by the project owner:

- **Primary Source of Truth Enforcement:** During planning review, the project owner enforced that the original IIT Bombay assessment brief (**"Full-stack take-home: Warehouse Management System"**) takes strict precedence over any supporting planning document if a conflict arises.
- **Brief File Audit:** At Phase 0 planning, a workspace `Design_Round.md` copy was absent; when `Design_Round.md` was later supplied in the parent workspace (`WareFlow/Design_Round.md`), all implementation and documentation were audited requirement-by-requirement directly against it.
- **Card-Free Hosting Stack & Production Fixes (Phase 8):** Evaluated card-free hosting options and deployed live on **Railway (card-free 30-day / \$5.00 trial, Serverless App Sleeping enabled)**, **Neon Free Tier PostgreSQL (`DATABASE_URL`)**, and **Vercel Hobby** (`vercel.json` SPA rewrites). Concrete issues caught and fixed through live logs and testing:
  1. Changed `warehouse-api/.python-version` from `3.11.2` to `3.11` so Railway Railpack/`mise` resolves a precompiled `3.11.18` binary cleanly, and aligned Railway Public Networking Target Port to `8080` matching `$PORT`.
  2. Added unauthenticated `GET /` (`ApiRootView`) in `warehouse-api/config/views.py` and `config/urls.py` so visiting the Railway API root returns `200` JSON metadata instead of Django's default `404`.
  3. Enabled `conn_health_checks=True` in `dj_database_url.parse(...)` (`config/settings.py`) after catching a `503` stale-connection error following Neon's 5-minute idle compute suspend.
  4. Raised Playwright per-test timeout from `30_000` to `60_000` in `playwright.config.ts` after `tests/users.spec.ts:29` timed out once at `32.87s` running 12 sequential Django PBKDF2-SHA256 password hashes under local load.
- **Phase-Gated Independent QA & Security Hygiene:** Required independent QA checks before advancing phases, invalidated an exposed older Neon string via password reset, kept all secrets/passwords strictly out of Git/documentation (`.env.example` placeholders and non-secret `evaluation.json`), and kept `warehouse-api` and `warehouse-ui` in separate repositories.

---

## 4. Verification Actually Executed

### Local Backend (`warehouse-api`)

- `python manage.py check` — passed (`0` issues).
- `python manage.py makemigrations --check --dry-run` — passed (`No changes detected`).
- `pip check` — passed (`No broken requirements found` during Phase 7 freeze).
- Fresh nested `SQLITE_PATH` migration (`python manage.py migrate --noinput`) and idempotency verification across three consecutive `python manage.py seed_demo` runs (Run 1 / Run 2 / Run 3), confirming demo account updates without duplicating users or wiping live/unloaded stock, token revocation on password rotation, and `evaluation.json` compliance.
- `python manage.py test -v 2` — **`65/65` tests passed** (`0` failures, `0` skipped) across `accounts`, `warehouse`, `operations`, and `dashboard`, including unauthenticated `GET /` root status, `CONN_HEALTH_CHECKS` assertion, `seed_demo` / `evaluation.json` checks, and 3 multi-threaded `TransactionTestCase` SQLite concurrency tests.

### Local Frontend & E2E (`warehouse-ui`)

- `npm ci` — clean install against `package-lock.json` (`Phase 6/7`).
- `npm run typecheck` (`tsc --noEmit && tsc -p tsconfig.e2e.json --noEmit`) and `npx tsc -p tsconfig.node.json --noEmit` — passed (`exit 0`).
- `npm run build` — production Vite build to `dist/` passed (`exit 0`).
- `npm run test:unit` (`vitest run`) — **`9` test files, `43/43` unit/component tests passed**.
- `npm start` environment precedence verification (`HOST`, `PORT`, `API_BASE_URL` -> `VITE_API_BASE_URL` -> `REACT_APP_API_BASE_URL`).
- Missing `EVAL_*` negative check on Playwright helpers — failed loudly (`exit 1`) as intended.
- **Playwright Chromium E2E (`npm test` -> `playwright test`, `workers: 1`, `chromium` only, `webServer` omitted, `PLAYWRIGHT_JSON_OUTPUT_FILE` enabled):**
  - Earlier in Phase 6/7, two consecutive independent runs passed **`15/15`** under `timeout: 30_000`; during post-doc verification on commit `0b4c9c7`, an initial run scored `14 passed / 1 timedOut` (`users.spec.ts:29` at `32.87s`).
  - After updating `timeout: 60_000` in `playwright.config.ts`, `npm test` executed cleanly in `1.7m` and passed **`15/15` tests (`0` failed, `0` skipped, `0` flaky)** across `auth.spec.ts` (3), `warehouse.spec.ts` (4), `rbac-and-reporting.spec.ts` (4), `users.spec.ts` (2), and `responsive.spec.ts` (2), producing a **`23,594`-byte** full JSON report.

### Live Hosted Verification (`2026-11-30`)

- **Vercel UI (`https://warehouse-ui-psi.vercel.app/` & `/login`):** Verified `HTTP 200` and confirmed the live compiled bundle (`/assets/index-6jPt-Jcf.js`) points to `https://warehouse-api-production-086d2c68.up.railway.app`.
- **Railway API + Neon DB (`https://warehouse-api-production-086d2c68.up.railway.app/` & `/api/health/`):** Verified `HTTP 200` (`{"service":"WareFlow API","status":"ok","health":"/api/health/"}` and `{"status":"ok","database":"connected"}`) and verified CORS preflight (`OPTIONS /api/auth/login/` -> `Access-Control-Allow-Origin: https://warehouse-ui-psi.vercel.app`).
- **Live Demo Roles & RBAC (API):** Verified `POST /api/auth/login/`, `/api/auth/me/`, `/api/locations/` (`25` cells, `4/24` occupied), `/api/shuttle/` (`SH-01`), `/api/dashboard/summary/` (`200` Admin/Auditor, `403` Technician), `/api/users/` (`200` Admin, `403` Auditor/Technician), and `/api/auth/logout/` across `demo_admin`, `demo_auditor`, and `demo_technician`.
- **Live Browser Walkthrough (`https://warehouse-ui-psi.vercel.app`):** Verified interactive login/logout, 5×5 map, Shuttle, Dashboard 7-day chart/KPIs, Users table, RBAC `Access Denied` guards, and `375×812` mobile responsiveness across all 3 demo roles with zero CORS/console errors prior to the final documentation/`conn_health_checks`/`timeout` commits.

---

## 5. Libraries & Pre-Existing Ecosystem Attribution

WareFlow builds on standard open-source frameworks and tooling (exact resolved lockfile / `requirements.txt` versions):

- **Backend:** `Django` (`5.1.15`), `Django REST Framework` (`3.15.2`), `django-cors-headers` (`4.9.0`), `dj-database-url` (`2.3.0`), `psycopg[binary]` (`3.3.9`), `gunicorn` (`23.0.0`), `whitenoise` (`6.12.0`).
- **Frontend:** `React` (`18.3.1`), `React DOM` (`18.3.1`), `React Router` (`6.30.6`, `^6.28.0` in `package.json`), `TypeScript` (`5.9.3`, `^5.6.3` in `package.json`), `Vite` (`6.4.6`, `^6.0.11` in `package.json`), `@vitejs/plugin-react` (`4.7.0`, `^4.3.4` in `package.json`), `Lucide React` (`0.468.0`).
- **Testing:** `Vitest` (`2.1.9`, `^2.1.8` in `package.json`), `@testing-library/react` (`16.3.3`), `@testing-library/jest-dom` (`6.9.1`), `@testing-library/user-event` (`14.6.13`), `jsdom` (`25.0.1`), and `@playwright/test` (`1.65.1`) with Chromium.

---

## 6. Honest Remaining Uncertainty & Operational Limitations

- **Railway Card-Free Trial Limits (`30 days or $5.00`):** The hosted backend on Railway runs on a card-free trial started `2026-11-29` (`30 days or $5.00 left` observed in the Railway dashboard) with Serverless App Sleeping enabled (`$0` while asleep). While 30 calendar days covers past 14 days after `2026-12-01`, Railway stops running deployments if `$5.00` usage credit runs out early (e.g., if foreground tabs continuously run `2.2s` polling without tab-hiding), requiring a manual switch to Railway's `$1/mo` Free plan (`0.5 GB` RAM / `1 vCPU`) rather than purchasing a paid upgrade. Exact remaining `$` usage credit was not separately inspected in Railway Billing.
- **Verification Scope After Final Commits:** The final hosted HTTP `200`, CORS, live JS bundle URL check, and 3-role API/RBAC checks ran after the latest code pushes; a second full interactive browser click-through, live Neon Load/Unload mutations (intentionally skipped to keep the seeded stock state clean), and a timed combined 10-minute Railway sleep + 5-minute Neon auto-suspend wake cycle were not executed after those final commits.
- **UI Redesign & Release Synchronization:** Following the UI redesign pass, `warehouse-ui` source code and documentation (`README.md`, `DESIGN.md`, `AI_USAGE.md`) were synchronized with the released visual layout and verified post-edit local test outputs (`43/43` Vitest unit tests, `15/15` Playwright Chromium E2E tests).
