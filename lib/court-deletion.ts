import { localDate } from '@/lib/format';
import type { EndedRecurring, PlayersToNotify, PlayerToNotify } from '@/lib/notify-players';
import type { CourtDeletion } from '@/lib/types/panel';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Qué se borra con la cancha, en frases cortas para la hoja de confirmación. Los turnos por jugar van aparte. */
export function deletionLosses(d: CourtDeletion): string[] {
  return [
    'Sus horarios y precios.',
    d.pastBookings > 0 && `El historial: ${plural(d.pastBookings, 'turno jugado', 'turnos jugados')}.`,
    d.upcomingBlocks > 0 && `${plural(d.upcomingBlocks, 'bloqueo por venir', 'bloqueos por venir')}.`,
    d.recurring.length > 0 && `${plural(d.recurring.length, 'turno fijo', 'turnos fijos')}.`,
  ].filter((l): l is string => !!l);
}

/**
 * A quién avisarle: los turnos fijos que se terminan (tengan o no fechas agendadas) y los demás turnos por jugar con
 * teléfono. Las fechas de un turno fijo que se termina no van aparte: las cubre el aviso del turno fijo.
 * Uno con fecha de fin al que solo le quedan fechas agendadas no "se da de baja": esas fechas van como turnos
 * cancelados. Puede ser la parte vieja de uno que se pasó a otra cancha, y ahí el turno fijo sigue.
 */
export function toNotify(d: CourtDeletion, tz: string): PlayersToNotify {
  const ended = d.recurring.flatMap((r): EndedRecurring[] => {
    const booked = d.upcoming.filter((u) => u.recurringBookingId === r.id).map((u) => localDate(u.startsAt, tz));
    const from = booked.sort()[0] ?? r.nextDate;
    if (!from || (r.endsOn && !r.nextDate)) return [];
    const { id, dayOfWeek, startMinute, weeksOfMonth, kept, continues } = r;
    const player = { name: r.customerName, phone: r.customerPhone };
    return [{ id, ...player, dayOfWeek, startMinute, weeksOfMonth, courtName: d.courtName, from, kept, continues }];
  });
  const phoneOf = new Map(ended.map((e) => [e.id, e.phone]));
  const turns = d.upcoming.flatMap((u): PlayerToNotify[] => {
    if (!u.customerName || !u.customerPhone) return [];
    // Con otro teléfono (el turno fijo cambió de jugador y esa fecha no), al de la fecha se le avisa por su turno.
    if (u.recurringBookingId && phoneOf.get(u.recurringBookingId) === u.customerPhone) return [];
    return [{ id: u.id, name: u.customerName, phone: u.customerPhone, startsAt: u.startsAt, courtName: d.courtName }];
  });
  return { turns, ended };
}

/** Al borrar o dejar de ofrecer una cancha: se cobra la cuota más alta del mes, así que la baja corre desde el siguiente. */
export const FEE_DROP_NOTE = 'Si tu cuota baja por este cambio, baja desde el mes que viene.';
