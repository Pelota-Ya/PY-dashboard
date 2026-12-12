import { expect, test, type Page } from '@playwright/test';
import {
  addDays,
  API,
  clubDate,
  clubInstant,
  closeSheet,
  newPhone,
  openAgenda,
  seed,
  sheet,
  uniqueName,
  workDays,
} from './support';

const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

async function newRule(
  page: Page,
  f: { court: string; weekday: string; time: string; customer: string; label?: string },
) {
  // Sin turnos fijos, el botón es "Cargar turno fijo"; con alguno, el flotante "Nuevo turno fijo".
  await page
    .getByRole('button', { name: /^(Cargar|Nuevo) turno fijo$/ })
    .first()
    .click();
  const form = sheet(page, 'Nuevo turno fijo');
  await form.getByLabel('Cancha').selectOption({ label: f.court });
  await form.getByRole('button', { name: f.weekday, exact: true }).click();
  await form.getByRole('button', { name: f.time, exact: true }).click();
  await form.getByLabel('Cliente').fill(f.customer);
  await form.getByLabel('Celular').fill(newPhone());
  if (f.label) await form.getByLabel('Nombre del turno (opcional)').fill(f.label);
  await form.getByRole('button', { name: 'Guardar turno fijo' }).click();
  return form;
}

test.describe('turnos fijos', () => {
  test('carga "los del martes a las 21": choques, agenda, calendario, semana, saltear y dar de baja', async ({
    page,
  }, info) => {
    const { club, courts } = seed();
    const label = uniqueName('Los del laburo');
    const customer = uniqueName('Juan Fijo');
    const first = clubDate(workDays(info));
    const second = addDays(first, 7);
    const start = addDays(first, 14); // el turno fijo empieza después del bloqueo
    const weekday = DAY_NAMES[new Date(`${first}T12:00:00Z`).getUTCDay()];
    // Un reintento no choca con el turno fijo que dejó el intento anterior.
    const time = `${20 + info.retry}:00`;

    // La semana que viene hay un torneo a esa hora: el turno fijo choca y no se guarda.
    const block = await page.request.post(`${API}/clubs/${club.id}/bookings`, {
      data: {
        kind: 'block',
        courtId: courts[0].id,
        startsAt: clubInstant(second, time),
        endsAt: new Date(new Date(clubInstant(second, time)).getTime() + 60 * 60_000).toISOString(),
        blockReason: 'Torneo',
      },
    });
    expect(block.status(), await block.text()).toBe(201);

    // Si cierra un formulario con datos, el panel pregunta antes de perderlos: sí, salir.
    page.on('dialog', (d) => void d.accept());
    await page.goto(`/${club.id}/turnos-fijos`);
    const form = await newRule(page, { court: courts[0].name, weekday, time, customer, label });
    await expect(form.getByRole('alert').filter({ hasText: /Choca con el bloqueo/ })).toBeVisible();
    // Le hace caso: que empiece después del torneo.
    await form.getByLabel('Desde').fill(addDays(second, 1));
    await form.getByRole('button', { name: 'Guardar turno fijo' }).click();
    await expect(page.getByText('Turno fijo guardado')).toBeVisible();

    // Otro turno fijo en la misma cancha, día y hora: no lo deja.
    const clash = await newRule(page, { court: courts[0].name, weekday, time, customer: uniqueName('Otro Fijo') });
    await expect(clash.getByRole('alert').filter({ hasText: /^Choca con/ })).toBeVisible();
    await closeSheet(page);

    await openAgenda(page, start);
    // En la agenda se ve con el nombre del cliente y la marca "Fijo".
    await expect(page.getByRole('button', { name: new RegExp(`${customer} Fijo`, 'i') })).toBeVisible();

    // Calendario del mes: el día tiene el turno fijo.
    await page.goto(`/${club.id}/turnos-fijos`);
    await page.getByRole('group', { name: 'Vista' }).getByRole('button', { name: 'Calendario' }).click();
    const calendar = page.getByRole('region', { name: 'Calendario de turnos fijos' });
    const [, m, d] = start.split('-').map(Number);
    if (clubDate(0).slice(0, 7) !== start.slice(0, 7))
      await calendar.getByRole('button', { name: 'Mes siguiente' }).click();
    // Un reintento deja también el turno fijo del intento anterior (a otra hora): ese día puede tener dos.
    await calendar
      .getByRole('button', { name: new RegExp(`\\b${d} de ${MONTHS[m - 1]}: \\d+ turnos? fijos?`, 'i') })
      .click();
    const day = page.getByRole('dialog').getByRole('listitem').filter({ hasText: label });
    await expect(day.getByText('Agendado')).toBeVisible();
    await closeSheet(page);

    // Semana de la cancha: el turno fijo en su día y hora; desde ahí se abre.
    await page.getByRole('group', { name: 'Vista' }).getByRole('button', { name: 'Semana' }).click();
    await page
      .getByRole('region', { name: `Semana de ${courts[0].name}` })
      .getByRole('button', { name: new RegExp(`^${label}, ${weekday} de ${time}`, 'i') })
      .click();
    const detail = sheet(page, label);

    // Saltea la primera fecha: el horario queda libre.
    await detail
      .getByRole('button', { name: /^Saltear el / })
      .first()
      .click();
    await detail.getByRole('button', { name: 'Sí, saltear' }).click();
    await expect(page.getByText(/^Salteado el /)).toBeVisible();

    // Y lo da de baja: deja de agendarse.
    await detail.getByRole('button', { name: 'Dar de baja' }).click();
    await detail.getByRole('button', { name: 'Sí, dar de baja' }).click();
    await expect(page.getByText(/^Turno fijo dado de baja/)).toBeVisible();

    for (const date of [start, addDays(start, 7)]) {
      await openAgenda(page, date);
      await expect(page.getByRole('button', { name: new RegExp(`${customer} Fijo`, 'i') })).toHaveCount(0);
    }
  });
});
