import { defineConfig } from '@playwright/test';
// @ts-expect-error plain JavaScript, shared with the tools
import { args, channel } from './tools/browser.mjs';

/** Runs on the built site: npm run build:site first. */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  timeout: 45_000,
  use: { baseURL: 'http://localhost:4330', channel, launchOptions: { args }, trace: 'retain-on-failure' },
  webServer: { command: 'npx astro preview --port 4330', url: 'http://localhost:4330', reuseExistingServer: !process.env.CI, timeout: 60_000 },
});
