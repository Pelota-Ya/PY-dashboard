import { plural } from '@/lib/agenda';
import { formatDayLong } from '@/lib/format';
import { monthLabel } from '@/lib/recurring-calendar';
import type { AgendaMonth } from '@/lib/types/panel';

export interface MonthCell {
  date: string;
  day: number;
  isPast: boolean;
  isToday: boolean;
  /** Sin canchas abiertas y sin turnos (un turno cargado fuera de horario igual se cuenta). */
  closed: boolean;
  bookings: number;
  /** null en días pasados: ahí solo cuentan los turnos. */
  free: number | null;
  /** Lo que lee el lector de pantalla: "martes 9 de diciembre: 8 turnos y 5 libres". */
  label: string;
}

/** "8 turnos y 5 libres", "3 turnos", "Cerrado". Las mismas palabras que el resumen del Día. */
function describe(c: Pick<MonthCell, 'closed' | 'bookings' | 'free'>): string {
  if (c.closed) return 'Cerrado';
  const turns = `${c.bookings} ${plural(c.bookings, 'turno', 'turnos')}`;
  return c.free === null ? turns : `${turns} y ${c.free} ${plural(c.free, 'libre', 'libres')}`;
}

/**
 * El mes de la Agenda en semanas de lunes a domingo (`null` = casillero vacío antes del 1 o después del último). Los
 * números los calcula la API con el mismo criterio que el resumen del Día, así no se desfasan.
 */
export function monthCells(month: AgendaMonth, today: string): (MonthCell | null)[][] {
  const first = month.days[0]?.date ?? `${month.month}-01`;
  const firstDow = new Date(`${first}T12:00:00Z`).getUTCDay();
  const cells: (MonthCell | null)[] = Array.from({ length: (firstDow + 6) % 7 }, () => null);
  for (const d of month.days) {
    const isPast = d.date < today;
    const base = { closed: !d.open && d.bookings === 0, bookings: d.bookings, free: isPast ? null : d.free };
    cells.push({
      date: d.date,
      day: Number(d.date.slice(8)),
      isPast,
      isToday: d.date === today,
      ...base,
      label: `${formatDayLong(d.date)}: ${describe(base)}`,
    });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

/** "Diciembre de 2026" */
export function monthTitle(month: string): string {
  const label = monthLabel(month);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Cuántas filas (semanas de lunes a domingo) tiene el mes: para que el esqueleto no salte al cargar. */
export function monthWeeks(month: string): number {
  const [y, m] = month.split('-').map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  return Math.ceil((lead + days) / 7);
}
