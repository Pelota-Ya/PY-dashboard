import { expect, test, type Page } from '@playwright/test';
import { clubDate, newPhone, openAgenda, seed, sheet, uniqueName, webBooking } from './support';

const bell = (page: Page) => page.getByRole('button', { name: /^Notificaciones/ });
const popup = (page: Page) => page.getByRole('dialog', { name: 'Notificaciones' });

test('la campana cuenta las nuevas, se apaga al abrirla y deja quitarlas de a una o todas', async ({ page }, info) => {
  test.skip(
    info.project.name !== 'mobile',
    'Una vez por corrida: la API permite 5 reservas web por minuto desde una IP.',
  );
  const { courts } = seed();
  const date = clubDate(8); // no lo usa ninguna otra prueba
  const ana = uniqueName('Ana Campana');
  const beto = uniqueName('Beto Campana');

  // Lo que dejaron las otras pruebas se da por visto, y si sus reservas armaron una ráfaga, se da por buena.
  const alerts = page.waitForResponse((r) => r.url().endsWith('/alerts') && r.ok());
  await openAgenda(page, date);
  await alerts;
  await bell(page).click();
  await expect(popup(page)).toBeVisible();
  const review = popup(page).getByRole('button', { name: 'Revisar reservas' });
  if (await review.isVisible()) {
    await review.click();
    await sheet(page, 'Reservas de números nuevos').getByRole('button', { name: 'Está todo bien, son reales' }).click();
    await expect(page.getByText('Listo, ocultamos el aviso')).toBeVisible();
    await bell(page).click();
  }
  await expect(bell(page)).toHaveAccessibleName('Notificaciones');
  await page.keyboard.press('Escape');
  await expect(popup(page)).toHaveCount(0);

  for (const [i, name] of [ana, beto].entries()) {
    const r = await webBooking({
      courtId: courts[0].id,
      date,
      time: `${13 + i + 2 * info.retry}:00`,
      name,
      phone: newPhone(),
    });
    expect(r.status, JSON.stringify(r.body)).toBe(201);
  }
  await page.reload();
  await expect(bell(page)).toHaveAccessibleName('Notificaciones, 2 nuevas');

  // Al verlas se va el número, pero siguen en la lista, también después de recargar.
  const seen = page.waitForResponse((r) => r.url().endsWith('/notifications/seen') && r.ok());
  await bell(page).click();
  const remove = (name: string) => popup(page).getByRole('button', { name: new RegExp(`^Quitar: .*${name}`, 'i') });
  await expect(remove(ana)).toBeVisible();
  await expect(bell(page)).toHaveAccessibleName('Notificaciones');
  await seen;
  await page.reload();
  await expect(bell(page)).toHaveAccessibleName('Notificaciones');
  await bell(page).click();

  await remove(ana).click();
  await expect(remove(ana)).toHaveCount(0);
  await expect(remove(beto)).toBeVisible();
  // Con teclado se sigue desde la de al lado, no desde el principio.
  await expect(
    popup(page)
      .getByRole('button', { name: /^Quitar:/ })
      .and(page.locator(':focus')),
  ).toHaveCount(1);

  await popup(page).getByRole('button', { name: 'Eliminar todas' }).click();
  await expect(popup(page).getByText(/^No tenés notificaciones/)).toBeVisible();
  await page.reload();
  await bell(page).click();
  await expect(popup(page).getByText(/^No tenés notificaciones/)).toBeVisible();
});
