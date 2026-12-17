import { freeTimes } from '@/lib/move-times';
import type { PanelBooking, RecurringBooking, RecurringUpcoming } from '@/lib/types/panel';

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
 * A qué horas se puede pasar esa fecha en esa cancha (la misma jornada, con la madrugada de una franja nocturna: 1440
 * = las 00:00 de esa noche), y cuáles están ocupadas.
 */
export function moveTimes({
  court,
  target: t,
  ...rest
}: Omit<Parameters<typeof freeTimes>[0], 'from' | 'date' | 'overnight'> & { target: MoveTarget }) {
  return freeTimes({ court, from: t, date: t.date, ...rest, overnight: true });
}
