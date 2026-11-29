export interface EnvRecord {
  [key: string]: string | undefined;
}

/**
 * Normalize an API base URL by trimming whitespace, removing trailing slashes,
 * and stripping a single trailing `/api` segment (case-insensitive) so appending
 * `/api/...` paths never produces `//api/...` or `/api/api/...`.
 */
export function normalizeApiBaseUrl(raw?: string): string {
  if (typeof raw !== 'string') {
    return '';
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return '';
  }
  const withoutTrailingSlashes = trimmed.replace(/\/+$/, '');
  if (!withoutTrailingSlashes) {
    return '';
  }
  const withoutSingleApiSuffix = withoutTrailingSlashes.replace(/\/api$/i, '');
  return withoutSingleApiSuffix.replace(/\/+$/, '');
}

/**
 * Resolve API base URL using strict precedence:
 * `API_BASE_URL` -> `VITE_API_BASE_URL` -> `REACT_APP_API_BASE_URL`,
 * where shell `processEnv` entries always override `.env` `fileEnv` entries.
 */
export function resolveEnvApiBaseUrl(
  processEnv: EnvRecord,
  fileEnv: EnvRecord = {},
): string {
  const candidates = [
    processEnv.API_BASE_URL,
    processEnv.VITE_API_BASE_URL,
    processEnv.REACT_APP_API_BASE_URL,
    fileEnv.API_BASE_URL,
    fileEnv.VITE_API_BASE_URL,
    fileEnv.REACT_APP_API_BASE_URL,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return normalizeApiBaseUrl(candidate);
    }
  }
  return '';
}

/**
 * Safely parse optional `UI_BASE_URL` / `BASE_URL` into a normalized Vite base path
 * with leading and trailing slashes (defaulting to `'/'`).
 */
export function resolveBasePath(
  processEnv: EnvRecord,
  fileEnv: EnvRecord = {},
): string {
  const candidates = [
    processEnv.UI_BASE_URL,
    processEnv.BASE_URL,
    fileEnv.UI_BASE_URL,
    fileEnv.BASE_URL,
  ];
  for (const candidate of candidates) {
    if (typeof candidate !== 'string' || !candidate.trim()) {
      continue;
    }
    const raw = candidate.trim();
    try {
      const parsed = raw.startsWith('/')
        ? new URL(raw, 'http://localhost')
        : new URL(raw);
      let pathname = parsed.pathname || '/';
      if (!pathname.startsWith('/')) {
        pathname = `/${pathname}`;
      }
      if (!pathname.endsWith('/')) {
        pathname = `${pathname}/`;
      }
      return pathname;
    } catch {
      return '/';
    }
  }
  return '/';
}
