import { buildApiUrl, resolveApiBaseUrl } from './config';
import type {
  ApiErrorPayload,
  AuthUser,
  CreateUserPayload,
  DashboardSummaryResponse,
  DeactivateUserResponse,
  HealthResponse,
  LoadOperationPayload,
  LocationsResponse,
  LoginRequest,
  LoginResponse,
  LogoutResponse,
  MovementListResponse,
  OperationResponse,
  PalletDetail,
  PalletListResponse,
  PalletStatus,
  ShuttleStatus,
  UnloadOperationPayload,
  UpdateUserPayload,
  UserRecord,
} from '../types/api';

export type TokenProvider = () => string | null;

export interface UnauthorizedContext {
  path: string;
  detail: string;
  status: number;
}

export type UnauthorizedHandler = (context: UnauthorizedContext) => void;

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  skipAuth?: boolean;
  skipUnauthorizedHandler?: boolean;
}

export interface ApiClientConfig {
  baseUrl?: string;
  getToken?: TokenProvider;
  onUnauthorized?: UnauthorizedHandler | null;
  fetchImpl?: typeof fetch;
}

const LOGIN_PATH_REGEX = /^\/api\/auth\/login\/?$/i;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function flattenErrorStrings(value: unknown): string[] {
  if (typeof value === 'string') {
    return value.trim() ? [value] : [];
  }
  if (Array.isArray(value)) {
    return value.flatMap((entry) => flattenErrorStrings(entry));
  }
  if (isPlainObject(value)) {
    return Object.values(value).flatMap((entry) => flattenErrorStrings(entry));
  }
  if (value === null || value === undefined) {
    return [];
  }
  return [String(value)];
}

function extractFieldErrors(errors: Record<string, unknown>): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const [field, rawValue] of Object.entries(errors)) {
    const messages = flattenErrorStrings(rawValue);
    if (messages.length > 0) {
      result[field] = messages;
    }
  }
  return result;
}

function defaultDetailForStatus(status: number): string {
  switch (status) {
    case 400:
      return 'The submitted request contains invalid values.';
    case 401:
      return 'Authentication is required or your session has expired.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested resource was not found.';
    case 409:
      return 'The operation conflicts with the current warehouse state.';
    case 503:
      return 'The warehouse service is currently starting up or unavailable.';
    default:
      return status >= 500
        ? 'An unexpected server error occurred. Please try again.'
        : 'Request failed.';
  }
}

function buildHumanMessage(
  detail: string,
  fieldErrors: Record<string, string[]>,
): string {
  if (detail && detail !== 'Validation failed.') {
    return detail;
  }
  const nonField = fieldErrors.non_field_errors;
  if (nonField && nonField.length > 0) {
    return nonField[0];
  }
  const firstEntry = Object.entries(fieldErrors)[0];
  if (firstEntry) {
    const [, messages] = firstEntry;
    if (messages.length > 0) {
      return messages[0];
    }
  }
  return detail || 'Validation failed.';
}

