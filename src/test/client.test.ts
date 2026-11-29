import { describe, expect, it, vi } from 'vitest';

import { ApiClient, ApiError, createDomainApis } from '../api/client';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('ApiClient', () => {
  it('injects Authorization Bearer header when token is present and skips it when skipAuth is true', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse(200, { id: 1, username: 'demo_admin', role: 'ADMIN', is_active: true }))
      .mockResolvedValueOnce(
        jsonResponse(200, {
          token: 'tok-123',
          expires_at: null,
          user: { id: 1, username: 'demo_admin', role: 'ADMIN', is_active: true },
        }),
      );

    const client = new ApiClient({
      baseUrl: 'http://127.0.0.1:18080/api/',
      getToken: () => 'secret-token',
      fetchImpl: fetchMock,
    });
    const apis = createDomainApis(client);

    await apis.authApi.me();
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'http://127.0.0.1:18080/api/auth/me/',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({
          Authorization: 'Bearer secret-token',
        }),
      }),
    );

    await apis.authApi.login({ username: 'demo_admin', password: 'pw' });
    const loginCallInit = fetchMock.mock.calls[1]?.[1];
    const loginHeaders = loginCallInit?.headers as Record<string, string>;
    expect(loginHeaders.Authorization).toBeUndefined();
  });

  it('parses {detail, code, errors} payloads cleanly including field errors', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse(400, {
        detail: 'Validation failed.',
        code: 'validation_error',
        errors: {
          pallet_number: ['An active pallet with pallet number already exists.'],
          quantity: ['Ensure this value is greater than or equal to 1.'],
        },
      }),
    );

    const client = new ApiClient({
      baseUrl: 'http://127.0.0.1:8000',
      getToken: () => 'tok',
      fetchImpl: fetchMock,
    });

    await expect(
      client.post('/api/operations/load/', { pallet_number: 'P1' }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 400,
      code: 'validation_error',
      detail: 'Validation failed.',
      message: 'An active pallet with pallet number already exists.',
      fieldErrors: {
        pallet_number: ['An active pallet with pallet number already exists.'],
        quantity: ['Ensure this value is greater than or equal to 1.'],
      },
    });
  });

  it('skips onUnauthorized on /api/auth/login/ 401 but triggers it on protected 401 calls', async () => {
    const onUnauthorized = vi.fn();
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse(401, {
          detail: 'Invalid username or password.',
          code: 'authentication_failed',
          errors: {},
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(401, {
          detail: 'Invalid or expired authentication token.',
          code: 'authentication_failed',
          errors: {},
        }),
      );

    const client = new ApiClient({
      baseUrl: 'http://127.0.0.1:8000',
      getToken: () => 'expired-tok',
      onUnauthorized,
      fetchImpl: fetchMock,
    });
    const apis = createDomainApis(client);

    await expect(
      apis.authApi.login({ username: 'bad', password: 'wrong' }),
    ).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).not.toHaveBeenCalled();

    await expect(apis.locationsApi.list()).rejects.toMatchObject({
      status: 401,
      isUnauthorized: true,
    });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(onUnauthorized).toHaveBeenCalledWith({
      path: '/api/locations/',
      detail: 'Invalid or expired authentication token.',
      status: 401,
    });
  });

  it('propagates 403 Forbidden errors without firing onUnauthorized', async () => {
    const onUnauthorized = vi.fn();
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse(403, {
        detail: 'You do not have permission to perform this action.',
        code: 'permission_denied',
        errors: {},
      }),
    );

    const client = new ApiClient({
      baseUrl: 'http://127.0.0.1:8000',
      getToken: () => 'tech-token',
      onUnauthorized,
      fetchImpl: fetchMock,
    });
    const apis = createDomainApis(client);

    await expect(apis.dashboardApi.summary()).rejects.toMatchObject({
      status: 403,
      code: 'permission_denied',
      isForbidden: true,
      detail: 'You do not have permission to perform this action.',
    });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});
