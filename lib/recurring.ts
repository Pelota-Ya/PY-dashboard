import { addDays } from '@/lib/format';
import { toTime, WEEK } from '@/lib/schemas/court';
import type { PanelCourt, RecurringBooking } from '@/lib/types/panel';

export const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

/**
 * Horarios en que puede empezar un turno de esa cancha ese día de la semana: los turnos de cada franja, uno atrás del
 * otro desde que abre. Solo los que empiezan antes de la medianoche (los de la madrugada son del día siguiente).
 */
export function startTimes(court: Pick<PanelCourt, 'slotMinutes' | 'priceRules'>, dayOfWeek: number): number[] {
  const out = new Set<number>();
  for (const r of court.priceRules.filter((p) => p.dayOfWeek === dayOfWeek)) {
    const end = r.endMinute <= r.startMinute ? r.endMinute + 1440 : r.endMinute;
    for (let m = r.startMinute; m + court.slotMinutes <= end && m < 1440; m += court.slotMinutes) out.add(m);
  }
  return [...out].sort((a, b) => a - b);
}

/** Próximas `n` fechas (YYYY-MM-DD) de ese día de la semana desde `from` (incluida), sin pasar de `until`. */
export function nextDates(dayOfWeek: number, from: string, until: string | undefined, n = 4): string[] {
  const [y, m, d] = from.split('-').map(Number);
  const offset = (dayOfWeek - new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 7) % 7;
  const out: string[] = [];
  for (let date = addDays(from, offset); out.length < n && (!until || date <= until); date = addDays(date, 7))
    out.push(date);
  return out;
}

/** "21:00 a 22:00" */
export function timeRange(r: Pick<RecurringBooking, 'startMinute' | 'durationMinutes'>): string {
  return `${toTime(r.startMinute)} a ${toTime(r.startMinute + r.durationMinutes)}`;
}

/** Agrupados por día como se dice la semana (lunes primero), y por hora dentro de cada día. */
export function groupByWeekday(list: RecurringBooking[]): { dayOfWeek: number; items: RecurringBooking[] }[] {
  return WEEK.map(({ day }) => ({
    dayOfWeek: day,
    items: list
      .filter((r) => r.dayOfWeek === day)
      .sort((a, b) => a.startMinute - b.startMinute || a.courtName.localeCompare(b.courtName)),
  })).filter((g) => g.items.length > 0);
}

/**
 * Las fechas que se muestran en la tarjeta: las primeras 4 y, además, cualquier choque posterior (si no, el aviso de
 * arriba lo contaría pero no habría dónde resolverlo).
 */
export function visibleUpcoming(r: Pick<RecurringBooking, 'upcoming'>, first = 4) {
  return r.upcoming.filter((u, i) => i < first || u.status === 'conflict');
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
