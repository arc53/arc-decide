import { defineConfig } from '@playwright/test'
export default defineConfig({
  testMatch: '**/*.pw.ts',
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:4864/arc-decide/', channel: process.env.CHANNEL },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4864 --strictPort',
    url: 'http://127.0.0.1:4864/arc-decide/',
  },
})
