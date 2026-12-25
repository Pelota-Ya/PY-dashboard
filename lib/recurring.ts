import { addDays } from '@/lib/format';
import { toTime } from '@/lib/schemas/court';
import type { PanelCourt, RecurringBooking } from '@/lib/types/panel';

export const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

/** Todas las semanas del mes (1º a 5º; el 5º existe solo algunos meses). Es el valor por defecto de un turno fijo. */
export const EVERY_WEEK = [1, 2, 3, 4, 5];
export const isEveryWeek = (weeks: number[]) => EVERY_WEEK.every((w) => weeks.includes(w));

/** Qué vez de su día de la semana es esa fecha en el mes: del 1 al 7 es la 1ª, del 8 al 14 la 2ª… */
export const weekOfMonth = (date: string) => Math.ceil(Number(date.slice(8, 10)) / 7);

const ordinals = (weeks: number[]) => {
  const list = [...weeks].sort((a, b) => a - b).map((w) => `${w}º`);
  return list.length === 1 ? list[0] : `${list.slice(0, -1).join(', ')} y ${list.at(-1)}`;
};

/** "1º y 2º" (para la etiqueta de la vista Semana); null si va todas las semanas. */
export function weeksShort(weeks: number[]): string | null {
  return isEveryWeek(weeks) ? null : ordinals(weeks);
}

/** "lunes", "sábados": el día de la semana en plural. */
export function dayPlural(dayOfWeek: number): string {
  const day = DAY_NAMES[dayOfWeek].toLowerCase();
  return day.endsWith('s') ? day : `${day}s`;
}

/** "Todos los lunes", "Todos los sábados" o "1º y 2º lunes de cada mes". */
export function repeatSummary(dayOfWeek: number, weeks: number[]): string {
  const day = DAY_NAMES[dayOfWeek].toLowerCase();
  if (isEveryWeek(weeks)) return `Todos los ${dayPlural(dayOfWeek)}`;
  return `${ordinals(weeks)} ${day} de cada mes`;
}

/** Para seguir a "turno fijo": "de los martes" o "del 1º y 2º martes de cada mes". */
export function ofDays(dayOfWeek: number, weeks: number[]): string {
  if (isEveryWeek(weeks)) return `de los ${dayPlural(dayOfWeek)}`;
  return `del ${repeatSummary(dayOfWeek, weeks)}`;
}

/**
 * Horarios en que puede empezar un turno de esa cancha ese día de la semana: los turnos de cada franja, uno atrás del
 * otro desde que abre. Solo los que empiezan antes de la medianoche (los de la madrugada son del día siguiente), salvo
 * con `overnight`: ahí suma los de la madrugada de una franja nocturna (1440 = las 00:00 del día siguiente).
 */
export function startTimes(
  court: Pick<PanelCourt, 'slotMinutes' | 'priceRules'>,
  dayOfWeek: number,
  { overnight = false } = {},
): number[] {
  const out = new Set<number>();
  for (const r of court.priceRules.filter((p) => p.dayOfWeek === dayOfWeek)) {
    const end = r.endMinute <= r.startMinute ? r.endMinute + 1440 : r.endMinute;
    for (let m = r.startMinute; m + court.slotMinutes <= end && (overnight || m < 1440); m += court.slotMinutes)
      out.add(m);
  }
  return [...out].sort((a, b) => a - b);
}

/**
 * Próximas `n` fechas (YYYY-MM-DD) de ese día de la semana desde `from` (incluida), sin pasar de `until`, solo en las
 * semanas del mes elegidas. Mira hasta un año: un "5º lunes" puede estar a varios meses.
 */
export function nextDates(
  dayOfWeek: number,
  from: string,
  until: string | undefined,
  n = 4,
  weeks: number[] = EVERY_WEEK,
): string[] {
  const [y, m, d] = from.split('-').map(Number);
  const offset = (dayOfWeek - new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 7) % 7;
  const last = until ?? addDays(from, 372);
  const out: string[] = [];
  for (let date = addDays(from, offset); out.length < n && date <= last; date = addDays(date, 7))
    if (weeks.includes(weekOfMonth(date))) out.push(date);
  return out;
}

