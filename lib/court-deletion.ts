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

/** Jugadores con turno por jugar a los que se les puede avisar (los que tienen teléfono). */
export function toNotify(d: CourtDeletion) {
  return d.upcoming.filter((u) => u.customerName && u.customerPhone);
}
