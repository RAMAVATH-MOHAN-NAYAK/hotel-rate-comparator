import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/browser',
  workers: 1,
  timeout: 40_000,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4174',
    headless: true,
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: ['--no-sandbox'] }
      : {},
  },
  webServer: {
    command: 'bash scripts/start-demo.sh',
    url: 'http://127.0.0.1:4174/api/health',
    timeout: 90_000,
    reuseExistingServer: false,
    env: { PORT:'4174', SUPPLIER_PORT:'4175', TEMPORAL_PORT:'4176' },
  },
});
