import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import {
  addDays,
  API,
  closeSheet,
  clubDate,
  clubInstant,
  expect,
  newPhone,
  openAgenda,
  seed,
  sheet,
  test,
  uniqueName,
  workDays,
} from './support';

const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

async function newRule(
  page: Page,
  f: { court: string; weekday: string; time: string; customer: string; label?: string },
) {
  // Sin turnos fijos, el botón es "Cargar turno fijo"; con alguno, el flotante "Nuevo turno fijo" (o el del día vacío).
  await page
    .getByRole('button', { name: /^(Cargar|Nuevo) turno fijo( los [a-záé]+)?$/ })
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
  test('carga "los del martes a las 21": choques, agenda, lista, semana, saltear y dar de baja', async ({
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

    // Lista de ese día de la semana: el turno fijo con su hora y cancha, sin fechas.
    const dow = new Date(`${first}T12:00:00Z`).getUTCDay();
    await page.goto(`/${club.id}/turnos-fijos`);
    await page
      .getByRole('group', { name: 'Día de la semana' })
      .getByRole('button', { name: new RegExp(`^${weekday}:`) })
      .click();
    await expect(page).toHaveURL(new RegExp(`dia=${dow}`));
    await expect(
      page.getByRole('button', { name: new RegExp(`^${label}, ${time} a .* en ${courts[0].name}`) }),
    ).toBeVisible();
    await expect(page.getByRole('group', { name: 'Vista' }).getByRole('button')).toHaveText(['Lista', 'Semana']);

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

    // Una fecha lejana (más allá de las de la tarjeta) también se saltea, y queda en la tarjeta para volver a agendarla.
    await detail.getByRole('button', { name: 'Saltear una fecha más adelante' }).click();
    const far = detail.getByLabel('¿Qué fecha no vienen?');
    await far.selectOption({ index: 3 });
    const farLabel = (await far.locator('option:checked').textContent())!;
    await detail.getByRole('button', { name: `Saltear el ${farLabel}` }).click();
    await expect(page.getByText(`Salteado el ${farLabel}`)).toBeVisible();
    await expect(detail.getByRole('button', { name: `Volver a agendar el ${farLabel}` })).toBeVisible();

    // Y lo da de baja: deja de agendarse.
    await detail.getByRole('button', { name: 'Dar de baja' }).click();
    await detail.getByRole('button', { name: 'Sí, dar de baja' }).click();
    await expect(page.getByText(/^Turno fijo dado de baja/)).toBeVisible();
    // El aviso al cliente queda listo, con el link del club para que vuelva a reservar.
    const notice = page.getByRole('link', { name: 'Avisarle por WhatsApp' });
    await expect(notice).toHaveAttribute('href', /pelotaya\.com\.ar%2F/);
    await page.getByRole('button', { name: 'Listo' }).click();

    for (const date of [start, addDays(start, 7)]) {
      await openAgenda(page, date);
      await expect(page.getByRole('button', { name: new RegExp(`${customer} Fijo`, 'i') })).toHaveCount(0);
    }
  });

  test('una fecha salteada no ofrece volver a agendarla mientras la cancha esté bloqueada', async ({ page }, info) => {
    const { club, courts } = seed();
    const label = uniqueName('Los de la siesta');
    // Una sola fecha, lejos y a una hora que no usan los otros turnos fijos de las pruebas.
    const date = clubDate(100 + workDays(info) / 2 + 2 * info.retry);
    const hour = 15;
    const rules = `${API}/clubs/${club.id}/recurring-bookings`;
    const id = randomUUID();
    const created = await page.request.post(rules, {
      data: {
        id,
        courtId: courts[0].id,
        dayOfWeek: new Date(`${date}T12:00:00Z`).getUTCDay(),
        startMinute: hour * 60,
        customerName: uniqueName('Ana Fija'),
        customerPhone: newPhone(),
        label,
        startsOn: date,
        endsOn: date,
      },
    });
    expect(created.status(), await created.text()).toBe(201);
    expect((await page.request.post(`${rules}/${id}/skip`, { data: { date } })).status()).toBe(201);
    const block = await page.request.post(`${API}/clubs/${club.id}/bookings`, {
      data: {
        kind: 'block',
        courtId: courts[0].id,
        startsAt: clubInstant(date, `${hour}:00`),
        endsAt: clubInstant(date, `${hour + 1}:00`),
        blockReason: 'Lluvia',
      },
    });
    expect(block.status(), await block.text()).toBe(201);

    const rulesUrl = `/${club.id}/turnos-fijos?dia=${new Date(`${date}T12:00:00Z`).getUTCDay()}`;
    /** Como tocar un link del panel: sin recargar, con los datos que ya tenía. */
    const push = (url: string) =>
      page.evaluate(
        (u) => (window as unknown as { next: { router: { push(u: string): void } } }).next.router.push(u),
        url,
      );
    const openRule = async () => {
      await page.getByRole('button', { name: new RegExp(`^${label}, `) }).click();
      return sheet(page, label);
    };
    await page.goto(rulesUrl);
    const detail = await openRule();
    await expect(detail.getByText('Salteado: la cancha está bloqueada')).toBeVisible();
    await expect(detail.getByRole('button', { name: /^Volver a agendar el / })).toHaveCount(0);

    // Quitan el bloqueo desde la agenda y vuelven enseguida, sin recargar: ahora sí se puede.
    await closeSheet(page);
    await push(`/${club.id}/hoy?fecha=${date}`);
    await page.getByRole('button', { name: /Lluvia/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Desbloquear' }).click();
    await page.getByRole('button', { name: 'Sí, desbloquear' }).click();
    await expect(page.getByText('Horario desbloqueado')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await push(rulesUrl);
    const again = await openRule();
    await again.getByRole('button', { name: /^Volver a agendar el / }).click();
    await expect(page.getByText(/^Agendado de nuevo el /)).toBeVisible();
    await expect(again.getByRole('button', { name: /^Volver a agendar el / })).toHaveCount(0);

    // Pasada a las 00:30 empieza al día siguiente, pero sigue siendo la misma fecha del turno fijo.
    const moved = await page.request.post(`${rules}/${id}/dates/${date}/move`, { data: { startMinute: 24 * 60 + 30 } });
    expect(moved.ok(), await moved.text()).toBe(true);
    await page.reload();
    const night = await openRule();
    await night.getByRole('button', { name: /^Saltear el / }).click();
    await night.getByRole('button', { name: 'Sí, saltear' }).click();
    await night.getByRole('button', { name: /^Volver a agendar el / }).click();
    await expect(night.getByText('Cambiado: va a las 00:30')).toBeVisible();
    expect((await page.request.post(`${rules}/${id}/end`)).ok()).toBe(true);
  });
});
