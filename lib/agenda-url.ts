import { addDays } from '@/lib/format';
import { addMonths, monthOf } from '@/lib/month';

/** Las vistas de la Agenda. Sin `vista` en la URL es el Día, como siempre. */
export type AgendaRange = 'dia' | 'semana' | 'mes';

/** Lo mismo que acepta la API en `/agenda/week` (días) y `/agenda/month` (meses enteros). */
export const MAX_DAYS_AWAY = 366;
export const MAX_MONTHS_AWAY = 12;

const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export function readRange(vista: string | null): AgendaRange {
  return vista === 'semana' || vista === 'mes' ? vista : 'dia';
}

/** Si la API deja pedir esa fecha (un año para atrás y uno para adelante desde hoy). */
export function withinReach(date: string, today: string): boolean {
  return date >= addDays(today, -MAX_DAYS_AWAY) && date <= addDays(today, MAX_DAYS_AWAY);
}

/** Lo mismo para el mes de esa fecha: 12 meses para cada lado, sea el día que sea. */
function monthWithinReach(date: string, today: string): boolean {
  const month = monthOf(date);
  const current = monthOf(today);
  return month >= addMonths(current, -MAX_MONTHS_AWAY) && month <= addMonths(current, MAX_MONTHS_AWAY);
}

/** La `fecha` de la URL, o `null` si falta o no existe ("2026-02-31" pasa la expresión pero no existe). */
export function readDate(fecha: string | null): string | null {
  return fecha && DATE.test(fecha) && addDays(fecha, 0) === fecha ? fecha : null;
}

/** La fecha de la URL de la Semana o el Mes: si no existe o la API no la deja pedir, hoy. */
export function readRangeDate(fecha: string | null, today: string, range: Exclude<AgendaRange, 'dia'>): string {
  const date = readDate(fecha);
  if (!date) return today;
  return (range === 'mes' ? monthWithinReach : withinReach)(date, today) ? date : today;
}

/** El lunes de la semana de una fecha (la semana del panel arranca el lunes). */
export function mondayOf(date: string): string {
  const dow = new Date(`${date}T12:00:00Z`).getUTCDay();
  return addDays(date, -((dow + 6) % 7));
}

/** Las 7 fechas de la semana que empieza en `monday`. */
export function weekDates(monday: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/**
 * La fecha a la que llevan las flechas: un día, una semana o un mes. En el Mes queda en el día 1, así "31 de enero + 1
 * mes" no se pasa a marzo. `null` si la API ya no deja pedir la de destino.
 */
export function stepRange(range: AgendaRange, date: string, dir: 1 | -1, today: string): string | null {
  const next =
    range === 'mes'
      ? `${addMonths(monthOf(date), dir)}-01`
      : addDays(range === 'semana' ? mondayOf(date) : date, range === 'semana' ? 7 * dir : dir);
  if (range === 'dia') return next;
  // Una semana sirve si alguno de sus días se puede pedir (la API mira la fecha pedida, no el lunes).
  const reachable =
    range === 'semana' ? weekDates(next).some((d) => withinReach(d, today)) : monthWithinReach(next, today);
  if (!reachable) return null;
  return range === 'semana' && !withinReach(next, today) ? addDays(today, -MAX_DAYS_AWAY) : next;
}

/**
 * El link de una vista: `?vista=semana&fecha=2026-12-09&cancha=…`. El Día va sin `vista` (es como lo abre siempre), y
 * el Día de hoy, sin nada: así de madrugada sigue abriendo en ayer mientras queden turnos de la noche en juego. La
 * cancha de la Semana sigue en el Mes, así al volver a la Semana no hay que elegirla de nuevo.
 */
export function agendaHref(
  pathname: string,
  range: AgendaRange,
  date: string,
  today: string,
  court?: string | null,
): string {
  if (range === 'dia' && date === today) return pathname;
  const q = new URLSearchParams();
  if (range !== 'dia') q.set('vista', range);
  q.set('fecha', date);
  if (range !== 'dia' && court) q.set('cancha', court);
  return `${pathname}?${q.toString()}`;
}
