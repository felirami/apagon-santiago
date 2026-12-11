import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 125_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: 2,
  use: {
    baseURL: process.env.APAGON_TEST_URL || 'http://localhost:5173',
    ...(process.env.APAGON_CHROME_CHANNEL ? { channel: process.env.APAGON_CHROME_CHANNEL } : {}),
    screenshot: 'only-on-failure',
  },
});
