import { defineConfig, devices } from '@playwright/test';
const env = { HEVY_CLIENT_ID: 'test', HEVY_CLIENT_SECRET: 'made-up-secret-for-tests', HEVY_SITE: 'http://127.0.0.1:8790', HEVY_API: 'http://127.0.0.1:8790', PORT: '8791' };
export default defineConfig({
  testDir: 'test', testMatch: '*.spec.js', workers: 1, timeout: 30000, retries: 0, reporter: 'list',
  use: { baseURL: 'http://localhost:8791' },
  webServer: [{ command: 'node test/fake-hevy.js 8790', port: 8790 }, { command: 'node dev.js', port: 8791, env }],
  projects: [
    { name: 'chrome-wide', use: { ...devices['Desktop Chrome'] } }, { name: 'firefox', use: { ...devices['Desktop Firefox'] } }, { name: 'safari', use: { ...devices['Desktop Safari'] } },
    { name: 'iphone-small', use: { ...devices['iPhone SE'] } }, { name: 'android', use: { ...devices['Pixel 7'] } }, { name: 'narrowest', use: { ...devices['Desktop Chrome'], viewport: { width: 320, height: 640 } } }, { name: 'tablet', use: { ...devices['iPad Mini'] } },
  ],
});
