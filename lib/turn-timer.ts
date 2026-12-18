import { addDays, localDate } from '@/lib/format';
import { instantAt } from '@/lib/move-times';
import type { Agenda, PanelBooking } from '@/lib/types/panel';

/** Igual que la API: "Empezó" se puede marcar desde 15 min antes del turno. */
export const START_EARLY_MIN = 15;
/** Últimos minutos: el contador se pone amarillo. */
export const SOON_MIN = 5;
/** Un turno pasado deja de mostrarse 30 min después de su fin real (o cuando empieza el siguiente de la cancha). */
export const GONE_AFTER_MIN = 30;

const MIN = 60_000;
const ACTIVE = new Set<PanelBooking['status']>(['confirmed', 'pending_approval', 'completed']);
const STARTABLE = new Set<PanelBooking['status']>(['confirmed', 'completed']);

export type TurnState =
  /** Todavía no marcaron "Empezó"; `late` = minutos desde la hora reservada (negativo si falta). */
  | { kind: 'waiting'; late: number }
  /** `left` = minutos que faltan (redondeado para arriba); `over` = minutos pasados. */
  | { kind: 'playing' | 'soon'; left: number; endsAt: Date; progress: number; overlap: number }
  | { kind: 'over'; over: number; endsAt: Date; progress: 1; overlap: number };

const t = (iso: string) => new Date(iso).getTime();

/** El turno activo siguiente en la misma cancha (reserva o bloqueo), o null. */
export function nextOnCourt(bookings: PanelBooking[], b: PanelBooking): PanelBooking | null {
  return (
    bookings
      .filter((x) => x.id !== b.id && x.courtId === b.courtId && ACTIVE.has(x.status) && t(x.startsAt) >= t(b.endsAt))
      .sort((x, y) => t(x.startsAt) - t(y.startsAt))[0] ?? null
  );
}

/** Igual que la API: "Empezó" y su corrección valen para turnos de hasta 7 días atrás. */
export const START_MAX_AGE_MS = 7 * 24 * 3600_000;

/** Fin real del turno: la hora en que empezaron más la duración reservada. */
export function realEnd(b: Pick<PanelBooking, 'startedAt' | 'startsAt' | 'endsAt'>): Date | null {
  return b.startedAt ? new Date(t(b.startedAt) + (t(b.endsAt) - t(b.startsAt))) : null;
}

/** Hay algún turno con contador (esperando, en juego o recién pasado): la jornada está "en vivo". */
export function hasLiveTurns(agenda: Agenda, now: Date): boolean {
  const auto = new Set(agenda.courts.filter((c) => c.autoStart).map((c) => c.id));
  return agenda.bookings.some((b) => turnState(b, now, null, auto.has(b.courtId)) !== null);
}

/** Se puede marcar "Empezó" ahora: turno con cliente, activo, sin marcar, desde 15 min antes hasta su fin. */
export function canStart(b: PanelBooking, now: Date): boolean {
  return (
    b.kind === 'booking' &&
    STARTABLE.has(b.status) &&
    !b.startedAt &&
    now.getTime() >= t(b.startsAt) - START_EARLY_MIN * MIN &&
    now.getTime() < t(b.endsAt)
  );
}

/** En una cancha automática (`auto`), el turno arrancó solo: ya es su hora, no terminó y nadie marcó otra cosa. */
export function autoStarted(b: PanelBooking, auto: boolean, now: Date): boolean {
  return auto && canStart(b, now) && now.getTime() >= t(b.startsAt);
}

/**
 * "Empezaron más tarde": el instante de esa hora (HH:MM en la zona del club), o null si no cae entre el inicio
 * reservado y ahora. Un turno que cruza la medianoche puede haber empezado ya del día siguiente.
 */
export function lateStart(b: PanelBooking, time: string, now: Date, timezone: string): Date | null {
  if (!/^\d{2}:\d{2}$/.test(time)) return null;
  const minute = Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  const day = localDate(b.startsAt, timezone);
  return (
    [day, addDays(day, 1)]
      .map((d) => instantAt(d, minute, timezone))
      .find((x) => x.getTime() >= t(b.startsAt) && x <= now && x.getTime() < t(b.endsAt)) ?? null
  );
}

/**
 * Estado del contador de un turno, o null si no hay nada que mostrar (bloqueo, cancelado, todavía lejos, o un turno
 * pasado que ya no importa). El fin real es `startedAt + (endsAt − startsAt)`: el turno se juega completo aunque se
 * pise con el siguiente, y `overlap` dice cuántos minutos se pisa.
 * Con `auto` (cancha automática) arranca a la hora reservada si nadie marcó otra, y al terminar no queda "pasado".
 */
