import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { addDays, API, clubDate, newPhone, openAgenda, seed, sheet, uniqueName, workDays } from './support';

const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const hhmm = (h: number) => `${String(h).padStart(2, '0')}:00`;

test.describe('editar un turno fijo', () => {
  test('pasarlo a otra hora y a "1º y 2º" del mes, sin darlo de baja', async ({ page }, info) => {
    const { club, courts } = seed();
    const label = uniqueName('Los de la mañana');
    // Un día distinto del de la otra prueba de turnos fijos, y otra hora en cada reintento.
    const first = clubDate(workDays(info) + 1);
    const dow = new Date(`${first}T12:00:00Z`).getUTCDay();
    const day = DAYS[dow];
    const hour = 9 + info.retry * 2;

    const created = await page.request.post(`${API}/clubs/${club.id}/recurring-bookings`, {
      data: {
        id: randomUUID(),
        courtId: courts[0].id,
        dayOfWeek: dow,
        startMinute: hour * 60,
        customerName: uniqueName('Ana Fija'),
        customerPhone: newPhone(),
        label,
        startsOn: first,
      },
    });
    expect(created.status(), await created.text()).toBe(201);

    await page.goto(`/${club.id}/turnos-fijos?vista=semana`);
    await page
      .getByRole('region', { name: `Semana de ${courts[0].name}` })
      .getByRole('button', { name: new RegExp(`^${label}, ${day} de ${hhmm(hour)}`, 'i') })
      .click();
    await sheet(page, label).getByRole('button', { name: 'Editar día, hora, cliente o precio' }).click();

    const form = sheet(page, `Editar · ${label}`);
    await expect(form.getByText(`Todos los ${day}`)).toBeVisible();
    await form.getByRole('button', { name: hhmm(hour + 1), exact: true }).click();
    for (const w of [3, 4, 5]) await form.getByRole('button', { name: `${w}º ${day} del mes` }).click();
    await expect(form.getByText(`1º y 2º ${day} de cada mes`)).toBeVisible();
    await expect(
      form.getByRole('region', { name: 'Próximas fechas con el cambio' }).getByText('libre').first(),
    ).toBeVisible();
    await form.getByRole('button', { name: 'Guardar cambios' }).click();
    // Guardado: ofrece avisarle al cliente por WhatsApp y vuelve al detalle.
    await expect(form.getByText(/^Cambios guardados\. Desde el /)).toBeVisible();
    await expect(form.getByRole('link', { name: 'Avisarle por WhatsApp' })).toHaveAttribute('href', /wa\.me/);
    await form.getByRole('button', { name: 'Listo' }).click();

    // Vuelve al detalle, ya con el horario nuevo.
    await expect(
      sheet(page, label).getByText(new RegExp(`^1º y 2º ${day} de cada mes · ${hhmm(hour + 1)}`)),
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(
      page
        .getByRole('region', { name: `Semana de ${courts[0].name}` })
        .getByRole('button', { name: new RegExp(`^${label}, 1º y 2º ${day} del mes de ${hhmm(hour + 1)}`, 'i') }),
    ).toBeVisible();
  });

  test('cambiar la hora desde más adelante, y después una sola fecha desde la agenda', async ({ page }, info) => {
    const { club, courts } = seed();
    const label = uniqueName('Los de la tarde');
    const customer = uniqueName('Beto Fijo');
    // Otro día que las demás pruebas, y otra hora en cada reintento.
    const first = clubDate(workDays(info) + (info.project.name === 'desktop' ? 3 : 4));
    const hour = 12 + info.retry * 3;
    const created = await page.request.post(`${API}/clubs/${club.id}/recurring-bookings`, {
      data: {
        id: randomUUID(),
        courtId: courts[0].id,
        dayOfWeek: new Date(`${first}T12:00:00Z`).getUTCDay(),
        startMinute: hour * 60,
        customerName: customer,
        customerPhone: newPhone(),
        label,
        startsOn: first,
      },
    });
    expect(created.status(), await created.text()).toBe(201);

    // Desde la tercera fecha, una hora más tarde: las dos primeras quedan como están.
    await page.goto(`/${club.id}/turnos-fijos?dia=${new Date(`${first}T12:00:00Z`).getUTCDay()}`);
    await page.getByRole('button', { name: new RegExp(`^${label}, `) }).click();
    await sheet(page, label).getByRole('button', { name: 'Editar día, hora, cliente o precio' }).click();
    const form = sheet(page, `Editar · ${label}`);
    await form.getByRole('button', { name: hhmm(hour + 1), exact: true }).click();
    await form.getByRole('group', { name: '¿Desde cuándo?' }).getByRole('button').nth(2).click();
    const preview = form.getByRole('region', { name: 'Próximas fechas con el cambio' });
    await expect(preview.getByText('queda como está')).toHaveCount(2);
    await form.getByRole('button', { name: 'Guardar cambios' }).click();
    await form.getByRole('button', { name: 'Listo' }).click();
    // Vuelve al detalle del turno fijo que quedó con la hora nueva.
    await expect(sheet(page, label).getByText(new RegExp(`${hhmm(hour + 1)} a `))).toBeVisible();

    // La primera sigue a su hora. Se pasa solo esa, desde la agenda.
    await openAgenda(page, first);
    await page.getByRole('button', { name: new RegExp(`${customer} Fijo`, 'i') }).click();
    await page.getByRole('button', { name: 'Cambiar solo esta fecha' }).click();
    const move = page.getByRole('dialog', { name: /^Cambiar el / });
    await move.getByRole('button', { name: hhmm(hour + 2), exact: true }).click();
    await move.getByRole('button', { name: `Pasar a las ${hhmm(hour + 2)}` }).click();
    await expect(move.getByText(/^Listo: el /)).toBeVisible();
    await move.getByRole('button', { name: 'Listo' }).click();
    await expect(page.getByRole('button', { name: new RegExp(`${customer} Fijo · cambiado`, 'i') })).toBeVisible();

    await openAgenda(page, addDays(first, 7));
    const second = page.getByRole('button', { name: new RegExp(`${customer} Fijo`, 'i') });
    await expect(second).toContainText(hhmm(hour));
    await expect(second).not.toContainText('cambiado');
  });

  test.describe('en un celular chico (360 × 740)', () => {
    test.use({ viewport: { width: 360, height: 740 } });

    test('si falla la vista previa, el error se ve una sola vez al lado del botón y deja guardar', async ({
      page,
    }, info) => {
      const { club, courts } = seed();
      const label = uniqueName('Los del error');
      // Otro día que las demás pruebas de este archivo, y otra hora en cada reintento. No a las 20: en compu cae el mismo
      // día que el "Torneo" que deja turnos-fijos.spec.ts en celular.
      const first = clubDate(workDays(info) + (info.project.name === 'desktop' ? 5 : 6));
      const hour = 17 + info.retry;
      const created = await page.request.post(`${API}/clubs/${club.id}/recurring-bookings`, {
        data: {
          id: randomUUID(),
          courtId: courts[0].id,
          dayOfWeek: new Date(`${first}T12:00:00Z`).getUTCDay(),
          startMinute: hour * 60,
          customerName: uniqueName('Caro Fija'),
          customerPhone: newPhone(),
          label,
          startsOn: first,
        },
      });
      expect(created.status(), await created.text()).toBe(201);

      await page.goto(`/${club.id}/turnos-fijos?dia=${new Date(`${first}T12:00:00Z`).getUTCDay()}`);
      await page.getByRole('button', { name: new RegExp(`^${label}, `) }).click();
      await sheet(page, label).getByRole('button', { name: 'Editar día, hora, cliente o precio' }).click();
      const form = sheet(page, `Editar · ${label}`);

      // La vista previa responde 500 (después del reintento automático, se ve el error).
      await page.route('**/recurring-bookings/*/preview', (r) =>
        r.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ statusCode: 500, code: 'INTERNAL', message: 'Algo salió mal de nuestro lado.' }),
        }),
      );
      await form.getByRole('button', { name: hhmm(hour + 1), exact: true }).click();

      const alert = form.getByRole('alert').filter({ hasText: 'No pudimos ver si el horario está libre.' });
      await expect(alert).toBeVisible({ timeout: 15_000 });
      await expect(alert).toBeInViewport();
      await expect(form.getByText('Algo salió mal de nuestro lado.')).toHaveCount(1);
      await expect(form.getByRole('region', { name: 'Próximas fechas con el cambio' })).toHaveCount(0);

      // La API vuelve a chequear al guardar: se puede guardar igual.
      await page.unroute('**/recurring-bookings/*/preview');
      const save = form.getByRole('button', { name: 'Guardar cambios' });
      await expect(save).toBeEnabled();
      await save.click();
      await expect(form.getByText(/^Cambios guardados\. Desde el /)).toBeVisible();
    });
  });
});
