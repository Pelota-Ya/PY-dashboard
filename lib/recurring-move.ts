import { TZDate } from '@date-fns/tz';
import { minutesInDay } from '@/lib/format';
import { findOverlap } from '@/lib/manual-slot';
import { startTimes } from '@/lib/recurring';
import type { DayEntry } from '@/lib/recurring-calendar';
import type { Agenda, PanelBooking, PanelCourt, RecurringBooking, RecurringUpcoming } from '@/lib/types/panel';

/** Una fecha de un turno fijo que se quiere cambiar, venga de Turnos fijos o de la agenda. */
export interface MoveTarget {
  recurringId: string;
  title: string;
  customer: { name: string; phone: string };
  /** Qué fecha del turno fijo es (YYYY-MM-DD). */
  date: string;
  startsAt: string;
  endsAt: string;
  courtId: string;
  /** Su reserva, si ya está agendada: no se tapa a sí misma. */
  bookingId: string | null;
}

export const moveTargetOf = (r: RecurringBooking, u: RecurringUpcoming): MoveTarget => ({
  recurringId: r.id,
  title: r.label ?? r.customer.name,
  customer: r.customer,
  date: u.date,
  startsAt: u.startsAt,
  endsAt: u.endsAt,
  courtId: u.courtId,
  bookingId: u.bookingId,
});

/** Desde la Lista o el Calendario: también una fecha que todavía no se agendó (a su hora de siempre). */
export function moveTargetOfEntry({ rule, upcoming }: DayEntry, date: string, timezone: string): MoveTarget {
  if (upcoming) return moveTargetOf(rule, upcoming);
  const [y, m, d] = date.split('-').map(Number);
  const at = (minute: number) => new Date(new TZDate(y, m - 1, d, 0, minute, timezone).getTime()).toISOString();
  return {
    recurringId: rule.id,
    title: rule.label ?? rule.customer.name,
    customer: rule.customer,
    date,
    startsAt: at(rule.startMinute),
    endsAt: at(rule.startMinute + rule.durationMinutes),
    courtId: rule.courtId,
    bookingId: null,
  };
}

/** null si no es una fecha de un turno fijo que se pueda cambiar (otra reserva, cancelada, empezada o ya pasada). */
export function moveTargetOfBooking(b: PanelBooking, now: Date): MoveTarget | null {
  if (!b.recurringBookingId || !b.occurrenceDate || !b.customer) return null;
  if (b.status !== 'confirmed' || b.startedAt || new Date(b.startsAt) <= now) return null;
  return {
    recurringId: b.recurringBookingId,
    title: b.customer.name,
    customer: b.customer,
    date: b.occurrenceDate,
    startsAt: b.startsAt,
    endsAt: b.endsAt,
    courtId: b.courtId,
    bookingId: b.id,
  };
}

/**
 * A qué horas se puede pasar esa fecha en esa cancha, y cuáles están ocupadas por otro turno o un bloqueo. Incluye la
 * hora que tiene ahora aunque no caiga en la grilla de la cancha. `after`: las de antes (hoy) no se ofrecen.
 */
export function moveTimes({
  court,
  target: t,
  duration,
  agenda,
  timezone,
  after,
}: {
  court: Pick<PanelCourt, 'id' | 'slotMinutes' | 'priceRules'>;
  target: MoveTarget;
  duration: number;
  agenda: Agenda | undefined;
  timezone: string;
  after: number;
}): { minute: number; busy: boolean }[] {
  const current = minutesInDay(t.startsAt, t.date, timezone);
  const minutes = new Set(startTimes(court, new Date(`${t.date}T12:00:00Z`).getUTCDay()));
  if (court.id === t.courtId) minutes.add(current);
  const others = agenda && { ...agenda, bookings: agenda.bookings.filter((b) => b.id !== t.bookingId) };
  return [...minutes]
    .filter((m) => m > after)
    .sort((a, b) => a - b)
    .map((minute) => {
      // Corrido desde la hora actual de esa misma fecha: no hace falta convertir zonas.
      const start = new Date(Date.parse(t.startsAt) + (minute - current) * 60_000);
      const end = new Date(start.getTime() + duration * 60_000);
      return { minute, busy: !!others && findOverlap(others, court.id, start, end) !== null };
    });
}