/**
 * Primera y última fecha reales de un turno fijo. `startsOn` y `endsOn` son el período en que rige: uno de los miércoles
 * que termina un martes tuvo su última fecha el miércoles anterior, y es lo que entiende el encargado.
 */
export function datesRange(r: Pick<RecurringBooking, 'dayOfWeek' | 'weeksOfMonth' | 'startsOn' | 'endsOn'>) {
  const [first] = nextDates(r.dayOfWeek, r.startsOn, r.endsOn ?? undefined, 1, r.weeksOfMonth);
  let last = r.endsOn;
  while (last && last > r.startsOn && !isOccurrence(r, last)) last = addDays(last, -1);
  return { first: first ?? r.startsOn, last };
}

const isOccurrence = (r: Pick<RecurringBooking, 'dayOfWeek' | 'weeksOfMonth'>, date: string) =>
  new Date(`${date}T12:00:00Z`).getUTCDay() === r.dayOfWeek && r.weeksOfMonth.includes(weekOfMonth(date));

/** "21:00 a 22:00" */
export function timeRange(r: Pick<RecurringBooking, 'startMinute' | 'durationMinutes'>): string {
  return `${toTime(r.startMinute)} a ${toTime(r.startMinute + r.durationMinutes)}`;
}

/**
 * Las fechas que se muestran en la tarjeta: las primeras 4 y, además, cualquier choque o fecha salteada posterior (si
 * no, el aviso de arriba contaría el choque sin dónde resolverlo, y una fecha salteada de lejos no se podría volver a
 * agendar).
 */
export function visibleUpcoming(r: Pick<RecurringBooking, 'upcoming'>, first = 4) {
  return r.upcoming.filter((u, i) => i < first || u.status === 'conflict' || u.status === 'skipped');
}

/**
 * Fechas del turno fijo que se pueden saltear y no están en la tarjeta: las que siguen a las que ya se ven, hasta un año
 * desde hoy (lo que acepta la API).
 */
export function otherSkippableDates(
  r: Pick<RecurringBooking, 'dayOfWeek' | 'weeksOfMonth' | 'startsOn' | 'endsOn' | 'upcoming'>,
  today: string,
): string[] {
  const shown = new Set(visibleUpcoming(r).map((u) => u.date));
  const last = addDays(today, MAX_DAYS_AHEAD);
  const from = addDays(r.startsOn > today ? r.startsOn : today, 1);
  const until = r.endsOn && r.endsOn < last ? r.endsOn : last;
  return nextDates(r.dayOfWeek, from, until, 60, r.weeksOfMonth).filter((d) => !shown.has(d));
}

/** Cantidad de fechas próximas que no se pudieron agendar porque chocaban. */
export function countConflicts(list: RecurringBooking[]): number {
  return list.reduce((n, r) => n + r.upcoming.filter((u) => u.status === 'conflict').length, 0);
}

/** El día de la semana de ese turno en plural y en la zona del club: "martes", "sábados". */
export function weekdayPlural(iso: string, tz: string): string {
  const day = new Intl.DateTimeFormat('es-AR', { weekday: 'long', timeZone: tz }).format(new Date(iso));
  return day.endsWith('s') ? day : `${day}s`;
}

/** Hasta cuántos días adelante se puede elegir una fecha (la API saltea fechas de hasta un año). */
export const MAX_DAYS_AHEAD = 366;

/**
 * Al dar de baja un turno fijo: la primera fecha agendada que se pierde (la que el jugador tiene que saber) y la de
 * su día y hora de siempre (una movida puede caer en otro). null si no tenía ninguna agendada por delante.
 */
export function endedDates(r: Pick<RecurringBooking, 'upcoming'>) {
  const booked = r.upcoming.filter((u) => u.status === 'booked');
  if (!booked.length) return null;
  return { first: booked[0], usual: booked.find((u) => !u.moved) ?? booked[0] };
}
