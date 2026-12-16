import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { API, clubDate, newPhone, openAgenda, seed, sheet, uniqueName } from './support';

// Más allá de las 4 semanas que agenda el job, el turno fijo no está en la agenda: sin aviso, el choque aparecía tarde.
test('un turno y un bloqueo lejanos avisan con qué turno fijo chocan', async ({ page }, info) => {
  const { club, courts } = seed();
  // Una sola fecha, lejos de las demás pruebas, y otro día por proyecto y por reintento.
  const date = clubDate(80 + (info.project.name === 'desktop' ? 1 : 0) + 2 * info.retry);
  const label = uniqueName('Los de lejos');
  const created = await page.request.post(`${API}/clubs/${club.id}/recurring-bookings`, {
    data: {
      id: randomUUID(),
      courtId: courts[0].id,
      dayOfWeek: new Date(`${date}T12:00:00Z`).getUTCDay(),
      startMinute: 18 * 60,
      customerName: uniqueName('Ana Lejos'),
      customerPhone: newPhone(),
      label,
      startsOn: date,
      endsOn: date,
    },
  });
  expect(created.status(), await created.text()).toBe(201);

  await openAgenda(page, date);
  await page.getByRole('button', { name: /^Nuevo/ }).click();
  const booking = sheet(page, 'Nuevo turno');
  await booking.getByLabel('Cliente').fill(uniqueName('Beto Suelto'));
  await booking.getByLabel('Celular').fill(newPhone());
  await booking.getByLabel('Cancha').selectOption({ label: courts[0].name });
  await booking.getByRole('radiogroup', { name: 'Hora' }).getByRole('radio', { name: '18:00', exact: true }).click();
  await booking.getByRole('button', { name: 'Guardar turno' }).click();
  await expect(booking.getByText(new RegExp(`Choca con el turno fijo de ${label}`))).toBeVisible();

  await booking.getByRole('radiogroup', { name: 'Tipo' }).getByText('Bloqueo').click();
  await sheet(page, 'Bloquear horario').getByRole('button', { name: 'Bloquear varios días o canchas' }).click();
  const form = sheet(page, 'Bloquear varios');
  await form.getByRole('textbox', { name: 'Motivo' }).fill('Torneo');
  await form.getByRole('button', { name: 'Revisar' }).click();
  const review = sheet(page, 'Revisá el bloqueo');
  await expect(review.getByText('Choca con 1 turno fijo:')).toBeVisible();
  await expect(review.getByText(new RegExp(`${label} · 18:00 a .* · ${courts[0].name}`))).toBeVisible();
});
