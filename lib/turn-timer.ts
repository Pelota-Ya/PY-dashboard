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
  return agenda.bookings.some((b) => turnState(b, now, null) !== null);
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

/**
 * Estado del contador de un turno, o null si no hay nada que mostrar (bloqueo, cancelado, todavía lejos, o un turno
 * pasado que ya no importa). El fin real es `startedAt + (endsAt − startsAt)`: el turno se juega completo aunque se
 * pise con el siguiente, y `overlap` dice cuántos minutos se pisa.
 */
export function turnState(b: PanelBooking, now: Date, next: PanelBooking | null): TurnState | null {
  // "Terminó": se fueron, la cancha quedó libre.
  if (b.kind !== 'booking' || !STARTABLE.has(b.status) || (b.startedAt && b.endedAt)) return null;
  if (!b.startedAt)
    return canStart(b, now) ? { kind: 'waiting', late: Math.floor((now.getTime() - t(b.startsAt)) / MIN) } : null;
  const length = t(b.endsAt) - t(b.startsAt);
  const end = realEnd(b)!.getTime();
  const overlap = next ? Math.max(0, Math.round((end - t(next.startsAt)) / MIN)) : 0;
  const ms = end - now.getTime();
  if (ms > 0) {
    // Tope en la duración: con el reloj del celular unos segundos atrasado, recién marcado decía 61 de 60.
    const left = Math.min(Math.ceil(ms / MIN), Math.round(length / MIN));
    const progress = Math.min(1, Math.max(0, 1 - ms / length));
    return { kind: left <= SOON_MIN ? 'soon' : 'playing', left, endsAt: new Date(end), progress, overlap };
  }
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

/** Una fila por cancha para la vista "Canchas", ordenadas por urgencia (las libres al final, en el orden del club). */
export function courtsNow(agenda: Agenda, now: Date): CourtNow[] {
  const rows = agenda.courts.map((court, i): CourtNow & { i: number } => {
    const own = agenda.bookings
      .filter((b) => b.courtId === court.id && ACTIVE.has(b.status))
      .sort((x, y) => t(x.startsAt) - t(y.startsAt));
    const withState = own
      .map((booking) => ({ booking, state: turnState(booking, now, nextOnCourt(agenda.bookings, booking)) }))
      .filter((x): x is { booking: PanelBooking; state: TurnState } => x.state !== null);
    // Primero lo que ya empezó (en juego o pasado); si no hay, el que está esperando.
    const current = withState.find((x) => x.state.kind !== 'waiting') ?? withState[0] ?? null;
    const next = current
      ? nextOnCourt(agenda.bookings, current.booking)
      : (own.find((b) => t(b.startsAt) > now.getTime()) ?? null);
    return { court, current, next, nextStartable: !!current && !!next && canStart(next, now), i };
  });
  return rows.sort((a, b) => {
    if (a.current && b.current) return compareUrgency(a.current.state, b.current.state) || a.i - b.i;
    if (a.current || b.current) return a.current ? -1 : 1;
    return a.i - b.i;
  });
}

/** Los que están en juego o pasados (no esperando), del más urgente al menos: la barra en vivo muestra el primero. */
export function inPlay(agenda: Agenda, now: Date) {
  return courtsNow(agenda, now).filter(
    (r): r is CourtNow & { current: NonNullable<CourtNow['current']> } =>
      !!r.current && r.current.state.kind !== 'waiting',
  );
}

/**
 * "Hace 5' (21:30)", "Hace 10'", "A la hora (21:00)": correcciones rápidas que la API acepta, sin repetir la actual.
 * Cuando el turno ya terminó, "Ahora" / "Hace N'" no tienen sentido: queda solo "A la hora".
 */
export function startCorrections(b: PanelBooking, now: Date): { label: string; at: Date }[] {
  const earliest = t(b.startsAt) - START_EARLY_MIN * MIN;
  const current = b.startedAt ? t(b.startedAt) : now.getTime();
  const ended = now.getTime() >= (realEnd(b)?.getTime() ?? t(b.endsAt));
  const all = [
    { label: 'Ahora', at: new Date(Math.floor(now.getTime() / MIN) * MIN) },
    { label: "Hace 5'", at: new Date(Math.floor(now.getTime() / MIN) * MIN - 5 * MIN) },
    { label: "Hace 10'", at: new Date(Math.floor(now.getTime() / MIN) * MIN - 10 * MIN) },
    { label: 'A la hora', at: new Date(t(b.startsAt)) },
  ];
  const options = ended ? all.slice(3) : all;
  return options.filter(
    (o, i, all) =>
      o.at.getTime() >= earliest &&
      o.at.getTime() <= now.getTime() &&
      o.at.getTime() < t(b.endsAt) &&
      Math.abs(o.at.getTime() - current) >= MIN &&
      all.findIndex((x) => x.at.getTime() === o.at.getTime()) === i,
  );
}

/**
 * Para un turno que todavía no empezó: si el anterior de la cancha empezó tarde y su fin real lo pisa, hasta qué hora
 * está ocupada la cancha ("Cancha ocupada hasta 22:12"). null si no se pisa.
 */
export function occupiedUntil(bookings: PanelBooking[], b: PanelBooking, now: Date): Date | null {
  if (b.startedAt || b.kind !== 'booking') return null;
  for (const prev of bookings) {
    if (prev.courtId !== b.courtId || prev.id === b.id || !prev.startedAt) continue;
    if (nextOnCourt(bookings, prev)?.id !== b.id) continue;
    const s = turnState(prev, now, b);
    if (s && s.kind !== 'waiting' && s.overlap > 0) return s.endsAt;
  }
  return null;
}