export function turnState(b: PanelBooking, now: Date, next: PanelBooking | null, auto = false): TurnState | null {
  // "Terminó": se fueron, la cancha quedó libre.
  if (b.kind !== 'booking' || !STARTABLE.has(b.status) || (b.startedAt && b.endedAt)) return null;
  const startedAt = b.startedAt ?? (autoStarted(b, auto, now) ? b.startsAt : null);
  if (!startedAt)
    return canStart(b, now) ? { kind: 'waiting', late: Math.floor((now.getTime() - t(b.startsAt)) / MIN) } : null;
  const length = t(b.endsAt) - t(b.startsAt);
  const end = realEnd({ ...b, startedAt })!.getTime();
  const overlap = next ? Math.max(0, Math.round((end - t(next.startsAt)) / MIN)) : 0;
  const ms = end - now.getTime();
  if (ms > 0) {
    // Tope en la duración: con el reloj del celular unos segundos atrasado, recién marcado decía 61 de 60.
    const left = Math.min(Math.ceil(ms / MIN), Math.round(length / MIN));
    const progress = Math.min(1, Math.max(0, 1 - ms / length));
    return { kind: left <= SOON_MIN ? 'soon' : 'playing', left, endsAt: new Date(end), progress, overlap };
  }
  if (auto) return null;
  // Desde el primer segundo pasado ya cuenta 1' (nunca "+0'").
  const over = Math.max(1, Math.ceil(-ms / MIN));
  if (over >= GONE_AFTER_MIN || next?.startedAt) return null;
  return { kind: 'over', over, endsAt: new Date(end), progress: 1, overlap };
}

/** Del más urgente al menos: pasado (el que terminó antes), por terminar, en juego (el que termina antes), esperando. */
const RANK = { over: 0, soon: 1, playing: 2, waiting: 3 } as const;
export function compareUrgency(a: TurnState, b: TurnState): number {
  if (RANK[a.kind] !== RANK[b.kind]) return RANK[a.kind] - RANK[b.kind];
  if (a.kind === 'over' && b.kind === 'over') return b.over - a.over;
  if ((a.kind === 'playing' || a.kind === 'soon') && (b.kind === 'playing' || b.kind === 'soon'))
    return a.left - b.left;
  if (a.kind === 'waiting' && b.kind === 'waiting') return b.late - a.late;
  return 0;
}

export interface CourtNow {
  court: Agenda['courts'][number];
  /** El turno que importa ahora en la cancha (en juego, pasado o esperando), con su estado. */
  current: { booking: PanelBooking; state: TurnState } | null;
  /** El que sigue después de `current` (o el próximo del día si la cancha está libre). */
  next: PanelBooking | null;
  /** El siguiente ya se puede marcar "Empezó" (la cancha sigue con el anterior pasado). */
  nextStartable: boolean;
}

/** Una fila por cancha para Cronómetros, ordenadas por urgencia (las libres al final, en el orden del club). */
export function courtsNow(agenda: Agenda, now: Date): CourtNow[] {
  const rows = agenda.courts.map((court, i): CourtNow & { i: number } => {
    const own = agenda.bookings
      .filter((b) => b.courtId === court.id && ACTIVE.has(b.status))
      .sort((x, y) => t(x.startsAt) - t(y.startsAt));
    const withState = own
      .map((booking) => ({
        booking,
        state: turnState(booking, now, nextOnCourt(agenda.bookings, booking), court.autoStart),
      }))
      .filter((x): x is { booking: PanelBooking; state: TurnState } => x.state !== null);
    // Primero lo que ya empezó (en juego o pasado); si no hay, el que está esperando.
    const current = withState.find((x) => x.state.kind !== 'waiting') ?? withState[0] ?? null;
    const next = current
      ? nextOnCourt(agenda.bookings, current.booking)
      : (own.find((b) => t(b.startsAt) > now.getTime()) ?? null);
    // El que ya arrancó solo no se vuelve a marcar.
    const nextStartable = !!current && !!next && canStart(next, now) && !autoStarted(next, court.autoStart, now);
    return { court, current, next, nextStartable, i };
  });
  return rows.sort((a, b) => {
    if (a.current && b.current) return compareUrgency(a.current.state, b.current.state) || a.i - b.i;
    if (a.current || b.current) return a.current ? -1 : 1;
    return a.i - b.i;
  });
}
