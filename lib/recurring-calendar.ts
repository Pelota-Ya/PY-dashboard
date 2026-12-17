import { addDays, localDate, minutesInDay } from '@/lib/format';
import { weekOfMonth } from '@/lib/recurring';
import type { RecurringBooking, RecurringUpcoming } from '@/lib/types/panel';

/** Hasta cuántos meses adelante se navega (la API saltea fechas de hasta un año). */
export const MAX_MONTHS_AHEAD = 12;
/** Hasta cuántos días adelante se navega en la Lista (lo mismo que el Calendario: un año). */
export const MAX_DAYS_AHEAD = 366;

/**
 * Estado de un turno fijo en una fecha:
 * - `booked` / `skipped` / `blocked` (la tapa un bloqueo) / `conflict`: lo que dice la API de esa fecha;
 * - `future`: le toca, pero todavía no está agendada (más de 4 semanas): el job la agenda sola;
 * - `past`: le tocaba y ya empezó o pasó.
 */
export type DateStatus = 'booked' | 'skipped' | 'blocked' | 'conflict' | 'future' | 'past';

export interface DayEntry {
  rule: RecurringBooking;
  status: DateStatus;
  upcoming: RecurringUpcoming | null;
}

export interface CalendarDay {
  date: string;
  day: number;
  isPast: boolean;
  /** Turnos fijos a los que les toca esa fecha, por hora. */
  entries: DayEntry[];
}

/** "2026-12" → número de días del mes y día de la semana del 1 (0 = domingo). */
function monthShape(month: string) {
  const [y, m] = month.split('-').map(Number);
  return { days: new Date(Date.UTC(y, m, 0)).getUTCDate(), firstDow: new Date(Date.UTC(y, m - 1, 1)).getUTCDay() };
}

/** Mes siguiente o anterior: "2026-12" + 1 → "2027-01". */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** "diciembre de 2026" */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, 1)),
  );
}

/** El mes de una fecha "YYYY-MM-DD". */
export const monthOf = (date: string) => date.slice(0, 7);

/** Si ya se llegó al último mes navegable desde hoy. */
export const isLastMonth = (month: string, today: string) => month >= addMonths(monthOf(today), MAX_MONTHS_AHEAD);

/** Un "YYYY-MM" válido dentro de lo navegable; si no, el mes de hoy. */
export function clampMonth(month: string | null, today: string): string {
  const current = monthOf(today);
  if (!month || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month < current) return current;
  return isLastMonth(month, today) ? addMonths(current, MAX_MONTHS_AHEAD) : month;
}

/** Fechas "YYYY-MM-DD" de cada turno fijo, para buscar su estado de un día sin recorrer `upcoming` cada vez. */
function upcomingByDate(rules: RecurringBooking[], tz: string) {
  return new Map(rules.map((r) => [r.id, new Map(r.upcoming.map((u) => [localDate(u.startsAt, tz), u]))]));
}

/** Los turnos fijos que tocan esa fecha, por hora y cancha, con su estado. */
function entriesOn(
  sorted: RecurringBooking[],
  byRule: ReturnType<typeof upcomingByDate>,
  date: string,
  today: string,
  tz: string,
): DayEntry[] {
  const dow = new Date(`${date}T12:00:00Z`).getUTCDay();
  return sorted
    .filter(
      (r) =>
        (r.dayOfWeek === dow &&
          r.weeksOfMonth.includes(weekOfMonth(date)) &&
          date >= r.startsOn &&
          (!r.endsOn || date <= r.endsOn)) ||
        // Una fecha cambiada a mano sigue en pie aunque ese día ya no le toque (después cambió el día del turno fijo).
        byRule.get(r.id)?.get(date)?.moved,
    )
    .map((rule): DayEntry => {
      const upcoming = byRule.get(rule.id)?.get(date) ?? null;
      // Hoy sin fecha en `upcoming`: ya empezó (la API solo manda las que todavía no empezaron).
      const status = upcoming ? upcoming.status : date <= today ? 'past' : 'future';
      return { rule, status, upcoming };
    })
    .sort((a, b) => startOf(a, tz) - startOf(b, tz));
}

/** La hora de esa fecha: la cambiada a mano, si la cambiaron. */
const startOf = ({ rule, upcoming: u }: DayEntry, tz: string) =>
  u?.moved ? minutesInDay(u.startsAt, u.date, tz) : rule.startMinute;

const byTime = (rules: RecurringBooking[]) =>
  [...rules].sort((a, b) => a.startMinute - b.startMinute || a.courtName.localeCompare(b.courtName));

/**
 * Los turnos fijos de una fecha y su estado. El estado sale de `upcoming` (lo que la API ya agendó, salteó o no pudo
 * agendar); lo que no está ahí y es futuro se agenda solo más adelante.
 */
export function dayEntries(rules: RecurringBooking[], date: string, today: string, tz: string): DayEntry[] {
  return entriesOn(byTime(rules), upcomingByDate(rules, tz), date, today, tz);
}

/** El mes del club en semanas que empiezan el lunes (`null` = casillero vacío antes del 1 o después del último). */
export function clubMonth(
  rules: RecurringBooking[],
  month: string,
  today: string,
  tz: string,
): (CalendarDay | null)[][] {
  const byRule = upcomingByDate(rules, tz);
  const sorted = byTime(rules);
  const { days, firstDow } = monthShape(month);
  const cells: (CalendarDay | null)[] = Array.from({ length: (firstDow + 6) % 7 }, () => null);
  for (let day = 1; day <= days; day++) {
    const date = `${month}-${String(day).padStart(2, '0')}`;
    cells.push({ date, day, isPast: date < today, entries: entriesOn(sorted, byRule, date, today, tz) });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

/** Una fecha "YYYY-MM-DD" de la URL dentro de lo navegable (de hoy a un año); si no, hoy. */
export function clampDay(date: string | null, today: string): string {
  if (!date || !/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(date)) return today;
  // "2026-02-31" pasa la expresión pero no existe.
  if (addDays(date, 0) !== date || date < today) return today;
  const last = addDays(today, MAX_DAYS_AHEAD);
  return date > last ? last : date;
}

/** Las fechas con algún turno fijo que choca, sin repetir y en orden: para ir directo a resolverlas. */
export function conflictDates(rules: RecurringBooking[], tz: string): string[] {
  const dates = rules.flatMap((r) =>
    r.upcoming.filter((u) => u.status === 'conflict').map((u) => localDate(u.startsAt, tz)),
  );
  return [...new Set(dates)].sort();
}
