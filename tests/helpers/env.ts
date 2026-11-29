export interface UserCredentials {
  username: string;
  password: string;
}

export interface EvalCredentials {
  admin: UserCredentials;
  auditor: UserCredentials;
  technician: UserCredentials;
}

const REQUIRED_EVAL_VARS = [
  'EVAL_ADMIN_USERNAME',
  'EVAL_ADMIN_PASSWORD',
  'EVAL_AUDITOR_USERNAME',
  'EVAL_AUDITOR_PASSWORD',
  'EVAL_TECHNICIAN_USERNAME',
  'EVAL_TECHNICIAN_PASSWORD',
] as const;

/**
 * Normalize a base URL by trimming whitespace, removing trailing slashes,
 * and stripping a single trailing `/api` segment.
 */
export function normalizeBaseUrl(raw: string): string {
  return raw
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/api$/i, '')
    .replace(/\/+$/, '');
}

/**
 * Resolve the WareFlow API base URL using evaluator precedence:
 * `API_BASE_URL` -> `VITE_API_BASE_URL` -> `REACT_APP_API_BASE_URL` -> `http://127.0.0.1:8000`.
 */
export function getApiBaseUrl(): string {
  const candidate =
    process.env.API_BASE_URL?.trim() ||
    process.env.VITE_API_BASE_URL?.trim() ||
    process.env.REACT_APP_API_BASE_URL?.trim() ||
    'http://127.0.0.1:8000';

  return normalizeBaseUrl(candidate);
}

/**
 * Resolve the WareFlow UI base URL using `UI_BASE_URL` -> `BASE_URL` -> `http://127.0.0.1:5173`.
 */
export function getUiBaseUrl(): string {
  return (
    process.env.UI_BASE_URL?.trim() ||
    process.env.BASE_URL?.trim() ||
    'http://127.0.0.1:5173'
  ).replace(/\/+$/, '');
}

/**
 * Read and validate all six `EVAL_*` environment variables required for E2E tests.
 * Throws a clear error listing any missing or blank variables without fallback passwords.
 */
export function getEvalCredentials(): EvalCredentials {
  const missing: string[] = [];

  for (const varName of REQUIRED_EVAL_VARS) {
    const value = process.env[varName];
    if (typeof value !== 'string' || value.trim().length === 0) {
      missing.push(varName);
    }
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing or blank required evaluation environment variable(s): ${missing.join(', ')}. ` +
        'Set all six EVAL_* variables before running Playwright E2E tests.',
    );
  }

  return {
    admin: {
      username: process.env.EVAL_ADMIN_USERNAME!.trim(),
      password: process.env.EVAL_ADMIN_PASSWORD!,
    },
    auditor: {
      username: process.env.EVAL_AUDITOR_USERNAME!.trim(),
      password: process.env.EVAL_AUDITOR_PASSWORD!,
    },
    technician: {
      username: process.env.EVAL_TECHNICIAN_USERNAME!.trim(),
      password: process.env.EVAL_TECHNICIAN_PASSWORD!,
    },
  };
}
