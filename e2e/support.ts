import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, request, test as base, type APIRequestContext, type Page, type TestInfo } from '@playwright/test';

export const STATE_FILE = resolve(__dirname, '.state.json');
export const API = 'http://localhost:3001';
const TZ = 'America/Argentina/Buenos_Aires';

/**
 * `test` con una IP propia por prueba e intento, como si cada una fuera otro encargado. La API permite 120 pedidos por
 * minuto a cada endpoint por IP, y en CI las pruebas abren tantas pantallas seguidas que juntas lo pasan (429). Solo
 * vale con `TRUST_PROXY_HOPS: 1`, como en CI: en local la API ignora esta cabecera.
 */
export const test = base.extend({
  extraHTTPHeaders: async ({}, provide, info) => {
    const [a, b, c] = createHash('sha256').update(`${info.testId}#${info.retry}`).digest();
    await provide({ 'X-Forwarded-For': `10.${a}.${b}.${c}` });
  },
});
export { expect };

/** Lo que crea `npm run seed:e2e` en la API: club, canchas y credenciales de esta corrida. */
export type E2EState = {
  club: { id: string; slug: string; name: string };
  courts: { id: string; name: string }[];
  owner: { email: string; password: string };
  /** Cliente con 2 faltazos recientes. */
  strikesCustomer: { name: string };
  /** Cliente con dos turnos de días anteriores sin cobrar: $30.000 en Cancha 1 y $24.000 en Pádel 1. */
  debtCustomer: { name: string };
};
export const seed = (): E2EState => JSON.parse(readFileSync(STATE_FILE, 'utf8'));

/** Fecha del club (YYYY-MM-DD) dentro de `days` días. */
export function clubDate(days: number) {
  return new Date(Date.now() + days * 86_400_000).toLocaleDateString('en-CA', { timeZone: TZ });
}

/** Suma días a una fecha YYYY-MM-DD (sin pasar por "ahora": la misma prueba no cambia de día a medianoche). */
export function addDays(date: string, days: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Día de trabajo de cada proyecto (celular, compu): corren contra el mismo club y no se tienen que pisar los
 * horarios. Lejos de hoy para no chocar con "muy encima" ni con el cambio de día.
 */
export const workDays = (info: TestInfo) => (info.project.name === 'desktop' ? 4 : 2);

/** Celular argentino que ninguna otra prueba usó. */
export function newPhone() {
  const n = String(Math.floor(Math.random() * 1e7)).padStart(7, '0');
  return `11 4${n.slice(0, 3)}-${n.slice(3)}`;
}

/** Nombre único por corrida: la agenda y Clientes se buscan por nombre. Solo letras: el campo no acepta números. */
export const uniqueName = (base: string) =>
  `${base} ${Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPRSTUVWXYZ'[Math.floor(Math.random() * 23)]).join('')}`;

/** La hoja (sheet) abierta: el panel abre los formularios en una, con su título. */
export const sheet = (page: Page, title: string) => page.getByRole('dialog', { name: title });

/**
 * Cierra la hoja abierta con Esc y espera a que saque su entrada del historial. La hoja vuelve atrás en un
 * setTimeout después de cerrarse: si el test navega antes, ese "atrás" lo devuelve a la pantalla anterior.
 */
export async function closeSheet(page: Page) {
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.waitForFunction(() => typeof window.history.state?.pySheet !== 'number');
}

export async function openAgenda(page: Page, date: string) {
  const { club } = seed();
  const url = `/${club.id}/hoy?fecha=${date}`;
  // Si la pantalla anterior todavía estaba cambiando su propia URL (router.replace), el navegador corta esta
  // navegación con ERR_ABORTED: se vuelve a pedir una vez.
  await page.goto(url).catch(async (e: Error) => {
    if (!e.message.includes('ERR_ABORTED')) throw e;
    await page.goto(url);
  });
  await expect(page.getByRole('button', { name: /^Nuevo/ })).toBeVisible();
}

/** Instante (ISO) de una hora del club en una fecha. Argentina no tiene horario de verano. */
export const clubInstant = (date: string, hhmm: string) => new Date(`${date}T${hhmm}:00-03:00`).toISOString();

/** Email único de la corrida, en el dominio que el seed reconoce como de prueba. */
export const uniqueEmail = (base: string) => `${base}-${Date.now().toString(36)}@e2e.pelotaya.com.ar`;

/**
 * Reserva por la web, como la haría un jugador (la API pública), para probar lo que ve el club. En un contexto sin
 * sesión. El captcha de CI usa las claves de prueba de Cloudflare, que aceptan cualquier token. Ojo: la API permite
 * 5 reservas web por minuto desde una misma IP.
 */
export async function webBooking(input: { courtId: string; date: string; time: string; name: string; phone: string }) {
  const api: APIRequestContext = await request.newContext({ baseURL: API });
  try {
    const r = await api.post(`/public/clubs/${seed().club.slug}/bookings`, {
      data: {
        courtId: input.courtId,
        startsAt: clubInstant(input.date, input.time),
        name: input.name,
        phone: input.phone,
        turnstileToken: 'XXXX.DUMMY.TOKEN.XXXX',
      },
    });
    return { status: r.status(), body: await r.json() };
  } finally {
    await api.dispose();
  }
}
