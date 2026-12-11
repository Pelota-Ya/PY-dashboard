import { expect, test } from '@playwright/test';
import { clubDate, newPhone, openAgenda, seed, sheet, uniqueName, webBooking } from './support';

// Solo en el celular: la API permite 5 reservas web por minuto desde una IP, y esta prueba hace 3.

test.describe('freno al acaparamiento', () => {
  test('con aprobación y tope, el club revisa la ráfaga, aprueba una y rechaza otra', async ({ page }, info) => {
    test.skip(
      info.project.name !== 'mobile',
      'Una vez por corrida: la API permite 5 reservas web por minuto desde una IP.',
    );
    const { club, courts } = seed();
    // Un día que no usa ninguna otra prueba; en un reintento, otros horarios y otros números.
    const date = clubDate(6);
    const hour = (h: number) => `${h + 3 * info.retry}:00`;
    const ana = { name: uniqueName('Ana Web'), phone: newPhone() };
    const beto = { name: uniqueName('Beto Web'), phone: newPhone() };

    // El dueño ajusta el freno: 1 reserva por número nuevo, aprobación a mano, aviso con 2.
    await page.goto(`/${club.id}/club`);
    await page.getByLabel(/^Número nuevo/).fill('1');
    await page.getByLabel(/^Aprobar a mano/).check();
    await page.getByLabel('Cantidad de reservas de números nuevos').fill('2');
    await page.getByRole('button', { name: 'Guardar ajustes' }).click();
    await expect(page.getByText('Ajustes guardados')).toBeVisible();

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

    await openAgenda(page, date);
    await expect(page.getByRole('alert').filter({ hasText: /Entraron 2 reservas de números nuevos/ })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: '2 reservas esperan tu aprobación.' })).toBeVisible();

    // Las revisa y son reales: el aviso de ráfaga se va, las pendientes siguen.
    await page.getByRole('button', { name: 'Revisar reservas' }).click();
    await sheet(page, 'Reservas de números nuevos').getByRole('button', { name: 'Está todo bien, son reales' }).click();
    await expect(page.getByText('Listo, ocultamos el aviso')).toBeVisible();
    await expect(page.getByRole('alert').filter({ hasText: /Entraron \d+ reservas/ })).toHaveCount(0);

    await page.getByRole('button', { name: new RegExp(ana.name, 'i') }).click();
    await sheet(page, ana.name).getByRole('button', { name: 'Aprobar' }).click();
    await expect(page.getByText('Reserva aprobada')).toBeVisible();
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: new RegExp(beto.name, 'i') }).click();
    const detail = sheet(page, beto.name);
    await detail.getByRole('button', { name: 'Rechazar' }).click();
    await detail.getByRole('button', { name: 'Sí, rechazar' }).click();
    await expect(page.getByText('Reserva rechazada: el horario quedó libre')).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: /esperan? tu aprobación/ })).toHaveCount(0);
  });
});
