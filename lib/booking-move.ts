import type { PanelBooking } from '@/lib/types/panel';

/**
 * ¿Se le puede cambiar el día, la hora o la cancha a este turno? Uno confirmado, con cliente, que no empezó ni pasó.
 * Una fecha de un turno fijo no: esa se cambia con "Cambiar solo esta fecha" (`lib/recurring-move.ts`).
 */
export function isMovableBooking(b: PanelBooking, now: Date): boolean {
  return (
    b.kind === 'booking' &&
    !!b.customer &&
    !b.recurringBookingId &&
    b.status === 'confirmed' &&
    !b.startedAt &&
    new Date(b.startsAt) > now
  );
}
