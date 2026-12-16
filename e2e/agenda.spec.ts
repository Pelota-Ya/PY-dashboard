import { expect, test, type Page } from '@playwright/test';
import { clubDate, newPhone, openAgenda, seed, sheet, uniqueName, workDays } from './support';

async function openNew(page: Page, kind: 'Turno' | 'Bloqueo') {
  await page.getByRole('button', { name: /^Nuevo/ }).click();
  const form = sheet(page, 'Nuevo turno');
  await expect(form).toBeVisible();
  if (kind === 'Bloqueo') await form.getByRole('radiogroup', { name: 'Tipo' }).getByText('Bloqueo').click();
  return sheet(page, kind === 'Bloqueo' ? 'Bloquear horario' : 'Nuevo turno');
}

/** Hora de cada prueba, corrida en cada reintento (el intento anterior pudo dejarla ocupada). Lejos de los turnos fijos (20 h). */
const hourFor = (base: number, retry: number) => `${String(base + 2 * retry).padStart(2, '0')}:00`;

const pickTime = (form: ReturnType<typeof sheet>, hhmm: string) =>
  form.getByRole('radiogroup', { name: 'Hora' }).getByRole('radio', { name: hhmm, exact: true }).click();

test.describe('agenda del club', () => {
  test('carga un turno pedido por teléfono, lo ve en la agenda y en Clientes, y lo cancela', async ({ page }, info) => {
    const { club, courts } = seed();
    const name = uniqueName('Cliente Teléfono');
    const date = clubDate(workDays(info));
    await openAgenda(page, date);

    const form = await openNew(page, 'Turno');
    await form.getByLabel('Cliente').fill(name);
    await form.getByLabel('Celular').fill(newPhone());
    await form.getByLabel('Cancha').selectOption({ label: courts[0].name });
    await pickTime(form, hourFor(10, info.retry));
    await form.getByRole('button', { name: 'Guardar turno' }).click();

    await expect(page.getByText('Turno guardado')).toBeVisible();
    const entry = page.getByRole('button', { name: new RegExp(name, 'i') });
    await expect(entry).toBeVisible();

    // El jugador queda en Clientes, con el turno próximo.
    await page.goto(`/${club.id}/clientes`);
    await page.getByRole('searchbox').fill(name);
    // La fila es un botón que abre la ficha: su nombre accesible trae nombre, celular y resumen.
    await expect(page.getByRole('button', { name: new RegExp(`^${name} .*· 1 próximo$`, 'i') })).toBeVisible();

    await openAgenda(page, date);
    await page.getByRole('button', { name: new RegExp(name, 'i') }).click();
    const detail = sheet(page, name);
    await detail.getByRole('button', { name: 'Cancelar turno' }).click();
    await detail.getByRole('button', { name: 'Sí, cancelar' }).click();
    await expect(page.getByRole('button', { name: new RegExp(name, 'i') })).toHaveCount(0);
  });

  test('bloquea un horario por mantenimiento y lo libera', async ({ page }, info) => {
    const reason = uniqueName('Mantenimiento');
    await openAgenda(page, clubDate(workDays(info)));

    const form = await openNew(page, 'Bloqueo');
    await form.getByLabel('Motivo').fill(reason);
    await pickTime(form, hourFor(11, info.retry));
    await form.getByRole('button', { name: 'Bloquear', exact: true }).click();

    await expect(page.getByText('Horario bloqueado')).toBeVisible();
    await page.getByRole('button', { name: new RegExp(reason, 'i') }).click();
    const detail = sheet(page, 'Bloqueo');
    await detail.getByRole('button', { name: 'Desbloquear' }).click();
    await detail.getByRole('button', { name: 'Sí, desbloquear' }).click();
    await expect(page.getByRole('button', { name: new RegExp(reason, 'i') })).toHaveCount(0);
  });
});
