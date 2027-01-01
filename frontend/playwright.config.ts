import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: 'http://localhost:4173',
    launchOptions: process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] }
      : {},
  },
  // Needs a build, plus a migrated and seeded database whose owner matches the test.
  webServer: [
    { command: 'cd ../backend && python -m uvicorn app.main:app --port 8000', url: 'http://127.0.0.1:8000/api/v1/health' },
    { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173' },
  ],
})
