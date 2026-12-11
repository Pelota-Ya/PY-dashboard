import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { expect, test as setup } from '@playwright/test';
import { seed } from './support';

const SESSION = 'e2e/.auth/owner.json';

/** El login de verdad, por la pantalla: la sesión queda guardada para el resto de las pruebas. */
setup('la dueña entra con email y contraseña y cae en la agenda de su club', async ({ page }) => {
  const { owner, club } = seed();
  await page.goto('/');
  await expect(page).toHaveURL(/\/login/);

  await page.getByLabel('Email').fill(owner.email);
  await page.getByLabel('Contraseña', { exact: true }).fill(owner.password);
  await page.getByRole('button', { name: 'Entrar' }).click();

  await expect(page).toHaveURL(new RegExp(`/${club.id}/hoy`));
  await expect(page.getByRole('button', { name: /^Nuevo/ })).toBeVisible();

  mkdirSync(dirname(SESSION), { recursive: true });
  await page.context().storageState({ path: SESSION });
});
