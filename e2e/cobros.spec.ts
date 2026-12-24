import type { Page } from '@playwright/test';
import { clubDate, expect, openAgenda, seed, sheet, test } from './support';

const openPending = async (page: Page) => {
  await openAgenda(page, clubDate(0));
  // En el celular es una solapa; en la compu, un botón con el total arriba de la grilla.
  await page
    .getByRole('button', { name: /^Por cobrar/ })
    .filter({ visible: true })
    .click();
  await expect(page.getByRole('region', { name: 'Días anteriores' })).toBeVisible();
};

// Cada tamaño cobra uno de los dos turnos que deben en el seed: celular el de Cancha 1 ($30.000, 10 jugadores),
// compu el de Pádel 1 ($24.000, 4 jugadores). Lo deja como estaba, para que se pueda reintentar.
test('cobra a la mitad de los jugadores, lo deshace y lo deja pendiente', async ({ page }, info) => {
  const mobile = info.project.name === 'mobile';
  const { courts, debtCustomer } = seed();
  const court = courts[mobile ? 0 : 1].name;
  await openPending(page);
  const pending = mobile ? page.getByRole('main') : sheet(page, 'Por cobrar');

  // Si el turno no es el que viene abierto, se elige.
  const row = pending.getByRole('button', { name: new RegExp(`${debtCustomer.name}.*${court}`) });
  if (await row.count()) await row.click();
  await expect(pending.getByText(mobile ? /Cancha 1 · .* · 10 jugadores/ : /Pádel 1 · .* · 4 jugadores/)).toBeVisible();

  if (mobile) for (let i = 0; i < 5; i++) await pending.getByRole('button', { name: 'Un jugador menos' }).click();
  else await pending.getByRole('button', { name: '2 jugadores', exact: true }).click();
  await expect(pending.getByText(mobile ? 'Pagaron 5 de 10' : 'Pagaron 2 de 4')).toBeVisible();
  await pending.getByRole('button', { name: 'Efectivo' }).click();

  await expect(
    page.getByText(mobile ? /^Anotado: 5 jugadores, \$\s?15\.000/ : /^Anotado: 2 jugadores, \$\s?12\.000/),
  ).toBeVisible();
  await expect(pending.getByText(mobile ? 'Pagan 5 de los 5 que faltan' : 'Pagan 2 de los 2 que faltan')).toBeVisible();

  const undo = page.getByRole('button', { name: 'Deshacer' });
  expect((await undo.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await undo.click();
  await expect(pending.getByText(mobile ? 'Pagaron 10 de 10' : 'Pagaron 4 de 4')).toBeVisible();
});

test('un nombre largo no ensancha la pantalla', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'El desborde era del celular.');
  await page.route('**/payments/pending*', async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    for (const b of json.earlier.items) b.customer.name = 'Los del laburo de los martes Fernandez de la Cruz y Asoc';
    await route.fulfill({ response, json });
  });
  await page.setViewportSize({ width: 320, height: 640 });
  await openPending(page);
  await expect(page.getByText(/^Los del laburo/).last()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('la campana avisa lo que falta cobrar y lleva a la lista', async ({ page }) => {
  await openAgenda(page, clubDate(0));
  await page
    .getByRole('button', { name: /^Notificaciones/ })
    .filter({ visible: true })
    .click();
  await page.getByRole('link', { name: /^Cobros pendientes: .*días anteriores/ }).click();
  await expect(page).toHaveURL(/cobros=1/);
  await expect(page.getByRole('region', { name: 'Días anteriores' })).toBeVisible();
});

test('en la compu, al cerrar "Por cobrar" el "Atrás" no la vuelve a abrir', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'En el celular es una solapa, no una ventana.');
  await openPending(page);
  const dialog = sheet(page, 'Por cobrar');
  await dialog.getByRole('button', { name: 'Cerrar' }).click();
  await expect(dialog).toBeHidden();
  await expect(page).not.toHaveURL(/cobros=/);
  await page.goBack();
  await expect(page).not.toHaveURL(/cobros=/);
  await expect(dialog).toBeHidden();
});

test('si otro encargado ya anotó un pago, no se cobra dos veces', async ({ page }, info) => {
  const mobile = info.project.name === 'mobile';
  const { debtCustomer } = seed();
  await openAgenda(page, clubDate(mobile ? -1 : -2));
  await page
    .getByRole('button', { name: new RegExp(debtCustomer.name) })
    .filter({ visible: true })
    .first()
    .click();
  const payment = page.getByRole('dialog').getByRole('region', { name: 'Cobro' });
  await payment.getByRole('button', { name: 'Cobrar lo que falta' }).click();
  // Lo que la pantalla creía pagado quedó viejo.
  await page.route('**/payments', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await route.continue({ postData: JSON.stringify({ ...route.request().postDataJSON(), expectedPaid: 1 }) });
  });
  await payment.getByRole('button', { name: 'Efectivo' }).click();
  await expect(page.getByText('Cambió lo pagado de este turno. Fijate cuánto falta.')).toBeVisible();
  await expect(payment.getByText(mobile ? /^Faltan \$\s?30\.000$/ : /^Faltan \$\s?24\.000$/)).toBeVisible();
});

test('en el detalle, anota otro monto y lo anula', async ({ page }, info) => {
  const mobile = info.project.name === 'mobile';
  const { debtCustomer } = seed();
  await openAgenda(page, clubDate(mobile ? -1 : -2));
  await page
    .getByRole('button', { name: new RegExp(debtCustomer.name) })
    .filter({ visible: true })
    .first()
    .click();
  const payment = page.getByRole('dialog').getByRole('region', { name: 'Cobro' });
  await payment.getByRole('button', { name: 'Cobrar lo que falta' }).click();
  await payment.getByRole('button', { name: 'Anotar otro monto' }).click();
  await payment.getByLabel('¿Cuánto te dieron?').fill('10.000');
  await payment.getByRole('button', { name: 'Transferencia' }).click();

  await expect(payment.getByText(/^\$\s?10\.000 · Transferencia$/)).toBeVisible();
  await payment.getByRole('button', { name: /^Anular el pago de/ }).click();
  await payment.getByRole('button', { name: 'Sí, anular' }).click();
  await expect(payment.getByText(/^Anulado/).last()).toBeVisible();
  await expect(payment.getByText(mobile ? /^Faltan \$\s?30\.000$/ : /^Faltan \$\s?24\.000$/)).toBeVisible();
});
