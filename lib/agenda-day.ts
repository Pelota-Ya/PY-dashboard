import { INACTIVE_COURT } from '@/lib/agenda';
import { agendaWeekGrid, type AgendaWeekDay, type WeekBlock } from '@/lib/agenda-week';
import type { Agenda } from '@/lib/types/panel';

export interface DayColumn {
  court: { id: string; name: string; sportCode?: string };
  day: AgendaWeekDay;
}

export interface AgendaDayGrid {
  /** Primera y última hora de la grilla (en punto), las mismas para todas las canchas. 0 y 0: no abre ninguna. */
  from: number;
  to: number;
  /** El turno más corto del día (de 30 minutos para arriba): con ese se calcula el alto mínimo para que sea tocable. */
  shortest: number;
  columns: DayColumn[];
}

/** El Día de la Agenda en la compu: una columna por cancha, cada una armada igual que un día de la Semana. */
export function agendaDayGrid(agenda: Agenda, now: Date, today: string): AgendaDayGrid {
  const { date, timezone, courts, bookings } = agenda;
  // Los turnos de una cancha desactivada siguen existiendo: sin columna propia desaparecerían de la pantalla.
  const known = new Set(courts.map((c) => c.id));
  const inactive = [...new Set(bookings.filter((b) => b.status !== 'cancelled').map((b) => b.courtId))]
    .filter((id) => !known.has(id))
    .map((id) => ({ id, name: INACTIVE_COURT }));
  // De madrugada, la jornada de anoche sigue en curso aunque su fecha ya sea la de ayer.
  const running = date < today && courts.some((c) => c.slots.some((s) => new Date(s.endsAt) > now));

  const grids = [...courts, ...inactive].map((court) => ({
    court,
    grid: agendaWeekGrid({ from: date, to: date, timezone, days: [agenda] }, court.id, now, running ? date : today),
  }));
  const used = grids.filter(({ grid }) => grid.to > grid.from);
  const durations = [
    ...courts.filter((c) => c.slots.length > 0).map((c) => c.slotMinutes),
    ...used.flatMap(({ grid }) => grid.days[0].blocks.map((b) => b.to - b.from)),
  ];
  return {
    from: used.length ? Math.min(...used.map(({ grid }) => grid.from)) : 0,
    to: used.length ? Math.max(...used.map(({ grid }) => grid.to)) : 0,
    // Un bloqueo cortado a los 15 minutos no puede estirar el día entero.
    shortest: Math.max(30, Math.min(60, ...durations)),
    columns: grids.map(({ court, grid }) => ({ court, day: grid.days[0] })),
  };
}

/**
 * Los turnos que se pisan van lado a lado: uno que no vino deja la cancha libre y a esa hora se puede cargar otro.
 * Devuelve en qué lugar va cada uno y entre cuántos se reparte el ancho.
 */
export function sideBySide(blocks: WeekBlock[]) {
  const out = new Map<WeekBlock, { index: number; of: number }>();
  let group: { index: number; of: number }[] = [];
  let ends: number[] = [];
  for (const b of [...blocks].sort((p, q) => p.from - q.from)) {
    if (ends.every((end) => end <= b.from)) {
      group = [];
      ends = [];
    }
    const free = ends.findIndex((end) => end <= b.from);
    const index = free === -1 ? ends.length : free;
    ends[index] = b.to;
    const lane = { index, of: ends.length };
    group.push(lane);
    for (const l of group) l.of = ends.length;
    out.set(b, lane);
  }
  return out;
}

/** Los ratos en que la cancha está cerrada mientras otra abre. */
export function closedRanges(open: { from: number; to: number }[], from: number, to: number) {
  const out: { from: number; to: number }[] = [];
  let at = from;
  for (const o of open) {
    if (o.from > at) out.push({ from: at, to: o.from });
    at = Math.max(at, o.to);
  }
  if (at < to) out.push({ from: at, to });
  return out;
}
