const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests/e2e',
  testMatch: ['*.spec.cjs'],
  timeout: 45000,
  expect: { timeout: 12000 },
  retries: 0,
  workers: 1,
  reporter: [
    ['line'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }]
  ],
  use: {
    ...devices['Desktop Chrome'],
    headless: true,
    baseURL: process.env.MAGIKA_E2E_URL,
    screenshot: 'off',
    trace: 'off',
    video: 'off',
    actionTimeout: 15000
  },
  outputDir: 'test-results'
});
