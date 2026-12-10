import { defineConfig } from '@playwright/test';
import os from 'node:os';
import path from 'node:path';

// The end-to-end tests run the app on their own ports, with their own
// database and a fixed "today", so they never touch your data.
export const API_PORT = 8765;
export const WEB_PORT = 5175;
export const TODAY = '2026-12-07';
// Workers load this file too, so the path is fixed once in the main process and passed on.
process.env.E2E_DB_PATH ??= path.join(os.tmpdir(), `accountable-e2e-${process.pid}.db`);
export const DB_PATH = process.env.E2E_DB_PATH;
process.env.E2E_DB_URL ??= `sqlite:///${DB_PATH.split(path.sep).join('/')}`;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000, toHaveScreenshot: { maxDiffPixelRatio: 0.02 } },
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFilePath}/{arg}{ext}',
  // On CI, an HTML report too, uploaded when the run fails.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    timezoneId: 'UTC',
    locale: 'en-US',
  },
  webServer: [
    {
      command: `uv run uvicorn backend.app.main:app --port ${API_PORT}`,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      reuseExistingServer: false,
      env: {
        DATABASE_URL: process.env.E2E_DB_URL!,
        ACCOUNTABLE_TODAY: TODAY,
        ACCOUNTABLE_E2E: '1',
        ACCOUNTABLE_FRESH_DB: '1',
      },
    },
    {
      // Its own ports and database, so it can run beside `npm run dev`.
      command: 'npm run dev -w frontend -- --bypass-lock',
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: false,
      env: {
        ACCOUNTABLE_API_PORT: String(API_PORT),
        ACCOUNTABLE_WEB_PORT: String(WEB_PORT),
      },
    },
  ],
});
