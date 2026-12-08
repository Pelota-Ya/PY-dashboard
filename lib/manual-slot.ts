import { formatTime, localDate } from '@/lib/format';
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
 * El día elegido en el formulario (día + hora) con sus dos jornadas: la madrugada de este día puede ser de la jornada
 * de AYER (cancha abierta de 09:00 a 08:00) y un turno de 23:00 de 120 min sigue en la de HOY pasada la medianoche.
 * Los avisos (cerrada, se pisa, precio) miran todo; la grilla muestra solo los horarios de ese día (`slotsOn`).
 */
export function calendarDay(current: Agenda, previous: Agenda): Agenda {
  return {
    ...current,
    courts: current.courts.map((c) => ({
      ...c,
      slots: [...(previous.courts.find((p) => p.id === c.id)?.slots ?? []), ...c.slots].sort(
        (a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt),
      ),
    })),
    bookings: [...previous.bookings, ...current.bookings.filter((b) => !previous.bookings.some((p) => p.id === b.id))],
  };
}

/** Los horarios de la cancha que empiezan ese día de calendario (sin la madrugada del día siguiente). */
export function slotsOn(agenda: Agenda, courtId: string, date: string) {
  return (agenda.courts.find((c) => c.id === courtId)?.slots ?? []).filter(
    (s) => localDate(s.startsAt, agenda.timezone) === date,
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
export function slotPriceAt(agenda: Agenda, courtId: string, start: Date): number | null {
  const t = start.getTime();
  const slot = agenda.courts
    .find((c) => c.id === courtId)
    ?.slots.find((s) => new Date(s.startsAt).getTime() <= t && t < new Date(s.endsAt).getTime());
  return slot ? slot.price : null;
}

/** "Se pisa con el bloqueo "Lluvia" (21:00–23:00)." para mostrar antes de guardar. */
export function overlapMessage(b: PanelBooking, timezone: string): string {
  const what =
    b.kind === 'block'
      ? `el bloqueo "${b.blockReason ?? 'sin motivo'}"`
      : `el turno de ${b.customer?.name ?? 'otro cliente'}`;
  return `Se pisa con ${what} (${formatTime(b.startsAt, timezone)}–${formatTime(b.endsAt, timezone)}).`;
}
