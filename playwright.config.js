import { defineConfig, devices } from '@playwright/test';

const iphone = devices['iPhone SE'];

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  timeout: 20000,
  expect: { timeout: 5000 },
  reporter: process.env.CI ? [['github'], ['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://127.0.0.1:8791', screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: { command: 'node scripts/serve.mjs', url: 'http://127.0.0.1:8791', reuseExistingServer: false },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    // Safari's engine at the smallest supported size.
    { name: 'iphone', use: { ...iphone } },
    // The same phone in Chromium, for machines where WebKit cannot run.
    { name: 'iphone-chromium', use: { ...iphone, defaultBrowserType: 'chromium', browserName: 'chromium' } }
  ]
});
