import { defineConfig } from '@playwright/test';

const baseURL = process.env.SKYWEFT_BASE_URL || 'http://127.0.0.1:3417';
// Playwright normally hides headless Chromium's scrollbars. Keep the native gutter.
const launchOptions = { ignoreDefaultArgs: ['--hide-scrollbars'] };

export default defineConfig({
  testDir: './tests/skyweft',
  snapshotPathTemplate: '{testDir}/reference/{arg}{ext}',
  updateSnapshots: 'none',
  workers: 2,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    locale: 'ja-JP',
    reducedMotion: 'reduce',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium', launchOptions } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
    { name: 'edge', use: { browserName: 'chromium', channel: 'msedge', launchOptions } },
  ],
  webServer: process.env.SKYWEFT_BASE_URL ? undefined : {
    command: 'next build && next start -H 127.0.0.1 -p 3417',
    url: baseURL + '/skyweft',
    timeout: 180_000,
    env: { NEXT_TELEMETRY_DISABLED: '1' },
  },
});
