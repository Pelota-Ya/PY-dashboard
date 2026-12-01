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

/** "11 2345-6789" a partir de E.164 argentino (+5491123456789). */
export function formatPhone(e164: string): string {
  const local = e164.replace(/^\+549/, '');
  return local.length === 10 ? `${local.slice(0, 2)} ${local.slice(2, 6)}-${local.slice(6)}` : e164;
}
