import { randomUUID } from 'node:crypto';
import {
  addDays,
  API,
  clubDate,
  clubInstant,
  expect,
  newPhone,
  seed,
  sheet,
  test,
  uniqueName,
  workDays,
} from './support';

test.describe('canchas y precios', () => {
  test('agrega una cancha, le cambia el precio, la web lo ofrece a ese precio y la borra', async ({ page }, info) => {
    const { club } = seed();
    // Tenis: ningún otro deporte de la prueba cae en esta cancha por asignación automática.
    const name = uniqueName('Tenis');
    await page.goto(`/${club.id}/club`);

    await page.getByRole('button', { name: 'Agregar cancha' }).click();
    let form = sheet(page, 'Nueva cancha');
    await form.getByLabel('Nombre').fill(name);
    await form.getByLabel('Deporte').selectOption({ label: 'Tenis' });
    await form.getByLabel('Precio del turno').fill('20.000');
    await form.getByRole('button', { name: 'Agregar cancha' }).click();
    await expect(page.getByText('Cancha agregada')).toBeVisible();
    await expect(page.getByRole('heading', { name })).toBeVisible();

    await page.getByRole('button', { name: `Editar ${name}` }).click();
    form = sheet(page, 'Editar cancha');
    await form.getByLabel('Precio del turno').fill('25.000');
    await form.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page.getByText('Cancha guardada')).toBeVisible();

    // Lo que ve el jugador: la disponibilidad pública no tiene caché.
    const date = clubDate(workDays(info));
    const r = await page.request.get(`${API}/public/clubs/${club.slug}/availability?date=${date}`);
    expect(r.ok()).toBe(true);
    const court = (await r.json()).courts.find((c: { name: string }) => c.name === name);
    expect(court?.slots.length).toBeGreaterThan(0);
    for (const s of court.slots) expect(s.price).toBe(25000);

    await page.getByRole('button', { name: `Editar ${name}` }).click();
    form = sheet(page, 'Editar cancha');
    const feeNote = 'Si tu cuota baja por este cambio, baja desde el mes que viene.';
    // La zona ya está antes del texto: si no, el lector de pantalla no lo anuncia.
    await expect(form.getByRole('status')).toHaveText('');
    await form.getByRole('checkbox', { name: /Destildala/ }).uncheck();
    await expect(form.getByText(feeNote)).toBeVisible();
    await form.getByRole('checkbox', { name: /Destildala/ }).check();
    await expect(form.getByText(feeNote)).toHaveCount(0);
    await form.getByRole('button', { name: 'Borrar cancha' }).click();
    const confirm = sheet(page, `¿Borrar ${name}?`);
    await expect(confirm.getByText(feeNote)).toBeVisible();
    await confirm.getByRole('button', { name: `Borrar ${name}` }).click();
    await expect(page.getByText(`Borraste ${name}`)).toBeVisible();
    await expect(page.getByRole('heading', { name })).toHaveCount(0);
  });

  test('al borrar una cancha con un turno fijo, ofrece un aviso por jugador que dice que se termina', async ({
    page,
  }, info) => {
    const { club } = seed();
    const courtId = randomUUID();
    const name = uniqueName('Tenis');
    const player = uniqueName('Fijo');
    const phone = newPhone();
    const date = clubDate(workDays(info));
    const api = `${API}/clubs/${club.id}`;
    const court = await page.request.post(`${api}/courts`, {
      data: {
        id: courtId,
        name,
        sportCode: 'tenis',
        slotMinutes: 60,
        schedule: [{ days: [0, 1, 2, 3, 4, 5, 6], startMinute: 480, endMinute: 1380, price: 20000 }],
      },
    });
    expect(court.ok()).toBe(true);
    const recurring = await page.request.post(`${api}/recurring-bookings`, {
      data: {
        id: randomUUID(),
        courtId,
        dayOfWeek: new Date(`${date}T12:00:00Z`).getUTCDay(),
        startMinute: 1260,
        customerName: player,
        customerPhone: phone,
        startsOn: date,
      },
    });
    expect(recurring.ok()).toBe(true);
    // Un turno suelto del mismo jugador, al día siguiente: va en el mismo mensaje.
    const loose = await page.request.post(`${api}/bookings`, {
      data: {
        courtId,
        startsAt: clubInstant(addDays(date, 1), '18:00'),
        endsAt: clubInstant(addDays(date, 1), '19:00'),
        kind: 'booking',
        customerName: player,
        customerPhone: phone,
      },
    });
    expect(loose.ok()).toBe(true);
    // Otro jugador, con un turno fijo que empieza en tres meses: no tiene fechas agendadas, pero hay que avisarle.
    const later = uniqueName('Futuro');
    const future = await page.request.post(`${api}/recurring-bookings`, {
      data: {
        id: randomUUID(),
        courtId,
        dayOfWeek: 3,
        startMinute: 600,
        weeksOfMonth: [1, 3],
        customerName: later,
        customerPhone: newPhone(),
        startsOn: addDays(date, 90),
      },
    });
    expect(future.ok()).toBe(true);

    await page.goto(`/${club.id}/club`);
    await page.getByRole('button', { name: `Editar ${name}` }).click();
    await sheet(page, 'Editar cancha').getByRole('button', { name: 'Borrar cancha' }).click();
    await sheet(page, `¿Borrar ${name}?`)
      .getByRole('button', { name: `Borrar ${name}` })
      .click();

    const notices = sheet(page, 'Avisá a los jugadores');
    await expect(notices.getByRole('listitem')).toHaveCount(2);
    await expect(notices.getByText(/^Turno fijo · .+ 21:00 · desde el /)).toHaveCount(1);
    const message = async (who: string) => {
      const href = await notices.getByRole('link', { name: `Avisar a ${who}` }).getAttribute('href');
      return new URL(href!).searchParams.get('text')!;
    };
    expect(await message(later)).toContain('tu turno fijo del 1º y 3º miércoles de cada mes a las 10:00');
    const text = await message(player);
    expect(text).toContain('Tuvimos que dar de baja tu turno fijo de los ');
    expect(text).toContain('También cancelamos tu turno del ');
  });

  test('si se corta la señal al borrar una cancha, al reintentar ofrece igual los avisos', async ({ page }, info) => {
    const { club } = seed();
    const courtId = randomUUID();
    const name = uniqueName('Tenis');
    const player = uniqueName('Suelto');
    const date = clubDate(workDays(info));
    const api = `${API}/clubs/${club.id}`;
    const court = await page.request.post(`${api}/courts`, {
      data: {
        id: courtId,
        name,
        sportCode: 'tenis',
        slotMinutes: 60,
        schedule: [{ days: [0, 1, 2, 3, 4, 5, 6], startMinute: 480, endMinute: 1380, price: 20000 }],
      },
    });
    expect(court.ok()).toBe(true);
    const booking = await page.request.post(`${api}/bookings`, {
      data: {
        courtId,
        startsAt: clubInstant(date, '18:00'),
        endsAt: clubInstant(date, '19:00'),
        kind: 'booking',
        customerName: player,
        customerPhone: newPhone(),
      },
    });
    expect(booking.ok()).toBe(true);

    // El primer DELETE llega a la API y borra la cancha, pero la respuesta se pierde. El reintento pasa de largo.
    let lost = false;
    await page.route(`${api}/courts/${courtId}`, async (route) => {
      if (route.request().method() !== 'DELETE' || lost) return route.continue();
      lost = true;
      expect((await route.fetch()).ok()).toBe(true);
      await route.abort();
    });

    await page.goto(`/${club.id}/club`);
    await page.getByRole('button', { name: `Editar ${name}` }).click();
    await sheet(page, 'Editar cancha').getByRole('button', { name: 'Borrar cancha' }).click();
    const confirm = sheet(page, `¿Borrar ${name}?`);
    await confirm.getByRole('button', { name: `Borrar ${name}` }).click();
    await expect(confirm.getByText(/No hay conexión/)).toBeVisible();
    await confirm.getByRole('button', { name: `Borrar ${name}` }).click();

    const notices = sheet(page, 'Avisá a los jugadores');
    await expect(notices.getByRole('link', { name: `Avisar a ${player}` })).toBeVisible();
    await expect(page.getByRole('heading', { name, includeHidden: true })).toHaveCount(0);
  });
});
