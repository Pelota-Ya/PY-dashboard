import { expect, test } from '@playwright/test';
import { API, clubDate, seed, sheet, uniqueName, workDays } from './support';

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
    await sheet(page, 'Editar cancha').getByRole('button', { name: 'Borrar cancha' }).click();
    await sheet(page, `¿Borrar ${name}?`)
      .getByRole('button', { name: `Borrar ${name}` })
      .click();
    await expect(page.getByText(`Borraste ${name}`)).toBeVisible();
    await expect(page.getByRole('heading', { name })).toHaveCount(0);
  });
});
