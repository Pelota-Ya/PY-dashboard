import { localDate } from '@/lib/format';
import type { RecurringBooking } from '@/lib/types/panel';

/**
 * Los turnos fijos de un día de la semana, por hora y cancha. Es la semana "tipo" (los martes), sin fechas: el estado de
 * cada fecha está en el detalle del turno fijo. Los que ya terminaron no vienen en la lista de la API.
 */
export function weekdayRules(rules: RecurringBooking[], dayOfWeek: number): RecurringBooking[] {
  return rules
    .filter((r) => r.dayOfWeek === dayOfWeek)
    .sort(
      (a, b) =>
        a.startMinute - b.startMinute ||
        a.courtName.localeCompare(b.courtName, 'es', { numeric: true }) ||
        a.startsOn.localeCompare(b.startsOn),
    );
}

/** Cuántos turnos fijos tiene cada día de la semana (índice 0 = domingo). */
export function countByWeekday(rules: RecurringBooking[]): number[] {
  const out = [0, 0, 0, 0, 0, 0, 0];
  for (const r of rules) out[r.dayOfWeek]++;
  return out;
}

/** El día de la semana de la URL (`?dia=2`); si no es válido, el de hoy. */
export function parseWeekday(value: string | null, today: string): number {
  if (value !== null && /^[0-6]$/.test(value)) return Number(value);
  return new Date(`${today}T12:00:00Z`).getUTCDay();
}

export interface RecurringConflict {
  ruleId: string;
  title: string;
  /** Las fechas que no se pudieron agendar (YYYY-MM-DD, en la zona del club), en orden. */
  dates: string[];
}

/**
 * Los turnos fijos con fechas que chocan, uno por turno fijo (un bloqueo largo no llena el aviso), por su primera fecha:
 * el aviso de arriba lleva a cada uno para resolverlas.
 */
export function conflictsOf(rules: RecurringBooking[], tz: string): RecurringConflict[] {
  return rules
    .map((r) => ({
      ruleId: r.id,
      title: r.label ?? r.customer.name,
      dates: r.upcoming
        .filter((u) => u.status === 'conflict')
        .map((u) => localDate(u.startsAt, tz))
        .sort(),
    }))
    .filter((c) => c.dates.length > 0)
    .sort((a, b) => a.dates[0].localeCompare(b.dates[0]) || a.title.localeCompare(b.title));
}
