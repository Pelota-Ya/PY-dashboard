import { formatDayShort } from '@/lib/format';
import { timeRange } from '@/lib/recurring';
import type { CoveredRecurring } from '@/lib/types/panel';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "sáb 19/12" o "sáb 19/12 al lun 21/12". */
export function dayRange(fromDate: string, toDate: string): string {
  return fromDate === toDate ? formatDayShort(fromDate) : `${formatDayShort(fromDate)} al ${formatDayShort(toDate)}`;
}

/** "Todas las canchas · sáb 19/12 al lun 21/12 · todo el día" / "2 canchas · mar 1/12 · de 18:00 a 23:00" / "… · de 09:00 hasta la medianoche". */
export function blockSummary(v: {
  courts: number;
  totalCourts: number;
  fromDate: string;
  toDate: string;
  allDay: boolean;
  startTime?: string;
  endTime?: string;
}): string {
  const courts =
    v.courts === v.totalCourts && v.totalCourts > 1 ? 'Todas las canchas' : plural(v.courts, 'cancha', 'canchas');
  // "a 00:00" se lee como el principio del día: si termina ahí, "hasta la medianoche".
  const until = v.endTime === '00:00' ? 'hasta la medianoche' : `a ${v.endTime}`;
  const hours = v.allDay ? 'todo el día' : `de ${v.startTime} ${until}`;
  return `${courts} · ${dayRange(v.fromDate, v.toDate)} · ${hours}`;
}

/** Texto del botón que confirma: deja claro que también se cancelan turnos. */
export function confirmLabel(affected: number): string {
  return affected === 0 ? 'Bloquear' : `Bloquear y cancelar ${plural(affected, 'turno', 'turnos')}`;
}

/** "Los del laburo · 21:00 a 22:00 · Cancha 1 · mar 2/2" o "… · 3 fechas desde el mar 2/2". */
export function coveredLine(r: CoveredRecurring, courtName: string): string {
  const first = formatDayShort(r.dates[0]);
  const when = r.dates.length === 1 ? first : `${r.dates.length} fechas desde el ${first}`;
  return [r.label ?? r.customerName, timeRange(r), courtName, when].join(' · ');
}

/** Alterna una cancha en la selección. "Todas" se arma con todas las ids. */
export function toggleCourt(selected: string[], courtId: string): string[] {
  return selected.includes(courtId) ? selected.filter((id) => id !== courtId) : [...selected, courtId];
}
