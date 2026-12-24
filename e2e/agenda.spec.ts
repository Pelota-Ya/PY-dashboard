import type { Page } from '@playwright/test';
import {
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

    // El turno cancelado dice quién lo canceló y cuándo.
    await closeSheet(page);
    await page.getByRole('button', { name: /^Ver canceladas/ }).click();
    await page.getByRole('button', { name: new RegExp(name, 'i') }).click();
    await expect(sheet(page, name).getByText(/^Dueña E2E, (hoy|ayer) a las \d{2}:\d{2}$/)).toBeVisible();
  });

  test('si el horario se ocupa mientras carga el turno, el error de Hora se anuncia', async ({ page }, info) => {
    const { club, courts } = seed();
    const date = clubDate(workDays(info));
    const hhmm = hourFor(16, info.retry);
    await openAgenda(page, date);

    const form = await openNew(page, 'Turno');
    await form.getByLabel('Cliente').fill(uniqueName('Cliente Tarde'));
    await form.getByLabel('Celular').fill(newPhone());
    await form.getByLabel('Cancha').selectOption({ label: courts[0].name });
    await pickTime(form, hhmm);

    // Otro encargado lo toma justo antes (por la API: solo prepara el escenario).
    const [h] = hhmm.split(':').map(Number);
    const taken = await page.request.post(`${API}/clubs/${club.id}/bookings`, {
      data: {
        kind: 'booking',
        courtId: courts[0].id,
        startsAt: clubInstant(date, hhmm),
        endsAt: clubInstant(date, `${String(h + 1).padStart(2, '0')}:00`),
        customerName: uniqueName('Cliente Primero'),
        customerPhone: newPhone(),
      },
    });
    expect(taken.status(), await taken.text()).toBe(201);
    await form.getByRole('button', { name: 'Guardar turno' }).click();

    // role="alert": el lector de pantalla lo lee al aparecer; y queda como descripción del campo Hora.
    const message = 'Ese horario se pisa con otro turno o bloqueo.';
    await expect(form.getByRole('alert').filter({ hasText: message })).toBeVisible();
    await expect(form.getByRole('radiogroup', { name: 'Hora' })).toHaveAccessibleDescription(message);
  });

  test('si el celular ya es de un cliente, completa el nombre o avisa de quién es', async ({ page }, info) => {
    const { club, courts } = seed();
    const date = clubDate(workDays(info));
    const known = uniqueName('Cliente Conocido');
    const phone = newPhone();
    // Ya vino antes (turno cargado por la API: solo prepara el escenario).
    const first = await page.request.post(`${API}/clubs/${club.id}/bookings`, {
      data: {
        kind: 'booking',
        courtId: courts[0].id,
        startsAt: clubInstant(date, hourFor(17, info.retry)),
        endsAt: clubInstant(
          date,
          hourFor(17, info.retry).replace(/^\d+/, (h) => String(Number(h) + 1).padStart(2, '0')),
        ),
        customerName: known,
        customerPhone: phone,
      },
    });
    expect(first.status(), await first.text()).toBe(201);
    await openAgenda(page, date);

    // Sin nombre escrito: lo completa.
    const form = await openNew(page, 'Turno');
    await form.getByLabel('Celular').fill(phone);
    await expect(form.getByLabel('Cliente')).toHaveValue(known);
    await expect(form.getByRole('status').filter({ hasText: 'Ya es cliente del club' })).toBeVisible();

    // Con otro nombre: avisa de quién es el celular y deja usar el del cliente.
    await form.getByLabel('Cliente').fill('Otro Nombre');
    const notice = form.getByRole('status').filter({ hasText: `Este celular es de ${known}` });
    await expect(notice).toBeVisible();
    await notice.getByRole('button', { name: `Usar ${known}` }).click();
    await expect(form.getByLabel('Cliente')).toHaveValue(known);
    await expect(notice).toHaveCount(0);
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

  test('en la compu se ven todas las canchas lado a lado y un hueco abre Nuevo con cancha y hora', async ({
    page,
    isMobile,
    viewport,
  }, info) => {
    const { courts } = seed();
    await openAgenda(page, clubDate(workDays(info)));
    const grid = page.getByRole('region', { name: 'Canchas del día' });
    // En el celular sigue la lista, con su filtro por cancha.
    if (isMobile || viewport!.width < 768) {
      await expect(page.getByRole('button', { name: 'Todas' })).toBeVisible();
      await expect(grid).toHaveCount(0);
      return;
    }

    for (const c of courts) await expect(grid.getByRole('heading', { name: c.name })).toBeInViewport();
    const hour = ['12:00', '13:30', '15:00'][info.retry]; // pádel: turnos de 90 minutos
    const free = grid.getByRole('button', { name: `Cargar turno en ${courts[1].name} a las ${hour}` });
    await free.click();

    const form = sheet(page, 'Nuevo turno');
    await expect(form.getByLabel('Cancha').locator('option:checked')).toHaveText(courts[1].name);
    await expect(form.getByRole('radio', { name: hour, exact: true })).toBeChecked();
    const name = uniqueName('Cliente Grilla');
    await form.getByLabel('Cliente').fill(name);
    await form.getByLabel('Celular').fill(newPhone());
    await form.getByRole('button', { name: 'Guardar turno' }).click();

    await grid.getByRole('button', { name: new RegExp(`${name}.*${courts[1].name} de ${hour}`, 'i') }).click();
    await expect(free).toHaveCount(0);
    const detail = sheet(page, name);
    await detail.getByRole('button', { name: 'Cancelar turno' }).click();
    await detail.getByRole('button', { name: 'Sí, cancelar' }).click();
    await expect(free).toBeVisible();

    // Al ocultar las canceladas, la grilla vuelve a ocupar toda la pantalla.
    await page.reload();
    await expect(free).toBeVisible();
    const height = () => grid.evaluate((el) => el.clientHeight);
    const full = await height();
    await page.getByRole('button', { name: /^Ver canceladas/ }).click();
    await expect.poll(height).toBeLessThan(full);
    await page.getByRole('button', { name: 'Ocultar canceladas' }).click();
    await expect.poll(height).toBe(full);

    // Con la ventana baja y scrolleada hasta el fondo, los nombres de las canchas siguen a la vista.
    await page.setViewportSize({ width: 1280, height: 500 });
    await grid.evaluate((el) => el.scrollTo(0, el.scrollHeight));
    for (const c of courts) await expect(grid.getByRole('heading', { name: c.name })).toBeInViewport({ ratio: 1 });
  });

  test('si el club no carga, lo dice y deja reintentar; "sin acceso" queda para cuando no hay permiso', async ({
    page,
  }) => {
    const { club } = seed();
    let status = 500;
    await page.route(
      (url) => url.port === '3001' && url.pathname.endsWith(`/clubs/${club.id}`),
      (route) =>
        status === 200
          ? route.continue()
          : route.fulfill({
              status,
              headers: {
                'access-control-allow-origin': 'http://localhost:3002',
                'access-control-allow-credentials': 'true',
              },
              json: { statusCode: status, code: 'TEST', message: 'Algo salió mal.' },
            }),
    );
    await page.goto(`/${club.id}/hoy`);
    await expect(page.getByRole('heading', { name: 'No pudimos cargar el club' })).toBeVisible();
    status = 200;
    await page.getByRole('button', { name: 'Reintentar' }).click();
    await expect(page.getByRole('button', { name: /^Nuevo/ })).toBeVisible();

    status = 403;
    await page.reload();
    await expect(page.getByRole('heading', { name: 'No tenés acceso a este club' })).toBeVisible();
  });

  test('una fecha que no existe en la URL abre hoy', async ({ page }) => {
    await openAgenda(page, clubDate(0));
    const today = await page.getByRole('heading', { level: 1 }).innerText();
    await openAgenda(page, '2027-02-31');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(today);
    await expect(page.getByText('La fecha no es válida')).toHaveCount(0);
  });
});
