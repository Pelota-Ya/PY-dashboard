import { expect, test } from '@playwright/test';
import { addDays, API, clubDate, clubInstant, newPhone, openAgenda, seed, sheet, uniqueName } from './support';

test.describe('bloquear varios', () => {
  test('llueve: bloquea dos días de una cancha, cancela el turno que había, avisa y quita todo el bloqueo', async ({
    page,
  }, info) => {
    const { club, courts } = seed();
    // Lejos de las demás pruebas (y de los turnos fijos, que se agendan 4 semanas adelante). Un día por proyecto y
    // por reintento: el intento anterior pudo dejar el bloqueo puesto.
    const from = clubDate(45 + (info.project.name === 'desktop' ? 3 : 0) + 6 * info.retry);
    const to = addDays(from, 1);
    const customer = uniqueName('Pedro Lluvia');
    const reason = uniqueName('Lluvia');

    const booking = await page.request.post(`${API}/clubs/${club.id}/bookings`, {
      data: {
        kind: 'booking',
        courtId: courts[0].id,
        startsAt: clubInstant(from, '18:00'),
        endsAt: clubInstant(from, '19:00'),
        customerName: customer,
        customerPhone: newPhone(),
      },
    });
    expect(booking.status(), await booking.text()).toBe(201);

    // Cerrar la lista de avisos con pendientes pide confirmar: sí.
    page.on('dialog', (d) => void d.accept());
    await openAgenda(page, from);
    await page.getByRole('button', { name: 'Bloquear varios días o canchas' }).click();

    const form = sheet(page, 'Bloquear varios');
    await expect(form.getByLabel('Desde', { exact: true })).toHaveValue(from);
    // Arranca con todas: se deja solo la primera.
    if (courts.length > 1) await form.getByRole('button', { name: 'Todas' }).click();
    await form.getByRole('button', { name: courts[0].name, exact: true }).click();
    await form.getByLabel('Hasta', { exact: true }).fill(to);
    await form.getByRole('textbox', { name: 'Motivo' }).fill(reason);
    await form.getByRole('button', { name: 'Revisar' }).click();

    const review = sheet(page, 'Revisá el bloqueo');
    await expect(review.getByText(customer)).toBeVisible();
    await review.getByRole('button', { name: 'Bloquear y cancelar 1 turno' }).click();
    await review.getByRole('button', { name: 'Sí, bloquear' }).click();

    const notify = sheet(page, 'Avisá a los jugadores');
    await expect(notify.getByText(customer, { exact: true })).toBeVisible();
    await expect(notify.getByRole('link', { name: new RegExp(`Avisar a ${customer}`) })).toHaveAttribute(
      'href',
      /wa\.me/,
    );
    await notify.getByRole('button', { name: 'Listo' }).click();
    await expect(notify).toHaveCount(0);

    // El turno ya no está y el bloqueo sí.
    await expect(page.getByRole('button', { name: new RegExp(customer, 'i') })).toHaveCount(0);
    await page.getByRole('button', { name: new RegExp(reason, 'i') }).click();
    const detail = sheet(page, 'Bloqueo');
    await detail.getByRole('button', { name: 'Desbloquear' }).click();
    await expect(detail.getByText(/2 bloqueos · 1 cancha/)).toBeVisible();
    await detail.getByRole('button', { name: 'Quitar todo el bloqueo' }).click();
    await expect(page.getByText('Quitaste 2 bloqueos')).toBeVisible();
    await expect(page.getByRole('button', { name: new RegExp(reason, 'i') })).toHaveCount(0);
  });

  test('desde la Semana también se abre en un toque, con el día que se miraba', async ({ page }) => {
    const { club } = seed();
    const date = clubDate(45);
    await page.goto(`/${club.id}/hoy?vista=semana&fecha=${date}`);
    await page.getByRole('button', { name: 'Bloquear varios días o canchas' }).click();
    const form = sheet(page, 'Bloquear varios');
    await expect(form.getByLabel('Desde', { exact: true })).toHaveValue(date);
    await form.getByRole('button', { name: 'Cerrar' }).click();
    await expect(form).toHaveCount(0);
  });
});
