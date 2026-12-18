import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { API, clubDate, openAgenda, seed, uniqueName } from './support';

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

test('Club: una cancha pasa a arrancar sola, se deshace, y si falla vuelve a como estaba', async ({ page }) => {
  const { club } = seed();
  // Cancha propia: celular y compu comparten el club.
  const name = uniqueName('Crono');
  const created = await page.request.post(`${API}/clubs/${club.id}/courts`, {
    data: {
      id: randomUUID(),
      name,
      sportCode: 'tenis',
      slotMinutes: 60,
      schedule: [{ days: [0, 1, 2, 3, 4, 5, 6], startMinute: 480, endMinute: 1380, price: 20000 }],
    },
  });
  expect(created.ok()).toBe(true);

  await page.goto(`/${club.id}/club`);
  const group = page.getByRole('radiogroup', { name: `Cómo empieza el contador en ${name}` });
  const auto = group.getByRole('radio', { name: 'Solo' });
  const manual = group.getByRole('radio', { name: 'A mano' });
  await expect(manual).toBeChecked();

  await group.getByText('Solo', { exact: true }).click();
  await expect(page.getByText(`${name}: el contador empieza solo`)).toBeVisible();
  await page.reload();
  await expect(auto).toBeChecked();

  await group.getByText('A mano', { exact: true }).click();
  await expect(page.getByText(`${name}: el contador empieza a mano`)).toBeVisible();
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.getByText('Listo, quedó como estaba')).toBeVisible();
  await expect(auto).toBeChecked();

  await page.route('**/courts/auto-start', (r) =>
    r.fulfill({ status: 500, json: { statusCode: 500, code: 'INTERNAL', message: 'No se pudo guardar' } }),
  );
  await group.getByText('A mano', { exact: true }).click();
  await expect(page.getByText('No se pudo guardar')).toBeVisible();
  await expect(auto).toBeChecked();
});
