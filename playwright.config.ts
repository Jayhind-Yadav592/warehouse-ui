import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const uiBaseUrl = (
  process.env.UI_BASE_URL?.trim() ||
  process.env.BASE_URL?.trim() ||
  'http://127.0.0.1:5173'
).replace(/\/+$/, '');

const jsonOutputFile =
  process.env.PLAYWRIGHT_JSON_OUTPUT_FILE?.trim() || 'test-results/results.json';

fs.mkdirSync(path.dirname(path.resolve(jsonOutputFile)), { recursive: true });

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 30_000,
  expect: {
    timeout: 7_000,
  },
  // Intentionally omitted: evaluator starts UI and API externally
  reporter: [
    ['list'],
    ['json', { outputFile: jsonOutputFile }],
  ],
  use: {
    baseURL: uiBaseUrl,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    actionTimeout: 10_000,
    navigationTimeout: 15_000,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
