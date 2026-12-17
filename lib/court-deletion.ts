import { localDate, minutesInDay } from '@/lib/format';
import type { PlayerToNotify } from '@/lib/notify-players';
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
 * Turnos por jugar a cuyos jugadores se les puede avisar (los que tienen teléfono). Los que son fechas de un turno fijo
 * que se termina llevan su id. La API no dice de qué turno fijo es cada fecha: se reconoce por jugador, día y hora.
 * shortcut: una fecha que se pasó a otro día u hora queda como turno suelto, y un turno suelto de otro jugador con el
 * mismo nombre, día y hora se toma como fecha del fijo. Se corrige cuando la API mande el turno fijo de cada fecha.
 */
export function toNotify(d: CourtDeletion, tz: string): PlayerToNotify[] {
  return d.upcoming.flatMap((u) => {
    if (!u.customerName || !u.customerPhone) return [];
    const date = localDate(u.startsAt, tz);
    const dayOfWeek = new Date(`${date}T12:00:00Z`).getUTCDay();
    const startMinute = minutesInDay(u.startsAt, date, tz);
    const rule = d.recurring.find(
      (r) => r.customerName === u.customerName && r.dayOfWeek === dayOfWeek && r.startMinute === startMinute,
    );
    return {
      id: u.id,
      name: u.customerName,
      phone: u.customerPhone,
      startsAt: u.startsAt,
      courtName: d.courtName,
      endedRecurringId: rule?.id,
    };
  });
}
