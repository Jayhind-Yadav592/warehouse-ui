# AI Usage & Verification Disclosure (`AI_USAGE.md`)

This document provides an honest, factual disclosure of how AI tools were used during the design, implementation, testing, and documentation of **WareFlow** (`warehouse-api` and `warehouse-ui`), alongside human review and verified test outputs.

---

## 1. AI Tools & Agents Used

- **Antigravity AI Coding Assistant** operating with specialized **PM/Architect**, **Backend**, **Frontend**, **QA**, and **Documentation** subagents powered by **Gemini** models.
- No other AI tools, external code generators, or synthetic interaction transcripts are claimed.

---

## 2. AI-Assisted Work Across Phases 0–7

| Phase | Scope of AI Assistance |
| :--- | :--- |
| **Phase 0 — Workspace & Repo Setup** | Synthesizing supporting planning documents against the assessment brief, initializing separate `warehouse-api/` and `warehouse-ui/` Git repositories, and authoring `.gitignore` and placeholder `.env.example` templates. |
| **Phases 1–3 — Backend (`warehouse-api`)** | Scaffolding Django `5.1.15` + DRF `3.15.2` project structure (`config`, `accounts`, `warehouse`, `operations`, `dashboard`), database constraints, multi-session Bearer token auth & RBAC permissions, SQLite `WAL`/`IMMEDIATE` concurrency handling, atomic Load/Unload endpoints, `seed_demo` management command, `evaluation.json`, and 64 backend tests. |
| **Phases 4–6 — Frontend (`warehouse-ui`) & Tests** | Building React `18.3` + TypeScript `5.6` + Vite `6.0` frontend foundation (`scripts/start.mjs`, `env.ts`/`config.ts`, `ApiClient`, `AuthContext`, `AppShell`, accessible `Modal`), 5×5 `WarehouseMapPage` with `2200ms` visibility-aware polling, `LoadPalletModal` / `UnloadConfirmModal`, `ShuttlePage`, `DashboardPage` + custom SVG `OccupancyHistoryChart`, `UsersPage` CRUD modals, 41 Vitest unit tests, and 15 Playwright Chromium E2E tests. |
| **Phase 7 — Final Documentation** | Authoring and fact-checking [`warehouse-api/README.md`](https://github.com/Jayhind-Yadav592/warehouse-api/blob/main/README.md), [`./README.md`](./README.md), [`./DESIGN.md`](./DESIGN.md), and this [`./AI_USAGE.md`](./AI_USAGE.md) directly against source code and verified phase logs. |

---

## 3. Human Review, Decisions & Concrete Corrections

All architecture decisions, scope boundaries, and phase deliverables were reviewed and gated by the project owner:

- **Primary Source of Truth Enforcement:** During planning review, the project owner enforced that the original IIT Bombay assessment brief (**"Full-stack take-home: Warehouse Management System"**) takes strict precedence over any supporting planning document if a conflict arises.
- **Removal of Non-Existent Document Dependency:** At Phase 0 planning, verified directly in the workspace that a referenced `Design_Round.md` file did not exist in `WareFlow/` or its parent directory, removed that filename dependency from `Memory.md`, and verified all requirements directly against the original IIT Bombay assessment brief.
- **Explicit Approval of Decisions `D1`–`D8` & Free-Tier Verification:** Reviewed and approved architectural decisions `D1`–`D8`, including verifying free-tier service limits and terms for Render Free Web Services, Neon Free Tier PostgreSQL, and Vercel Hobby (no credit card required, HTTPS, persistent PostgreSQL storage, and 14+ day post-deadline availability).
- **Phase-Gated Independent QA & Security Hygiene:** Required independent QA agent sign-offs before advancing phases, strictly enforced zero committed secrets/passwords (placeholder `.env.example` files and non-secret `evaluation.json`), and maintained strict separation of `warehouse-api` and `warehouse-ui` repositories.

---

## 4. Verification Actually Executed

All checks below were executed against the implemented codebase prior to Phase 8 deployment (recorded in `Memory.md`):

### Backend (`warehouse-api`)

- `python manage.py check` — passed (`0` issues).
- `python manage.py makemigrations --check --dry-run` — passed (`No changes detected`).
- `pip check` — passed (`No broken requirements found`).
- Fresh nested `SQLITE_PATH` migration (`python manage.py migrate --noinput`) and idempotency verification across three consecutive `python manage.py seed_demo` runs (Run 1 / Run 2 / Run 3), confirming demo account updates without duplicating users or wiping live/unloaded stock, token revocation on password rotation, and `evaluation.json` compliance.
- `python manage.py test -v 2` — **`64/64` tests passed** (`0` failures, `0` skipped) across `accounts`, `warehouse`, `operations`, and `dashboard`, including 3 multi-threaded `TransactionTestCase` SQLite concurrency tests.
- Live `python manage.py runserver 127.0.0.1:<port> --noreload` HTTP verification of `GET /api/health/` (`200`) and role-scoped API behavior across Admin, Auditor, and Technician accounts.

### Frontend (`warehouse-ui`)

- `npm ci` — clean install against `package-lock.json`.
- `npm run typecheck` (`tsc --noEmit && tsc -p tsconfig.e2e.json --noEmit`) and `npx tsc -p tsconfig.node.json --noEmit` — passed (`exit 0`).
- `npm run build` — production Vite build to `dist/` passed (`exit 0`).
- `npm run test:unit` (`vitest run`) — **`9` test files, `41/41` unit/component tests passed**.
- `npm start` environment precedence verification (`HOST`, `PORT`, `API_BASE_URL` -> `VITE_API_BASE_URL` -> `REACT_APP_API_BASE_URL`).
- Missing `EVAL_*` negative check on Playwright helpers — failed loudly (`exit 1`) as intended.
- **Playwright Chromium E2E (`npm test` -> `playwright test`):** Two consecutive independent runs against live `runserver --noreload` (`SQLITE_PATH`) and `npm start`, with `PLAYWRIGHT_JSON_OUTPUT_FILE` set to a nested path, `workers: 1`, `chromium` only, and `webServer` omitted:
  - **`15/15` tests passed (`0` failed, `0` skipped, `0` flaky)** across `auth.spec.ts` (3), `warehouse.spec.ts` (4), `rbac-and-reporting.spec.ts` (4), `users.spec.ts` (2), and `responsive.spec.ts` (2), producing valid full JSON reports (`23,560` and `23,565` bytes).

---

## 5. Libraries & Pre-Existing Ecosystem Attribution

WareFlow builds on standard open-source frameworks and tooling:

- **Backend:** `Django` (`5.1.15`), `Django REST Framework` (`3.15.2`), `django-cors-headers` (`4.9.0`), `dj-database-url` (`2.3.0`), `psycopg[binary]` (`3.3.9`), `gunicorn` (`23.0.0`), `whitenoise` (`6.12.0`).
- **Frontend:** `React` (`18.3.1`), `React DOM` (`18.3.1`), `React Router` (`6.30.6`), `TypeScript` (`5.9.3`), `Vite` (`6.4.6`), `@vitejs/plugin-react` (`4.7.0`), `Lucide React` (`0.468.0`).
- **Testing:** `Vitest` (`2.1.9`), `@testing-library/react` (`16.3.3`), `@testing-library/jest-dom` (`6.9.1`), `@testing-library/user-event` (`14.6.13`), `jsdom` (`25.0.1`), and `@playwright/test` (`1.65.1`) with Chromium.

---

## 6. Honest Remaining Uncertainty & Pending Work

- **Phase 8 Deployment Pending:** The application has been verified locally against SQLite (`SQLITE_PATH`), Vite dev/preview/build, Vitest, and Chromium Playwright, **not yet** against live deployed production hosts.
- **Pending Phase 8 Tasks:**
  1. Push both public GitHub repositories (`warehouse-api` and `warehouse-ui`) and record final 40-character commit SHAs.
  2. Provision Render Free Web Service, Neon Free Tier PostgreSQL (`DATABASE_URL`), and Vercel Hobby (`warehouse-ui`) static frontend hosting.
  3. Verify live PostgreSQL migrations, `seed_demo` against Neon, cross-origin HTTPS CORS, and cold-start behavior end-to-end.
  4. Update hosted HTTPS URLs in `README.md` if needed, verify final commits, and record the final 40-character commit SHAs and disposable hosted demo passwords in the submission form.
