import { formatTime } from '@/lib/format';
import type { Agenda, PanelBooking } from '@/lib/types/panel';

/** Estados que ocupan la cancha (los mismos que la constraint de la API). */
const OCCUPYING = new Set<PanelBooking['status']>(['confirmed', 'pending_approval']);

/**
 * El turno o bloqueo que se pisa con [start, end) en esa cancha, o null. Intervalos semiabiertos: 20–21 y 21–22 no se
 * pisan. Es un aviso para el encargado ANTES de guardar; la garantía real la da la API (SLOT_TAKEN).
 */
export function findOverlap(agenda: Agenda, courtId: string, start: Date, end: Date): PanelBooking | null {
  return (
    agenda.bookings.find(
      (b) =>
        b.courtId === courtId && OCCUPYING.has(b.status) && new Date(b.startsAt) < end && new Date(b.endsAt) > start,
    ) ?? null
  );
}

/**
 * ¿La cancha está abierta durante todo [start, end)? Se mira contra los horarios de la jornada (los `slots` de la
 * agenda, libres u ocupados): cada tramo de 15 minutos tiene que caer dentro de alguno.
 */
export function withinOpenHours(agenda: Agenda, courtId: string, start: Date, end: Date): boolean {
  const slots = agenda.courts.find((c) => c.id === courtId)?.slots ?? [];
  if (!slots.length || end <= start) return false;
  for (let t = start.getTime(); t < end.getTime(); t += 15 * 60_000) {
    if (!slots.some((s) => new Date(s.startsAt).getTime() <= t && t < new Date(s.endsAt).getTime())) return false;
  }
  return true;
}

/**
 * Precio de la franja donde empieza el turno, para precargarlo en "Nuevo". Sirve también para un horario fuera de
 * la grilla (19:30 cae en el slot de 19:00). null si la cancha no abre a esa hora.
 */
export function slotPriceAt(agenda: Pick<Agenda, 'courts'>, courtId: string, start: Date): number | null {
  const t = start.getTime();
  const slot = agenda.courts
    .find((c) => c.id === courtId)
    ?.slots.find((s) => new Date(s.startsAt).getTime() <= t && t < new Date(s.endsAt).getTime());
  return slot ? slot.price : null;
}

/**
 * Precio de un turno de cualquier largo, como lo calcula la API: tramos del largo del turno de la cancha desde su
 * inicio, cada uno a la franja donde empieza, y un tramo incompleto en proporción (120 min en una cancha de 60 = dos
 * turnos). null si alguna parte cae fuera de horario.
 */
export function rangePriceAt(agenda: Pick<Agenda, 'courts'>, courtId: string, start: Date, end: Date): number | null {
  const court = agenda.courts.find((c) => c.id === courtId);
  if (!court || end <= start) return null;
  const slotMs = court.slotMinutes * 60_000;
  let total = 0;
  for (let t = start.getTime(); t < end.getTime(); t += slotMs) {
    const price = slotPriceAt(agenda, courtId, new Date(t));
    if (price === null) return null;
    total += (price * Math.min(slotMs, end.getTime() - t)) / slotMs;
  }
  return Math.round(total);
}

/** "Se pisa con el bloqueo "Lluvia" (21:00–23:00)." para mostrar antes de guardar. */
export function overlapMessage(b: PanelBooking, timezone: string): string {
  const what =
    b.kind === 'block'
      ? `el bloqueo "${b.blockReason ?? 'sin motivo'}"`
      : `el turno de ${b.customer?.name ?? 'otro cliente'}`;
  return `Se pisa con ${what} (${formatTime(b.startsAt, timezone)}–${formatTime(b.endsAt, timezone)}).`;
}
