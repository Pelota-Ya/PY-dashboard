import { addDays, formatDayShort, formatTime, localDate } from '@/lib/format';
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

/** "Lucía, hoy a las 14:30" (o "ayer", o "el mar 15/12"): quién cambió el turno de día, hora o cancha, y cuándo. */
export function movedBy(m: NonNullable<PanelBooking['lastMove']>, timezone: string, now: Date): string {
  return `${m.byName ?? 'Un encargado que ya no está'}, ${whenDone(m.at, timezone, now)}`;
}

/** "Lucía, hoy a las 14:30": quién canceló el turno (o quitó el bloqueo) y cuándo. Completa la fila "Por". */
export function cancelledBy(c: NonNullable<PanelBooking['cancellation']>, timezone: string, now: Date): string {
  // Sin nombre puede ser de antes de guardar quién fue, o de un usuario borrado: solo se sabe que fue el club.
  const who = { club: c.byName ?? 'El club', customer: 'El jugador', system: 'Falta de aprobación' }[c.by];
  return `${who}, ${whenDone(c.at, timezone, now)}`;
}

function whenDone(at: string, timezone: string, now: Date): string {
  const date = localDate(at, timezone);
  const today = localDate(now.toISOString(), timezone);
  const day = date === today ? 'hoy' : date === addDays(today, -1) ? 'ayer' : `el ${formatDayShort(date)}`;
  return `${day} a las ${formatTime(at, timezone)}`;
}

/**
 * Precio que va a tener el turno después de moverlo, como lo decide la API: uno web, sin precio o con el de la franja
 * (el del horario viejo entero, o el de un solo turno, como se guardaban antes) toma el del horario nuevo; uno con un
 * precio que cargó el encargado lo mantiene. null mientras no se sepa (agenda cargando, o fuera de horario).
 */
export function priceAfterMove(
  b: Pick<PanelBooking, 'source' | 'price'>,
  prices: { oldRange: number | null | undefined; oldSlot: number | null | undefined; next: number | null | undefined },
): { price: number; kept: boolean } | null {
  if (b.source !== 'web' && b.price !== null) {
    if (prices.oldRange === undefined || prices.oldSlot === undefined) return null;
    if (b.price !== prices.oldRange && b.price !== prices.oldSlot) return { price: b.price, kept: true };
  }
  return prices.next == null ? null : { price: prices.next, kept: false };
}
