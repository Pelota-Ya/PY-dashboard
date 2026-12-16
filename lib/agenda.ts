import { formatDayShort, formatTime, localDate } from '@/lib/format';
import type { Agenda, PanelBooking } from '@/lib/types/panel';

/** La agenda solo trae las canchas activas, pero los turnos de una desactivada siguen existiendo. */
export const INACTIVE_COURT = 'Cancha desactivada';

export type AgendaEntry =
  | { type: 'booking'; startsAt: string; courtId: string; courtName: string; booking: PanelBooking }
  | { type: 'free'; startsAt: string; endsAt: string; courtId: string; courtName: string; price: number };

/**
 * Línea del día del encargado: reservas y bloqueos activos + huecos libres, en orden de hora y de cancha.
 * La agenda no calcula disponibilidad: usa `free` que manda la API.
 */
export function buildEntries(
  agenda: Agenda,
  opts: { courtId?: string | null; showCancelled?: boolean; now?: Date } = {},
): AgendaEntry[] {
  const courts = agenda.courts.filter((c) => !opts.courtId || c.id === opts.courtId);
  const order = new Map(agenda.courts.map((c, i) => [c.id, i]));
  const name = new Map(agenda.courts.map((c) => [c.id, c.name]));
  const entries: AgendaEntry[] = [];

  for (const b of agenda.bookings) {
    if (opts.courtId && b.courtId !== opts.courtId) continue;
    if (b.status === 'cancelled' && !opts.showCancelled) continue;
    entries.push({
      type: 'booking',
      startsAt: b.startsAt,
      courtId: b.courtId,
      courtName: name.get(b.courtId) ?? INACTIVE_COURT,
      booking: b,
    });
  }
  for (const c of courts) {
    for (const s of c.slots) {
      // Un hueco que ya empezó no sirve para cargar: se oculta (las reservas pasadas sí se ven).
      if (s.free && (!opts.now || new Date(s.startsAt) >= opts.now))
        entries.push({
          type: 'free',
          startsAt: s.startsAt,
          endsAt: s.endsAt,
          courtId: c.id,
          courtName: c.name,
          price: s.price,
        });
    }
  }
  return entries.sort(
    (a, b) => a.startsAt.localeCompare(b.startsAt) || (order.get(a.courtId) ?? 0) - (order.get(b.courtId) ?? 0),
  );
}

/**
 * Renglón de la agenda en el que cae un horario: "21:00". Después de medianoche lleva el día ("01:00 (mié)"), porque la
 * jornada de una franja nocturna termina al día siguiente.
 */
export function hourKey(startsAt: string, date: string, tz: string): string {
  const day = localDate(startsAt, tz);
  const suffix = day !== date ? ` (${formatDayShort(day).split(' ')[0]})` : '';
  return `${formatTime(startsAt, tz).slice(0, 2)}:00${suffix}`;
}

/**
 * Horas en las que no queda ninguna cancha libre (todas con turno o bloqueo), para avisar "Completo" en la agenda.
 * Cuentan solo las canchas que abren a esa hora, y una hora que ya pasó entera no se marca: ya no se puede cargar nada.
 */
export function fullHours(agenda: Agenda, now?: Date): Set<string> {
  const byHour = new Map<string, { free: boolean; startsAt: string }[]>();
  for (const c of agenda.courts)
    for (const s of c.slots) {
      const key = hourKey(s.startsAt, agenda.date, agenda.timezone);
      byHour.set(key, [...(byHour.get(key) ?? []), s]);
    }
  const full = new Set<string>();
  for (const [key, slots] of byHour)
    if (slots.every((s) => !s.free) && slots.some((s) => !now || new Date(s.startsAt) >= now)) full.add(key);
  return full;
}

export interface DaySummary {
  bookings: number;
  free: number;
  /** Suma de precios de turnos confirmados o ya jugados (no incluye pendientes, bloqueos, cancelados ni "no vino"). */
  estimated: number;
}

/** Turnos que cuentan para el día: confirmados, pendientes y los ya jugados (el job los pasa a completed). */
const COUNTED = new Set<PanelBooking['status']>(['confirmed', 'pending_approval', 'completed']);

export function summarize(agenda: Agenda, now?: Date): DaySummary {
  const turns = agenda.bookings.filter((b) => b.kind === 'booking');
  const counted = turns.filter((b) => COUNTED.has(b.status));
  const paying = counted.filter((b) => b.status !== 'pending_approval');
  return {
    bookings: counted.length,
    // Mismo criterio que buildEntries: un hueco que ya empezó no cuenta como libre.
    free: agenda.courts.reduce(
      (n, c) => n + c.slots.filter((s) => s.free && (!now || new Date(s.startsAt) >= now)).length,
      0,
    ),
    estimated: paying.reduce((sum, b) => sum + (b.price ?? 0), 0),
  };
}

/** Cuántas canceladas hay en el día (en esa cancha si hay filtro), para el botón "Ver canceladas". */
export function countCancelled(agenda: Agenda, courtId?: string | null): number {
  return agenda.bookings.filter((b) => b.status === 'cancelled' && (!courtId || b.courtId === courtId)).length;
}

/** "1 turno" / "3 turnos": la palabra según el número (el número se muestra aparte). */
export function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : many;
}

export const SOURCE_LABEL = { web: 'Web', manual: 'Manual', recurring: 'Fijo' } as const;

/**
 * Nombre corto para los botones de horario libre: "Cancha 4 Techada" → "C4 Techada", "Pádel 2" → "P2".
 * Solo abrevia la primera palabra cuando la sigue un número; el resto queda igual ("Central" sigue "Central").
 */
export function shortCourtName(name: string): string {
  return name.trim().replace(/^(\p{L})\p{L}*\s+(?=\d)/u, (_, first: string) => first.toUpperCase());
}
