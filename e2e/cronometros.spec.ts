import { expect, test } from '@playwright/test';
import { clubDate, openAgenda, seed } from './support';

test('Cronómetros se abre desde el menú y muestra todas las canchas', async ({ page }) => {
  const { club, courts } = seed();
  await openAgenda(page, clubDate(0));
  await expect(page.getByRole('button', { name: 'Canchas', exact: true })).toHaveCount(0);

  // "Crono" en el celular, "Cronómetros" en la compu.
  await page.getByRole('link', { name: /^Cron[oó]/ }).click();
  await expect(page).toHaveURL(new RegExp(`/${club.id}/cronometros$`));
  await expect(page.getByRole('heading', { name: 'Cronómetros' })).toBeVisible();
  for (const c of courts) await expect(page.getByText(c.name, { exact: true })).toBeVisible();
});
