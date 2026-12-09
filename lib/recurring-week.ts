import { startTimes } from '@/lib/recurring';
import { WEEK } from '@/lib/schemas/court';
import type { PanelCourt, RecurringBooking } from '@/lib/types/panel';

const DAY = 1440;

export interface WeekRule {
  id: string;
  title: string;
  startMinute: number;
  durationMinutes: number;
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

const overlaps = (aFrom: number, aTo: number, bFrom: number, bTo: number) => aFrom < bTo && bFrom < aTo;

/**
 * La semana de una cancha para la vista Semana de turnos fijos: qué abre cada día, dónde caen sus turnos fijos y qué
 * inicios de turno quedan libres para ofrecer. Es la semana "tipo" (los martes a las 21), no una semana con fechas.
 */
export function weekGrid(
  court: Pick<PanelCourt, 'id' | 'slotMinutes' | 'priceRules'>,
  rules: Pick<
    RecurringBooking,
    'id' | 'courtId' | 'dayOfWeek' | 'startMinute' | 'durationMinutes' | 'label' | 'customer'
  >[],
): WeekGrid {
  const days = WEEK.map(({ day, label }): WeekDay => {
    const dayRules = rules
      .filter((r) => r.courtId === court.id && r.dayOfWeek === day)
      .sort((a, b) => a.startMinute - b.startMinute)
      .map((r) => ({
        id: r.id,
        title: r.label ?? r.customer.name,
        startMinute: r.startMinute,
        durationMinutes: r.durationMinutes,
      }));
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
  if (starts.length === 0) return { from: 0, to: 0, slotMinutes: court.slotMinutes, days };
  return {
    from: Math.floor(Math.min(...starts) / 60) * 60,
    to: Math.ceil(Math.max(...ends) / 60) * 60,
    slotMinutes: court.slotMinutes,
    days,
  };
}

/** Horas en punto de la grilla, para las etiquetas de la izquierda: 18:00, 19:00… */
export function gridHours(grid: Pick<WeekGrid, 'from' | 'to'>): number[] {
  const out: number[] = [];
  for (let m = grid.from; m < grid.to; m += 60) out.push(m);
  return out;
}
