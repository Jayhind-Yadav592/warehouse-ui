import { describe, expect, it, vi } from 'vitest';

import {
  buildApiUrl,
  normalizeApiBaseUrl,
  resolveApiBaseUrl,
  resolveBasePath,
  resolveEnvApiBaseUrl,
} from '../api/config';

describe('normalizeApiBaseUrl', () => {
  it('trims whitespace, removes trailing slashes, and strips a single trailing /api case-insensitively', () => {
    expect(normalizeApiBaseUrl('  https://api.example.com/  ')).toBe('https://api.example.com');
    expect(normalizeApiBaseUrl('https://api.example.com///')).toBe('https://api.example.com');
    expect(normalizeApiBaseUrl('https://api.example.com/api')).toBe('https://api.example.com');
    expect(normalizeApiBaseUrl('https://api.example.com/api/')).toBe('https://api.example.com');
    expect(normalizeApiBaseUrl('https://api.example.com/API/')).toBe('https://api.example.com');
    expect(normalizeApiBaseUrl('https://api.example.com/api/api/')).toBe('https://api.example.com/api');
    expect(normalizeApiBaseUrl('/api/')).toBe('');
    expect(normalizeApiBaseUrl(undefined)).toBe('');
    expect(normalizeApiBaseUrl('   ')).toBe('');
  });
});

describe('resolveEnvApiBaseUrl', () => {
  it('enforces API_BASE_URL > VITE_API_BASE_URL > REACT_APP_API_BASE_URL precedence', () => {
    expect(
      resolveEnvApiBaseUrl({
        API_BASE_URL: 'http://127.0.0.1:8001/api/',
        VITE_API_BASE_URL: 'http://127.0.0.1:8002/',
        REACT_APP_API_BASE_URL: 'http://127.0.0.1:8003/',
      }),
    ).toBe('http://127.0.0.1:8001');

    expect(
      resolveEnvApiBaseUrl({
        VITE_API_BASE_URL: 'http://127.0.0.1:8002/api',
        REACT_APP_API_BASE_URL: 'http://127.0.0.1:8003/',
      }),
    ).toBe('http://127.0.0.1:8002');

    expect(
      resolveEnvApiBaseUrl({
        REACT_APP_API_BASE_URL: 'http://127.0.0.1:8003/',
      }),
    ).toBe('http://127.0.0.1:8003');
  });

  it('prefers shell processEnv over .env fileEnv even for lower-precedence keys', () => {
    expect(
      resolveEnvApiBaseUrl(
        { REACT_APP_API_BASE_URL: 'http://127.0.0.1:19000/' },
        { API_BASE_URL: 'http://127.0.0.1:8000/' },
      ),
    ).toBe('http://127.0.0.1:19000');
  });
});

describe('resolveApiBaseUrl & buildApiUrl', () => {
  it('defaults to http://127.0.0.1:8000 on localhost/127.0.0.1 and warns on non-local unset', () => {
    expect(
      resolveApiBaseUrl({
        injectedBaseUrl: '',
        viteApiBaseUrl: '',
        reactAppApiBaseUrl: '',
        hostname: '127.0.0.1',
      }),
    ).toBe('http://127.0.0.1:8000');

    expect(
      resolveApiBaseUrl({
        injectedBaseUrl: '',
        viteApiBaseUrl: '',
        reactAppApiBaseUrl: '',
        hostname: 'localhost',
      }),
    ).toBe('http://127.0.0.1:8000');

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(
      resolveApiBaseUrl({
        injectedBaseUrl: '',
        viteApiBaseUrl: '',
        reactAppApiBaseUrl: '',
        hostname: 'wareflow.pages.dev',
      }),
    ).toBe('');
    expect(warnSpy).toHaveBeenCalledTimes(1);
    warnSpy.mockRestore();
  });

  it('builds clean /api/... URLs without double slashes or /api/api/', () => {
    expect(buildApiUrl('/api/auth/login/', 'https://api.example.com/api/')).toBe(
      'https://api.example.com/api/auth/login/',
    );
    expect(buildApiUrl('/api/locations/', 'http://127.0.0.1:18080/')).toBe(
      'http://127.0.0.1:18080/api/locations/',
    );
    expect(buildApiUrl('/api/health/', '')).toBe('/api/health/');
  });
});

describe('resolveBasePath', () => {
  it('parses UI_BASE_URL and BASE_URL safely into Vite base paths', () => {
    expect(resolveBasePath({})).toBe('/');
    expect(resolveBasePath({ UI_BASE_URL: 'http://127.0.0.1:5173' })).toBe('/');
    expect(resolveBasePath({ UI_BASE_URL: 'https://example.com/wareflow' })).toBe('/wareflow/');
    expect(resolveBasePath({ BASE_URL: '/wms/' })).toBe('/wms/');
    expect(resolveBasePath({ UI_BASE_URL: 'not a valid url' })).toBe('/');
  });
});
