import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'

export default defineConfig({
  testDir: './tests',
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 9_000 },
  use: {
    baseURL: 'http://127.0.0.1:5196',
    browserName: 'chromium',
    channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : 'chromium',
    viewport: { width: 1366, height: 768 },
    screenshot: 'only-on-failure',
    trace: 'off',
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command: 'npm run dev -- --port 5196 --strictPort --bypass-lock --mode test',
    url: 'http://127.0.0.1:5196',
    reuseExistingServer: false,
    timeout: 25_000,
  },
})
