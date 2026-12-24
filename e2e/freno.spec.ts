import type { Page } from '@playwright/test';
import {
  closeSheet,
  clubDate,
  expect,
  newPhone,
  openAgenda,
  seed,
  sheet,
  test,
  uniqueName,
  webBooking,
} from './support';

const bell = (page: Page) => page.getByRole('button', { name: /^Notificaciones/ });
const popup = (page: Page) => page.getByRole('dialog', { name: 'Notificaciones' });

/** Los ajustes del freno como los deja el seed, para no cambiarles el club a las pruebas que siguen. */
async function saveBrake(page: Page, s: { newCap: string; approve: boolean; burst: string }) {
  await page.goto(`/${seed().club.id}/club`);
  await page.getByLabel(/^Número nuevo/).fill(s.newCap);
  await page.getByLabel(/^Aprobar a mano/).setChecked(s.approve);
  await page.getByLabel('Cantidad de reservas de números nuevos').fill(s.burst);
  await page.getByRole('button', { name: 'Guardar ajustes' }).click();
  await expect(page.getByText('Ajustes guardados')).toBeVisible();
}

// Solo en el celular: la API permite 5 reservas web por minuto desde una IP, y esta prueba hace 3.

test.describe('freno al acaparamiento', () => {
  // Aunque falle a mitad de camino: con el tope en 1 y aprobación a mano se romperían las pruebas que siguen.
  test.afterEach(async ({ page }, info) => {
    if (info.project.name === 'mobile') await saveBrake(page, { newCap: '2', approve: false, burst: '4' });
  });

  test('con aprobación y tope, el club revisa la ráfaga, aprueba una y rechaza otra', async ({ page }, info) => {
    test.skip(
      info.project.name !== 'mobile',
      'Una vez por corrida: la API permite 5 reservas web por minuto desde una IP.',
    );
    const { courts } = seed();
    // Un día que no usa ninguna otra prueba; en un reintento, otros horarios y otros números.
    const date = clubDate(6);
    const hour = (h: number) => `${h + 3 * info.retry}:00`;
    const ana = { name: uniqueName('Ana Web'), phone: newPhone() };
    const beto = { name: uniqueName('Beto Web'), phone: newPhone() };

    // El dueño ajusta el freno: 1 reserva por número nuevo, aprobación a mano, aviso con 2.
    await saveBrake(page, { newCap: '1', approve: true, burst: '2' });

    // Dos números nuevos reservan por la web: quedan pendientes. Ana pide otra y la frena el tope.
    for (const [who, time] of [
      [ana, hour(13)],
      [beto, hour(14)],
    ] as const) {
      const r = await webBooking({ courtId: courts[0].id, date, time, ...who });
      expect(r.status, JSON.stringify(r.body)).toBe(201);
      expect(r.body.status).toBe('pending_approval');
    }
    const extra = await webBooking({ courtId: courts[0].id, date, time: hour(15), ...ana });
    expect(extra.status).toBe(422);
    expect(extra.body.code).toBe('TOO_MANY_BOOKINGS');

    // Los avisos están en la campana, no en la agenda.
    await openAgenda(page, date);
    await bell(page).click();
    await expect(popup(page).getByText(/^Entraron 2 reservas de números nuevos/)).toBeVisible();
    for (const who of [ana, beto])
      await expect(popup(page).getByText(`${who.name} espera tu aprobación`)).toBeVisible();

    // Al cerrar la hoja sin decidir, con Escape o la X, el foco vuelve a la campana.
    const review = sheet(page, 'Reservas de números nuevos');
    await popup(page).getByRole('button', { name: 'Revisar reservas' }).click();
    await expect(review).toBeFocused();
    await closeSheet(page);
    await expect(bell(page)).toBeFocused();
    await page.keyboard.press('Enter');
    await popup(page).getByRole('button', { name: 'Revisar reservas' }).click();
    await review.getByRole('button', { name: 'Cerrar' }).click();
    await expect(review).toHaveCount(0);
    await expect(bell(page)).toBeFocused();

    // Las revisa y son reales: el aviso de ráfaga se va, las pendientes siguen.
    await bell(page).click();
    await popup(page).getByRole('button', { name: 'Revisar reservas' }).click();
    await review.getByRole('button', { name: 'Está todo bien, son reales' }).click();
    await expect(page.getByText('Listo, ocultamos el aviso')).toBeVisible();
    await bell(page).click();
    await expect(popup(page).getByText(`${ana.name} espera tu aprobación`)).toBeVisible();
    await expect(popup(page).getByText(/^Entraron \d+ reservas/)).toHaveCount(0);
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: new RegExp(ana.name, 'i') }).click();
    await sheet(page, ana.name).getByRole('button', { name: 'Aprobar' }).click();
    await expect(page.getByText('Reserva aprobada')).toBeVisible();
    await closeSheet(page);

    await page.getByRole('button', { name: new RegExp(beto.name, 'i') }).click();
    const detail = sheet(page, beto.name);
    await detail.getByRole('button', { name: 'Rechazar' }).click();
    await detail.getByRole('button', { name: 'Sí, rechazar' }).click();
    await expect(page.getByText('Reserva rechazada: el horario quedó libre')).toBeVisible();
    await closeSheet(page);
    await bell(page).click();
    await expect(popup(page).getByText(/espera tu aprobación/)).toHaveCount(0);
    await page.keyboard.press('Escape');
  });
});
