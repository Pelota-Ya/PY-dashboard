import { formatDayShort } from '@/lib/format';
import { datesRange, startTimes, weeksShort } from '@/lib/recurring';
import { WEEK } from '@/lib/schemas/court';
import { closedGaps, type MinuteRange } from '@/lib/time-grid';
import type { PanelCourt, RecurringBooking } from '@/lib/types/panel';

const DAY = 1440;

export interface WeekRule {
  id: string;
  title: string;
  startMinute: number;
  durationMinutes: number;
  /** "1º y 2º" si no va todas las semanas. */
  weeks: string | null;
  /** "hasta el mar 29/12" o "desde el mar 5/1", si termina o todavía no empezó (ej.: cambia más adelante). */
  period: string | null;
  /**
   * Dónde se dibuja. Los turnos fijos que comparten horario (en otras semanas del mes, o antes y después de un cambio)
   * se reparten la franja del grupo en partes iguales, de arriba hacia abajo: así nunca se tapan.
   */
  top: number;
  height: number;
  /** El lugar donde se dibuja no es su hora (comparte la franja con otro de otro inicio o largo): hay que escribirla. */
  shifted: boolean;
}

export interface WeekDay {
  dayOfWeek: number;
  label: string;
  /** Horarios abiertos de ese día, en minutos desde las 00:00 (una franja que cruza la medianoche pasa de 1440). */
  open: { from: number; to: number }[];
  /** Turnos fijos de esa cancha ese día. */
  rules: WeekRule[];
  /** Inicios de turno libres (ningún turno fijo los pisa): tocarlos crea uno nuevo ahí. */
  free: number[];
}

export interface WeekGrid {
  /** Primera y última hora de la grilla (en punto), para que todos los días compartan las mismas filas. */
  from: number;
  to: number;
  slotMinutes: number;
  days: WeekDay[];
  /** Horas en que no abre ningún día: no se dibujan, van como un divisor. */
  gaps: MinuteRange[];
}

/**
 * Rangos abiertos de un día. Una franja que cruza la medianoche (20:00 a 02:00) sigue de largo al final del mismo día
 * (hasta las 26:00), como la ve el encargado: dibujarla arriba del día siguiente estiraba la grilla desde las 00:00.
 */
function openRanges(court: Pick<PanelCourt, 'priceRules'>, dayOfWeek: number) {
  return court.priceRules
    .filter((r) => r.dayOfWeek === dayOfWeek)
    .map((r) => ({ from: r.startMinute, to: r.endMinute <= r.startMinute ? r.endMinute + DAY : r.endMinute }))
    .sort((a, b) => a.from - b.from);
}

/** "hasta el lun 4/1" / "desde el mar 5/1", si no rige siempre. */
export function periodOf(
  r: Pick<RecurringBooking, 'dayOfWeek' | 'weeksOfMonth' | 'startsOn' | 'endsOn'>,
  today: string,
): string | null {
  const { first, last } = datesRange(r);
  if (r.startsOn > today) return `desde el ${formatDayShort(first)}`;
  return last ? `hasta el ${formatDayShort(last)}` : null;
}

const overlaps = (aFrom: number, aTo: number, bFrom: number, bTo: number) => aFrom < bTo && bFrom < aTo;

/**
 * La semana de una cancha para la vista Semana de turnos fijos: qué abre cada día, dónde caen sus turnos fijos y qué
 * inicios de turno quedan libres para ofrecer. Es la semana "tipo" (los martes a las 21), no una semana con fechas.
 */
export function weekGrid(
  court: Pick<PanelCourt, 'id' | 'slotMinutes' | 'priceRules'>,
  rules: Pick<
    RecurringBooking,
    | 'id'
    | 'courtId'
    | 'dayOfWeek'
    | 'startMinute'
    | 'durationMinutes'
    | 'weeksOfMonth'
    | 'startsOn'
    | 'endsOn'
    | 'label'
    | 'customer'
  >[],
  today: string,
): WeekGrid {
  const days = WEEK.map(({ day, label }): WeekDay => {
    const sorted = rules
      .filter((r) => r.courtId === court.id && r.dayOfWeek === day)
      .sort(
        (a, b) =>
          a.startMinute - b.startMinute ||
          a.durationMinutes - b.durationMinutes ||
          a.startsOn.localeCompare(b.startsOn) ||
          a.weeksOfMonth[0] - b.weeksOfMonth[0],
      );
    const groups: { from: number; to: number; rules: typeof sorted }[] = [];
    for (const r of sorted) {
      const end = r.startMinute + r.durationMinutes;
      const last = groups.at(-1);
      if (last && r.startMinute < last.to) {
        last.rules.push(r);
        last.to = Math.max(last.to, end);
      } else groups.push({ from: r.startMinute, to: end, rules: [r] });
    }
    const dayRules = groups.flatMap(({ from, to, rules: group }) => {
      const height = (to - from) / group.length;
      const shifted = group.some((r) => r.startMinute !== from || r.startMinute + r.durationMinutes !== to);
      return group.map((r, i): WeekRule => ({
        id: r.id,
        title: r.label ?? r.customer.name,
        startMinute: r.startMinute,
        durationMinutes: r.durationMinutes,
        weeks: weeksShort(r.weeksOfMonth),
        period: periodOf(r, today),
        top: from + height * i,
        height,
        shifted,
      }));
    });
    const free = startTimes(court, day).filter(
      (m) =>
        !dayRules.some((r) => overlaps(m, m + court.slotMinutes, r.startMinute, r.startMinute + r.durationMinutes)),
    );
    return { dayOfWeek: day, label, open: openRanges(court, day), rules: dayRules, free };
  });

  const starts = days.flatMap((d) => [...d.open.map((o) => o.from), ...d.rules.map((r) => r.startMinute)]);
  const ends = days.flatMap((d) => [
    ...d.open.map((o) => o.to),
    ...d.rules.map((r) => r.startMinute + r.durationMinutes),
  ]);
  if (starts.length === 0) return { from: 0, to: 0, slotMinutes: court.slotMinutes, days, gaps: [] };
  const from = Math.floor(Math.min(...starts) / 60) * 60;
  const to = Math.ceil(Math.max(...ends) / 60) * 60;
  const busy = days.flatMap((d) => [
    ...d.open,
    ...d.rules.map((r) => ({ from: r.startMinute, to: r.startMinute + r.durationMinutes })),
  ]);
  return { from, to, slotMinutes: court.slotMinutes, days, gaps: closedGaps({ from, to }, busy) };
}

/** Horas en punto de la grilla, para las etiquetas de la izquierda: 18:00, 19:00… */
export function gridHours(grid: Pick<WeekGrid, 'from' | 'to'>): number[] {
  const out: number[] = [];
  for (let m = grid.from; m < grid.to; m += 60) out.push(m);
  return out;
}
