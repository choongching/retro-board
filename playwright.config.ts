import { defineConfig } from '@playwright/test';

// Tests never reach the real database: the app is started with a Supabase
// address that doesn't exist, and tests/fake-supabase.ts answers for it.
export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 4,
  timeout: 20_000,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:5197',
    channel: 'chrome',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npx vite --port 5197 --strictPort',
    url: 'http://localhost:5197',
    stderr: 'ignore',
    env: {
      VITE_SUPABASE_URL: 'https://fake.supabase.invalid',
      VITE_SUPABASE_ANON_KEY: 'fake',
    },
  },
});
