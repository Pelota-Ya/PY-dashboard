const priceFmt = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });

/** $38.000 */
export function formatPrice(n: number): string {
  return priceFmt.format(n).replace(/\s/g, '');
}

/** 21:00 en la zona del club. */
export function formatTime(iso: string, tz: string): string {
  return new Intl.DateTimeFormat('es-AR', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(
    new Date(iso),
  );
}

/** Hora local (0–23) de un instante en la zona del club. */
export function localHour(iso: string, tz: string): number {
  return (
    Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hour12: false }).format(new Date(iso))) %
    24
  );
}

const WEEKDAYS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const WEEKDAYS_LONG = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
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

function parts(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { y, m, d, dow };
}

/** Para fechas de calendario (YYYY-MM-DD), sin zona. */
export function dayParts(date: string) {
  const { m, d, dow } = parts(date);
  return { weekday: WEEKDAYS[dow], day: d, month: m };
}

/** "mar 1/12" */
export function formatDayShort(date: string): string {
  const { weekday, day, month } = dayParts(date);
  return `${weekday} ${day}/${month}`;
}

/** "martes 1 de diciembre" */
export function formatDayLong(date: string): string {
  const { m, d, dow } = parts(date);
  return `${WEEKDAYS_LONG[dow]} ${d} de ${MONTHS[m - 1]}`;
}

/** "17 feb 2027" */
export function formatDateMedium(date: string): string {
  const { y, m, d } = parts(date);
  return `${d} ${MONTHS[m - 1].slice(0, 3)} ${y}`;
}

/** Fecha local YYYY-MM-DD de un instante en la zona del club. */
export function localDate(iso: string, tz: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    new Date(iso),
  );
}

export function addDays(date: string, n: number): string {
  const { y, m, d } = parts(date);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** "60 min", "90 min" (como en los diseños). */
export function formatDuration(minutes: number): string {
  return `${minutes} min`;
}

/** Minutos locales (desde 00:00) de un instante; para posicionar en la agenda. Pasada la medianoche suma 1440. */
export function minutesInDay(iso: string, day: string, tz: string): number {
  const [h, m] = formatTime(iso, tz).split(':').map(Number);
  return h * 60 + m + (localDate(iso, tz) > day ? 1440 : 0);
}

/** Características de 3 dígitos (ENACOM). 11 es la única de 2; el resto, de 4 (2477 Pergamino, 2954 Santa Rosa…). */
const AREA_3 = new Set(
  '220 221 223 230 236 237 249 260 261 263 264 266 280 291 294 297 298 299 336 341 342 343 345 348 351 353 358 362 364 370 376 379 380 381 383 385 387 388'.split(
    ' ',
  ),
);

/**
 * Celular argentino en E.164 como se escribe acá: "11 2345-6789", "221 512-3456", "2477 12-3456".
 * Cualquier otro número queda tal cual.
 */
export function formatPhone(e164: string): string {
  const local = e164.replace(/^\+549/, '');
  if (local.length !== 10 || local === e164) return e164;
  const area = local.startsWith('11') ? 2 : AREA_3.has(local.slice(0, 3)) ? 3 : 4;
  const rest = local.slice(area);
  return `${local.slice(0, area)} ${rest.slice(0, rest.length - 4)}-${rest.slice(-4)}`;
}
