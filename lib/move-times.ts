import { TZDate } from '@date-fns/tz';
import { addDays, localDate, minutesInDay } from '@/lib/format';
import { findOverlap } from '@/lib/manual-slot';
import { startTimes } from '@/lib/recurring';
import type { Agenda, PanelCourt } from '@/lib/types/panel';

/** Lo que se está cambiando: dónde está hoy (su día, su hora y su cancha) y su reserva, para no taparse a sí mismo. */
export interface MovingFrom {
  /** Su día actual (YYYY-MM-DD, en la zona del club). */
  date: string;
  startsAt: string;
  courtId: string;
  bookingId: string | null;
}

/** El instante de un minuto del día en la zona del club. */
export function instantAt(date: string, minute: number, timezone: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(new TZDate(y, m - 1, d, 0, minute, timezone).getTime());
}

/**
 * La jornada de un turno, como la agenda: el de las 00:30 del sábado de una franja nocturna del viernes es del viernes.
 */
export function jornadaOf(court: Pick<PanelCourt, 'priceRules'>, startsAt: string, timezone: string): string {
  const day = localDate(startsAt, timezone);
  const prev = addDays(day, -1);
  const minute = minutesInDay(startsAt, prev, timezone);
  const dow = new Date(`${prev}T12:00:00Z`).getUTCDay();
  const overnight = court.priceRules.some(
    (r) => r.dayOfWeek === dow && r.endMinute <= r.startMinute && minute < r.endMinute + 1440,
  );
  return overnight ? prev : day;
}

/**
 * A qué horas se puede pasar un turno ese día en esa cancha, y cuáles están ocupadas por otro turno o un bloqueo.
 * Incluye la hora que tiene ahora (mismo día y cancha) aunque no caiga en la grilla. `after`: las de antes (hoy) no se
 * ofrecen. `overnight`: suma la madrugada de las franjas nocturnas (minutos desde 1440; una regla de turno fijo no los admite, una sola fecha sí). Es una ayuda para elegir: la última palabra la tiene la API.
 */
export function freeTimes({
  court,
  from,
  date,
  duration,
  agenda,
  timezone,
  after,
  overnight = false,
}: {
  court: Pick<PanelCourt, 'id' | 'slotMinutes' | 'priceRules'>;
  from: MovingFrom;
  /** El día al que se pasa. */
  date: string;
  duration: number;
  agenda: Agenda | undefined;
  timezone: string;
  after: number;
  overnight?: boolean;
}): { minute: number; busy: boolean }[] {
  const minutes = new Set(startTimes(court, new Date(`${date}T12:00:00Z`).getUTCDay(), { overnight }));
  if (court.id === from.courtId && date === from.date) minutes.add(minutesInDay(from.startsAt, from.date, timezone));
  const others = agenda && { ...agenda, bookings: agenda.bookings.filter((b) => b.id !== from.bookingId) };
  return [...minutes]
    .filter((m) => m > after)
    .sort((a, b) => a - b)
    .map((minute) => {
      const start = instantAt(date, minute, timezone);
      const end = new Date(start.getTime() + duration * 60_000);
      return { minute, busy: !!others && findOverlap(others, court.id, start, end) !== null };
    });
}
