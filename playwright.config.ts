import { defineConfig, devices } from '@playwright/test';

/**
 * Pruebas E2E: el panel de verdad contra la API de verdad (con Postgres). Celular primero; también en compu.
 * Local: con `npm run dev` levantado en la raíz del workspace, `npm run e2e`. En CI levanta la API y el panel solos.
 * Detalles en la skill e2e-playwright del workspace.
 */
const CI = !!process.env.CI;
const PHONE = { width: 375, height: 812 };
export const API_DIR = process.env.E2E_API_DIR ?? '../pelota-ya-api';
const SESSION = 'e2e/.auth/owner.json';

export default defineConfig({
  testDir: 'e2e',
  // Todas comparten el mismo club: en serie, para que una no ocupe el horario de otra.
  workers: 1,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  globalSetup: './e2e/global-setup.ts',
  // En local, la compilación de `next dev` tarda más que los 5 s por defecto.
  expect: { timeout: CI ? 15_000 : 30_000 },
  use: {
    baseURL: 'http://localhost:3002',
    locale: 'es-AR',
    timezoneId: 'America/Argentina/Buenos_Aires',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    // Un solo login por corrida: la API permite 5 por minuto.
    // Sin reintento: el login del primer intento ya dejó la sesión (y en el admin, el 2FA) del otro lado.
    { name: 'setup', testMatch: /auth\.setup\.ts/, retries: 0, use: { ...devices['Pixel 7'], viewport: PHONE } },
    // Celular de 375 px: el ancho con el que se prueba primero (CLAUDE.md de la raíz).
    {
      name: 'mobile',
      dependencies: ['setup'],
      use: { ...devices['Pixel 7'], viewport: PHONE, storageState: SESSION },
    },
    {
      name: 'desktop',
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, storageState: SESSION },
    },
  ],
  webServer: [
    {
      command: 'npm run start:prod',
      cwd: API_DIR,
      url: 'http://localhost:3001/health',
      stdout: 'pipe', // si la API no arranca en CI, que se vea por qué
      reuseExistingServer: !CI,
      timeout: 120_000,
    },
    {
      command: CI ? 'npm run start' : 'npm run dev',
      url: 'http://localhost:3002/login',
      reuseExistingServer: !CI,
      timeout: 120_000,
    },
  ],
});
