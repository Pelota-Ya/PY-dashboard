import type { Page, TestInfo } from '@playwright/test';
import { API, clubDate, clubInstant, expect, newPhone, openAgenda, seed, test, uniqueName } from './support';

const nextDay = (date: string) => new Date(Date.parse(date) + 86_400_000).toISOString().slice(0, 10);
const day = (info: TestInfo) => clubDate(90 + (info.project.name === 'desktop' ? 2 : 0) + 4 * info.retry);

/** Entra una reserva por afuera de esta pantalla (otro dispositivo). */
async function book(page: Page, date: string, time: [string, string], name: string) {
  const { club, courts } = seed();
  const r = await page.request.post(`${API}/clubs/${club.id}/bookings`, {
    data: {
      kind: 'booking',
      courtId: courts[0].id,
      startsAt: clubInstant(date, time[0]),
      endsAt: clubInstant(date, time[1]),
      customerName: name,
      customerPhone: newPhone(),
    },
  });
  expect(r.status(), await r.text()).toBe(201);
}

/** Los pedidos a la API desde que se llama, como "GET version 304". Por CDP: Playwright informa 200 aunque por la red viaje un 304. */
async function record(page: Page) {
  const base = `${API}/clubs/${seed().club.id}/`;
  const calls: string[] = [];
  const pending = new Map<string, string>();
  await page.waitForLoadState('networkidle');
  const cdp = await page.context().newCDPSession(page);
  cdp.on('Network.requestWillBeSent', ({ requestId, request }) => {
    if (request.url.startsWith(base))
      pending.set(requestId, `${request.method} ${request.url.slice(base.length).split('?')[0]}`);
  });
  cdp.on('Network.responseReceivedExtraInfo', ({ requestId, statusCode }) => {
    const call = pending.get(requestId);
    if (call) calls.push(`${call} ${statusCode}`);
  });
  await cdp.send('Network.enable');
  return calls;
}

test('quieto, el panel pregunta solo si cambió algo; cuando cambia, se actualiza solo', async ({ page }, info) => {
  const date = day(info);
  const name = uniqueName('Quieto');
  await page.clock.install();
  await openAgenda(page, date);
  await page.clock.runFor(30_000); // La primera vuelta confirma lo que se cargó al abrir.
  const calls = await record(page);

  for (let i = 1; i <= 3; i++) {
    await page.clock.runFor(30_000);
    await expect.poll(() => calls.length).toBe(i);
  }
  await page.waitForLoadState('networkidle');
  expect(calls).toEqual(Array(3).fill('GET version 304'));

  await book(page, date, ['15:00', '16:00'], name);
  await expect(page.getByText(name)).toHaveCount(0);
  await page.clock.runFor(30_000);
  await expect(page.getByText(name).first()).toBeVisible();
});

test('una reserva que entra mientras se carga la agenda aparece en la vuelta siguiente', async ({ page }, info) => {
  const { club } = seed();
  const date = day(info);
  const names = [uniqueName('Abriendo'), uniqueName('Cambiando')];
  let held: { ready: Promise<void>; release: () => void };
  /** La próxima agenda se lee ya, pero llega recién con `release`. */
  const holdAgenda = async () => {
    let ready!: () => void;
    let release!: () => void;
    const released = new Promise<void>((r) => (release = r));
    held = { ready: new Promise<void>((r) => (ready = r)), release };
    await page.route(
      `${API}/clubs/${club.id}/agenda?*`,
      async (route) => {
        const response = await route.fetch();
        ready();
        await released;
        await route.fulfill({ response }).catch(() => undefined); // El panel la puede haber cancelado.
      },
      { times: 1 },
    );
  };
  const version = `${API}/clubs/${club.id}/version`;
  await page.clock.install();

  // Al abrir: la agenda se lee antes de la reserva y la versión, después.
  await holdAgenda();
  let booked!: () => void;
  const afterBooking = new Promise<void>((r) => (booked = r));
  await page.route(version, async (route) => {
    await afterBooking;
    await route.continue();
  });
  const opening = openAgenda(page, date);
  await held!.ready;
  await book(page, date, ['17:00', '18:00'], names[0]);
  const firstVersion = page.waitForResponse(version);
  booked();
  await firstVersion;
  held!.release();
  await opening;
  await page.waitForLoadState('networkidle');
  await page.clock.runFor(30_000);
  await expect(page.getByText(names[0]).first()).toBeVisible();

  // Al cambiar de día: la versión nueva llega con la agenda de ese día en camino.
  await page.unroute(version);
  await page.waitForLoadState('networkidle');
  await holdAgenda();
  await page.getByRole('button', { name: 'Día siguiente' }).click();
  await held!.ready;
  await book(page, nextDay(date), ['17:00', '18:00'], names[1]);
  const nextVersion = page.waitForResponse(version);
  await page.clock.runFor(30_000);
  await nextVersion;
  held!.release();
  await page.waitForLoadState('networkidle');
  await page.clock.runFor(30_000);
  await expect(page.getByText(names[1]).first()).toBeVisible();
});

test('si no se puede preguntar, pide los datos igual, y lo que falló se recupera solo', async ({ page }, info) => {
  await page.clock.install();
  await openAgenda(page, day(info));
  await page.waitForLoadState('networkidle');

  await page.route(`${API}/clubs/**`, (route) => route.abort());
  await page.clock.runFor(35_000);
  await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();

  await page.unroute(`${API}/clubs/**`);
  await page.clock.runFor(35_000);
  await expect(page.getByRole('button', { name: 'Reintentar' })).toHaveCount(0);
});
