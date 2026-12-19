import { expect, test, type Page } from '@playwright/test';
import { clubDate, newPhone, openAgenda, seed, sheet, uniqueName, workDays } from './support';

/**
 * El turno llega a la API pero la respuesta no vuelve al panel (señal mala, la API tardó más de 10 s): el panel no sabe
 * si se guardó. Así se cargaba dos veces el mismo turno en canchas distintas.
 */
async function loseNextSaveResponse(page: Page) {
  const { club } = seed();
  const url = new RegExp(`/clubs/${club.id}/bookings$`);
  await page.route(url, async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    await route.fetch(); // La API lo recibe y lo guarda…
    await route.abort('timedout'); // …pero el panel nunca ve la respuesta.
    await page.unroute(url);
  });
}

async function fillNew(page: Page, name: string, court: string, hhmm: string) {
  await page.getByRole('button', { name: /^Nuevo/ }).click();
  const form = sheet(page, 'Nuevo turno');
  await form.getByLabel('Cliente').fill(name);
  await form.getByLabel('Celular').fill(newPhone());
  await form.getByLabel('Cancha').selectOption({ label: court });
  await pickTime(page, hhmm);
  return form;
}

const pickTime = (page: Page, hhmm: string) =>
  sheet(page, 'Nuevo turno')
    .getByRole('radiogroup', { name: 'Hora' })
    .getByRole('radio', { name: hhmm, exact: true })
    .click();

/** Horas que existen en las dos canchas del seed (turnos de 60 y de 90 min), distintas en cada reintento. */
const hourFor = (base: number, retry: number) => `${String(base + 3 * retry).padStart(2, '0')}:00`;

test.describe('turno guardado que no llegó a confirmarse', () => {
  test('"Reintentar" después del corte no lo carga dos veces', async ({ page }, info) => {
    const { courts } = seed();
    const name = uniqueName('Cliente Corte');
    await openAgenda(page, clubDate(workDays(info)));
    const form = await fillNew(page, name, courts[0].name, hourFor(3, info.retry));

    await loseNextSaveResponse(page);
    await form.getByRole('button', { name: 'Guardar turno' }).click();
    await expect(
      page.getByText(/^No hay conexión\. Tocá "Reintentar": si el turno ya se había guardado/),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Reintentar' }).click();
    await expect(page.getByText('Turno guardado')).toBeVisible();
    await expect(page.getByRole('button', { name: new RegExp(name, 'i') })).toHaveCount(1);
  });

  test('sin señal, cada "Reintentar" fallido vuelve a mostrar el aviso, hasta que entra', async ({ page }, info) => {
    const { club, courts } = seed();
    const name = uniqueName('Cliente Sin Senal');
    await openAgenda(page, clubDate(workDays(info)));
    const form = await fillNew(page, name, courts[0].name, hourFor(9, info.retry));

    // Corte instantáneo: el pedido ni sale del celular.
    const url = new RegExp(`/clubs/${club.id}/bookings$`);
    await page.route(url, (route) =>
      route.request().method() === 'POST' ? route.abort('internetdisconnected') : route.fallback(),
    );
    const retry = page.getByRole('button', { name: 'Reintentar' });
    await form.getByRole('button', { name: 'Guardar turno' }).click();
    await expect(retry).toBeVisible();
    await retry.click();
    await expect(retry).toBeVisible();

    await page.unroute(url);
    await retry.click();
    await expect(page.getByText('Turno guardado')).toBeVisible();
    await expect(retry).toHaveCount(0);
  });

  test('si después del corte cambia de cancha, avisa dónde quedó guardado y no carga otro', async ({ page }, info) => {
    const { courts } = seed();
    const name = uniqueName('Cliente Cambia');
    const hhmm = hourFor(6, info.retry);
    await openAgenda(page, clubDate(workDays(info)));
    const form = await fillNew(page, name, courts[0].name, hhmm);

    await loseNextSaveResponse(page);
    await form.getByRole('button', { name: 'Guardar turno' }).click();
    await expect(page.getByText(/No hay conexión/)).toBeVisible();

    // Cree que no se guardó y prueba en la otra cancha.
    await form.getByLabel('Cancha').selectOption({ label: courts[1].name });
    await pickTime(page, hhmm);
    await form.getByRole('button', { name: 'Guardar turno' }).click();

    await expect(
      page.getByText(new RegExp(`ya se había guardado en ${courts[0].name}, el \\d{2}/\\d{2} a las ${hhmm}`)),
    ).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('button', { name: new RegExp(name, 'i') })).toHaveCount(1);
  });

  test('si cierra la hoja después del corte y la vuelve a abrir, el borrador no carga otro', async ({ page }, info) => {
    const { courts } = seed();
    const name = uniqueName('Cliente Cierra');
    const hhmm = hourFor(12, info.retry);
    page.on('dialog', (d) => void d.accept());
    await openAgenda(page, clubDate(workDays(info)));
    const form = await fillNew(page, name, courts[0].name, hhmm);

    await loseNextSaveResponse(page);
    await form.getByRole('button', { name: 'Guardar turno' }).click();
    await expect(page.getByText(/No hay conexión/)).toBeVisible();

    // Cree que no se guardó: cierra, vuelve a abrir (el borrador repone el cliente) y prueba en la otra cancha.
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: /^Nuevo/ }).click();
    const again = sheet(page, 'Nuevo turno');
    await expect(again.getByLabel('Cliente')).toHaveValue(name);
    await again.getByLabel('Cancha').selectOption({ label: courts[1].name });
    await pickTime(page, hhmm);
    await again.getByRole('button', { name: 'Guardar turno' }).click();

    await expect(page.getByText(new RegExp(`ya se había guardado en ${courts[0].name}`))).toBeVisible();
    await expect(page.getByRole('button', { name: new RegExp(name, 'i') })).toHaveCount(1);
  });
});
