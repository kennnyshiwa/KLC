import { randomBytes } from 'node:crypto';
import { defineConfig, devices } from '@playwright/test';

/*
 * KLC end-to-end smoke suite (Chromium only).
 *
 * Full pre-release run against a throwaway Postgres (what CI does):
 *   export E2E_DATABASE_URL=postgresql://<user>:<password>@127.0.0.1:5432/<throwaway-db>
 *   (CI generates the database password and the session signing key per run; locally the
 *    signing key is generated for each run unless E2E_SESSION_SECRET is already set.)
 *   (cd backend && npm ci && npx prisma generate && DATABASE_URL=$E2E_DATABASE_URL npx prisma migrate deploy)
 *   npm ci && npx playwright install --with-deps chromium
 *   npm run build && npm run test:e2e
 * Playwright starts the backend on :3001 and `vite preview` on :4173 (which proxies /api and /health).
 * Logged-in tests authenticate by seeding a user + session row straight into that test database.
 *
 * Read-only smoke against a deployed site (runs only @readonly tests, never writes server data):
 *   npm run test:e2e:prod
 * or PLAYWRIGHT_BASE_URL=https://example.test npx playwright test --grep @readonly
 */

const externalBaseURL = process.env.PLAYWRIGHT_BASE_URL;
const baseURL = externalBaseURL || 'http://127.0.0.1:4173';
const isCI = !!process.env.CI;

if (!externalBaseURL && !process.env.E2E_SESSION_SECRET) {
  // Shared with the backend web server and the test workers (they inherit this environment).
  process.env.E2E_SESSION_SECRET = randomBytes(32).toString('hex');
}

if (!externalBaseURL && !process.env.E2E_DATABASE_URL) {
  throw new Error('Set E2E_DATABASE_URL to a throwaway Postgres database (see playwright.config.ts), or PLAYWRIGHT_BASE_URL for a read-only run.');
}

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: isCI ? 2 : undefined,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  // Never run tests that write server-side data against an external (e.g. production) site.
  grepInvert: externalBaseURL ? /@write/ : undefined,
  globalSetup: externalBaseURL ? undefined : './e2e/global-setup.ts',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
  webServer: externalBaseURL
    ? undefined
    : [
        {
          command: 'node src/index.js',
          cwd: './backend',
          url: 'http://127.0.0.1:3001/health',
          reuseExistingServer: !isCI,
          timeout: 60_000,
          stdout: 'ignore',
          stderr: 'pipe',
          env: {
            NODE_ENV: 'production',
            PORT: '3001',
            DATABASE_URL: process.env.E2E_DATABASE_URL ?? '',
            SESSION_SECRET: process.env.E2E_SESSION_SECRET ?? '',
            FRONTEND_URL: baseURL,
          },
        },
        {
          command: 'npx vite preview --host 127.0.0.1 --port 4173 --strictPort',
          url: baseURL,
          reuseExistingServer: !isCI,
          timeout: 60_000,
        },
      ],
});