/**
 * Structured HTTP/API error matching backend `{detail, code, errors}` responses.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly detail: string;
  readonly errors: Record<string, unknown>;
  readonly fieldErrors: Record<string, string[]>;

  constructor(params: {
    status: number;
    code: string;
    detail: string;
    errors?: Record<string, unknown>;
    message?: string;
  }) {
    const errors = params.errors ?? {};
    const fieldErrors = extractFieldErrors(errors);
    const humanMessage =
      params.message ?? buildHumanMessage(params.detail, fieldErrors);
    super(humanMessage);
    this.name = 'ApiError';
    this.status = params.status;
    this.code = params.code;
    this.detail = params.detail;
    this.errors = errors;
    this.fieldErrors = fieldErrors;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isConflict(): boolean {
    return this.status === 409;
  }

  getFieldError(field: string): string | undefined {
    return this.fieldErrors[field]?.[0];
  }
}

export function parseApiError(status: number, body: unknown): ApiError {
  if (isPlainObject(body)) {
    const rawErrors = isPlainObject(body.errors) ? body.errors : {};
    const rawCode =
      typeof body.code === 'string' && body.code.trim()
        ? body.code.trim()
        : status >= 500
          ? 'server_error'
          : 'api_error';
    const rawDetail =
      typeof body.detail === 'string' && body.detail.trim()
        ? body.detail.trim()
        : defaultDetailForStatus(status);

    return new ApiError({
      status,
      code: rawCode,
      detail: rawDetail,
      errors: rawErrors,
    });
  }

  if (typeof body === 'string' && body.trim()) {
    const trimmed = body.trim();
    const looksLikeHtml = trimmed.startsWith('<');
    return new ApiError({
      status,
      code: status >= 500 ? 'server_error' : 'http_error',
      detail: looksLikeHtml ? defaultDetailForStatus(status) : trimmed,
      errors: {},
    });
  }

  return new ApiError({
    status,
    code: status >= 500 ? 'server_error' : 'http_error',
    detail: defaultDetailForStatus(status),
    errors: {},
  });
}

async function readResponsePayload(response: Response): Promise<unknown> {
  if (response.status === 204) {
    return null;
  }
  const contentType = response.headers.get('content-type') ?? '';
  const text = await response.text();
  if (!text) {
    return null;
  }
  if (contentType.toLowerCase().includes('application/json') || text.startsWith('{') || text.startsWith('[')) {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return text;
    }
  }
  return text;
}

export class ApiClient {
  private explicitBaseUrl?: string;
  private getToken: TokenProvider;
  private onUnauthorized: UnauthorizedHandler | null;
  private fetchImpl?: typeof fetch;

  constructor(config: ApiClientConfig = {}) {
    this.explicitBaseUrl = config.baseUrl;
    this.getToken = config.getToken ?? (() => null);
    this.onUnauthorized = config.onUnauthorized ?? null;
    this.fetchImpl = config.fetchImpl;
  }

  setTokenProvider(provider: TokenProvider): void {
    this.getToken = provider;
  }

  setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
    this.onUnauthorized = handler;
  }

  setBaseUrl(baseUrl?: string): void {
    this.explicitBaseUrl = baseUrl;
  }

  private getFetch(): typeof fetch {
    if (this.fetchImpl) {
      return this.fetchImpl;
    }
    return globalThis.fetch.bind(globalThis);
  }

  private resolveUrl(path: string): string {
    const base =
      this.explicitBaseUrl !== undefined
        ? this.explicitBaseUrl
        : resolveApiBaseUrl();
    return buildApiUrl(path, base);
  }

  async request<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const url = this.resolveUrl(normalizedPath);
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...options.headers,
    };

    if (!options.skipAuth) {
      const token = this.getToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }

    let body: BodyInit | undefined;
    if (options.body !== undefined) {
      if (typeof FormData !== 'undefined' && options.body instanceof FormData) {
        body = options.body;
      } else {
        headers['Content-Type'] = headers['Content-Type'] ?? 'application/json';
        body = JSON.stringify(options.body);
      }
    }

    let response: Response;
    try {
      const fetchFn = this.getFetch();
      response = await fetchFn(url, {
        method: options.method ?? 'GET',
        headers,
        body,
        signal: options.signal,
      });
    } catch (error) {
      if (
        error instanceof Error &&
        error.name === 'AbortError'
      ) {
        throw error;
      }
      throw new ApiError({
        status: 0,
        code: 'network_error',
        detail:
          'Unable to reach the warehouse API server. Please verify the service is running and try again.',
        errors: {},
      });
    }

    const payload = await readResponsePayload(response);

    if (!response.ok) {
      const apiError = parseApiError(response.status, payload);
      const isLoginEndpoint = LOGIN_PATH_REGEX.test(normalizedPath);
      if (
        response.status === 401 &&
        !isLoginEndpoint &&
        !options.skipUnauthorizedHandler
      ) {
        this.onUnauthorized?.({
          path: normalizedPath,
          detail: apiError.detail,
          status: response.status,
        });
      }
      throw apiError;
    }

    return payload as T;
  }

  get<T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>): Promise<T> {
    return this.request<T>(path, { ...options, method: 'GET' });
  }

  post<T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ): Promise<T> {
    return this.request<T>(path, { ...options, method: 'POST', body });
  }

  patch<T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ): Promise<T> {
    return this.request<T>(path, { ...options, method: 'PATCH', body });
  }

  delete<T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>): Promise<T> {
    return this.request<T>(path, { ...options, method: 'DELETE' });
  }
}

export function createDomainApis(client: ApiClient) {
  return {
    authApi: {
      login(payload: LoginRequest, signal?: AbortSignal): Promise<LoginResponse> {
        return client.post<LoginResponse>('/api/auth/login/', payload, {
          signal,
          skipAuth: true,
          skipUnauthorizedHandler: true,
        });
      },
      me(signal?: AbortSignal): Promise<AuthUser> {
        return client.get<AuthUser>('/api/auth/me/', { signal });
      },
      logout(signal?: AbortSignal): Promise<LogoutResponse> {
        return client.post<LogoutResponse>('/api/auth/logout/', undefined, {
          signal,
          skipUnauthorizedHandler: true,
        });
      },
    },
    locationsApi: {
      list(signal?: AbortSignal): Promise<LocationsResponse> {
        return client.get<LocationsResponse>('/api/locations/', { signal });
      },
    },
    palletsApi: {
      list(status?: PalletStatus, signal?: AbortSignal): Promise<PalletListResponse> {
        const query = status ? `?status=${encodeURIComponent(status)}` : '';
        return client.get<PalletListResponse>(`/api/pallets/${query}`, { signal });
      },
      detail(id: number, signal?: AbortSignal): Promise<PalletDetail> {
        return client.get<PalletDetail>(`/api/pallets/${id}/`, { signal });
      },
    },
    shuttleApi: {
      get(signal?: AbortSignal): Promise<ShuttleStatus> {
        return client.get<ShuttleStatus>('/api/shuttle/', { signal });
      },
    },
    movementsApi: {
      list(
        params?: { pallet_id?: number; limit?: number },
        signal?: AbortSignal,
      ): Promise<MovementListResponse> {
        const search = new URLSearchParams();
        if (params?.pallet_id !== undefined) {
          search.set('pallet_id', String(params.pallet_id));
        }
        if (params?.limit !== undefined) {
          search.set('limit', String(params.limit));
        }
        const suffix = search.toString() ? `?${search.toString()}` : '';
        return client.get<MovementListResponse>(`/api/movements/${suffix}`, { signal });
      },
    },
    operationsApi: {
      load(payload: LoadOperationPayload, signal?: AbortSignal): Promise<OperationResponse> {
        return client.post<OperationResponse>('/api/operations/load/', payload, { signal });
      },
      unload(
        payload: UnloadOperationPayload,
        signal?: AbortSignal,
      ): Promise<OperationResponse> {
        return client.post<OperationResponse>('/api/operations/unload/', payload, { signal });
      },
    },
    dashboardApi: {
      summary(signal?: AbortSignal): Promise<DashboardSummaryResponse> {
        return client.get<DashboardSummaryResponse>('/api/dashboard/summary/', { signal });
      },
    },
    usersApi: {
      list(signal?: AbortSignal): Promise<UserRecord[]> {
        return client.get<UserRecord[]>('/api/users/', { signal });
      },
      detail(id: number, signal?: AbortSignal): Promise<UserRecord> {
        return client.get<UserRecord>(`/api/users/${id}/`, { signal });
      },
      create(payload: CreateUserPayload, signal?: AbortSignal): Promise<UserRecord> {
        return client.post<UserRecord>('/api/users/', payload, { signal });
      },
      update(
        id: number,
        payload: UpdateUserPayload,
        signal?: AbortSignal,
      ): Promise<UserRecord> {
        return client.patch<UserRecord>(`/api/users/${id}/`, payload, { signal });
      },
      deactivate(id: number, signal?: AbortSignal): Promise<DeactivateUserResponse> {
        return client.delete<DeactivateUserResponse>(`/api/users/${id}/`, { signal });
      },
    },
    healthApi: {
      check(signal?: AbortSignal): Promise<HealthResponse> {
        return client.get<HealthResponse>('/api/health/', {
          signal,
          skipAuth: true,
          skipUnauthorizedHandler: true,
        });
      },
    },
  };
}

export const apiClient = new ApiClient();

export const {
  authApi,
  locationsApi,
  palletsApi,
  shuttleApi,
  movementsApi,
  operationsApi,
  dashboardApi,
  usersApi,
  healthApi,
} = createDomainApis(apiClient);

export type { ApiErrorPayload };
