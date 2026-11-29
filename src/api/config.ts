import { normalizeApiBaseUrl } from './env';

export { normalizeApiBaseUrl, resolveBasePath, resolveEnvApiBaseUrl } from './env';

const DEFAULT_LOCAL_API_BASE_URL = 'http://127.0.0.1:8000';
let warnedMissingApiBase = false;

export interface ResolveApiBaseOptions {
  injectedBaseUrl?: string;
  viteApiBaseUrl?: string;
  reactAppApiBaseUrl?: string;
  hostname?: string;
}

/**
 * Resolve the normalized backend API base URL in priority order:
 * 1. Build/dev injected `__WAREFLOW_API_BASE_URL__`
 * 2. `import.meta.env.VITE_API_BASE_URL`
 * 3. `import.meta.env.REACT_APP_API_BASE_URL`
 * 4. `http://127.0.0.1:8000` when served on `localhost` / `127.0.0.1`
 * 5. `''` with a single console warning if unset in non-local builds.
 */
export function resolveApiBaseUrl(options?: ResolveApiBaseOptions): string {
  const injected =
    options?.injectedBaseUrl !== undefined
      ? options.injectedBaseUrl
      : typeof __WAREFLOW_API_BASE_URL__ !== 'undefined'
        ? __WAREFLOW_API_BASE_URL__
        : undefined;

  const viteApiBase =
    options?.viteApiBaseUrl !== undefined
      ? options.viteApiBaseUrl
      : import.meta.env?.VITE_API_BASE_URL;

  const reactAppApiBase =
    options?.reactAppApiBaseUrl !== undefined
      ? options.reactAppApiBaseUrl
      : import.meta.env?.REACT_APP_API_BASE_URL;

  for (const candidate of [injected, viteApiBase, reactAppApiBase]) {
    const normalized = normalizeApiBaseUrl(candidate);
    if (normalized) {
      return normalized;
    }
  }

  const hostname =
    options?.hostname ??
    (typeof window !== 'undefined' ? window.location.hostname : '');

  if (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]'
  ) {
    return DEFAULT_LOCAL_API_BASE_URL;
  }

  if (!warnedMissingApiBase && typeof console !== 'undefined') {
    warnedMissingApiBase = true;
    console.warn(
      '[WareFlow] No API base URL configured (API_BASE_URL / VITE_API_BASE_URL / REACT_APP_API_BASE_URL). Falling back to relative /api requests.',
    );
  }
  return '';
}

/**
 * Join a resolved API base URL with an `/api/...` path cleanly without duplicate slashes.
 */
export function buildApiUrl(path: string, baseUrl = resolveApiBaseUrl()): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (!baseUrl) {
    return normalizedPath;
  }
  const cleanBase = normalizeApiBaseUrl(baseUrl);
  return cleanBase ? `${cleanBase}${normalizedPath}` : normalizedPath;
}

/**
 * Resolve React Router basename from build-time `__WAREFLOW_BASE_PATH__`.
 */
export function resolveRouterBasename(): string | undefined {
  const basePath =
    typeof __WAREFLOW_BASE_PATH__ !== 'undefined' ? __WAREFLOW_BASE_PATH__ : '/';
  if (!basePath || basePath === '/') {
    return undefined;
  }
  return basePath.replace(/\/+$/, '') || undefined;
}
