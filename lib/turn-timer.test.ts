import { describe, expect, it } from 'vitest';
import { canStart, courtsNow, hasLiveTurns, lateStart, turnState } from './turn-timer';
import { NO_PAYMENT } from './payments.fixture';
import type { Agenda, PanelBooking } from './types/panel';

// Martes 2/12/2026, hora argentina (-03:00).
const at = (hhmm: string) => new Date(`2026-12-02T${hhmm}:00-03:00`);
const iso = (hhmm: string) => at(hhmm).toISOString();
const booking = (over: Partial<PanelBooking>): PanelBooking => ({
  id: 'b',
  courtId: 'c1',
  startsAt: iso('21:00'),
  endsAt: iso('22:00'),
  status: 'confirmed',
  kind: 'booking',
  source: 'web',
  code: 'LA-AAAA',
  price: 38000,
  blockReason: null,
  blockGroupId: null,
  recurringBookingId: null,
  occurrenceDate: null,
  moved: false,
  lastMove: null,
  cancellation: null,
  recurringRequest: null,
  customerTier: 'known',
  approvedAt: null,
  startedAt: null,
  endedAt: null,
  cancelReason: null,
  submittedName: null,
  nameMismatch: false,
  ...NO_PAYMENT,
  customer: { id: 'cu', name: 'Martín Gómez', phone: '+5491123456789', tier: 'known', strikes: 0 },
  ...over,
});
const court = (id: string, name: string, autoStart = false) => ({
  id,
  name,
  sportCode: 'futbol5',
  slotMinutes: 60,
  autoStart,
  slots: [],
});

describe('turnState', () => {
  it('recién pasado muestra +1, nunca +0', () => {
    const s = turnState(booking({ startedAt: iso('21:00') }), new Date(at('22:00').getTime() + 20_000), null);
    expect(s).toMatchObject({ kind: 'over', over: 1 });
  });

  it('"Terminó": el turno pasado deja de mostrarse y la cancha queda con el siguiente', () => {
    const played = booking({ startedAt: iso('21:00'), endedAt: iso('22:10') });
    expect(turnState(played, at('22:10'), null)).toBeNull();
    const next = booking({ id: 'n', startsAt: iso('22:00'), endsAt: iso('23:00') });
    const agenda = {
      date: '2026-12-02',
      timezone: 'America/Argentina/Buenos_Aires',
      courts: [court('c1', 'Cancha 1')],
      bookings: [played, next],
      recurringConflicts: [],
    } as Agenda;
    const [row] = courtsNow(agenda, at('22:10'));
    expect(row.current?.booking.id).toBe('n');
    expect(row.current?.state).toMatchObject({ kind: 'waiting', late: 10 });
  });

  it('"Empezó" a las 21:12 en un turno de 60 min termina a las 22:12', () => {
    const s = turnState(booking({ startedAt: iso('21:12') }), at('21:35'), null);
    expect(s).toMatchObject({ kind: 'playing', left: 37, endsAt: at('22:12'), overlap: 0 });
  });

  it('recién marcado con el reloj un poco atrasado no pasa de la duración del turno', () => {
    const s = turnState(booking({ startedAt: iso('21:12') }), new Date(at('21:12').getTime() - 20_000), null);
    expect(s).toMatchObject({ kind: 'playing', left: 60 });
  });

  it('en los últimos 5 minutos está por terminar', () => {
    expect(turnState(booking({ startedAt: iso('21:00') }), at('21:56'), null)).toMatchObject({ kind: 'soon', left: 4 });
  });

  it('después del fin cuenta los minutos pasados', () => {
    expect(turnState(booking({ startedAt: iso('21:00') }), at('22:04'), null)).toMatchObject({ kind: 'over', over: 4 });
  });

  it('un pasado deja de verse a los 30 min o cuando empieza el siguiente de la cancha', () => {
    const b = booking({ startedAt: iso('21:00') });
    expect(turnState(b, at('22:30'), null)).toBeNull();
    const next = booking({ id: 'n', startsAt: iso('22:00'), endsAt: iso('23:00'), startedAt: iso('22:03') });
    expect(turnState(b, at('22:05'), next)).toBeNull();
  });

  it('avisa cuántos minutos se pisa con el siguiente, sin cortar el turno', () => {
    const next = booking({ id: 'n', startsAt: iso('22:00'), endsAt: iso('23:00') });
    expect(turnState(booking({ startedAt: iso('21:12') }), at('21:35'), next)).toMatchObject({
      kind: 'playing',
      endsAt: at('22:12'),
      overlap: 12,
    });
  });

  it('esperando desde 15 min antes, con los minutos de atraso', () => {
    expect(turnState(booking({}), at('20:44'), null)).toBeNull();
    expect(turnState(booking({}), at('20:50'), null)).toEqual({ kind: 'waiting', late: -10 });
    expect(turnState(booking({}), at('21:35'), null)).toEqual({ kind: 'waiting', late: 35 });
    expect(turnState(booking({}), at('22:00'), null)).toBeNull();
  });

  it('bloqueos, cancelados, pendientes y "no vino" no tienen contador', () => {
    for (const over of [
      { kind: 'block' as const },
      { status: 'cancelled' as const },
      { status: 'pending_approval' as const },
      { status: 'no_show' as const },
    ])
      expect(turnState(booking(over), at('21:10'), null)).toBeNull();
    expect(canStart(booking({ status: 'pending_approval' }), at('21:10'))).toBe(false);
  });
});

describe('courtsNow', () => {
  const agenda: Agenda = {
    date: '2026-12-02',
    timezone: 'America/Argentina/Buenos_Aires',
    courts: [court('c1', 'Cancha 1'), court('c2', 'Cancha 2'), court('c3', 'Cancha 3'), court('c4', 'Cancha 4')],
    bookings: [
      booking({ id: 'martin', courtId: 'c1', startedAt: iso('21:12') }),
      booking({ id: 'laburo', courtId: 'c1', startsAt: iso('22:00'), endsAt: iso('23:00'), source: 'recurring' }),
      booking({ id: 'rodrigo', courtId: 'c2' }),
      booking({ id: 'juan', courtId: 'c3', startsAt: iso('20:30'), endsAt: iso('21:30'), startedAt: iso('20:31') }),
      booking({ id: 'carla', courtId: 'c3', startsAt: iso('22:00'), endsAt: iso('23:00') }),
    ],
    recurringConflicts: [],
  };

  it('ordena por urgencia: pasado, en juego, esperando y libres al final', () => {
    const rows = courtsNow(agenda, at('21:35'));
    expect(rows.map((r) => [r.court.name, r.current?.booking.id ?? null, r.next?.id ?? null])).toEqual([
      ['Cancha 3', 'juan', 'carla'],
      ['Cancha 1', 'martin', 'laburo'],
      ['Cancha 2', 'rodrigo', null],
      ['Cancha 4', null, null],
    ]);
  });

  it('con el anterior pasado, el siguiente se puede empezar desde 15 min antes', () => {
    const c3 = courtsNow(agenda, at('21:50')).find((r) => r.court.id === 'c3')!;
    expect(c3).toMatchObject({ current: { booking: { id: 'juan' } }, nextStartable: true });
  });
});

describe('hasLiveTurns', () => {
  it('un turno de 23:30 a 00:30 sigue en vivo después de medianoche (la jornada de ayer)', () => {
    const late = booking({
      startsAt: iso('23:30'),
      endsAt: new Date(at('23:30').getTime() + 3600_000).toISOString(),
      startedAt: iso('23:40'),
    });
    const agenda: Agenda = {
      date: '2026-12-02',
      timezone: 'America/Argentina/Buenos_Aires',
      courts: [],
      bookings: [late],
      recurringConflicts: [],
    };
    expect(hasLiveTurns(agenda, new Date(at('23:30').getTime() + 35 * 60_000))).toBe(true);
    expect(hasLiveTurns(agenda, new Date(at('23:30').getTime() + 3 * 3600_000))).toBe(false);
  });
});

describe('cancha automática', () => {
  const next = booking({ id: 'n', startsAt: iso('22:00'), endsAt: iso('23:00') });
  const agenda = (...bookings: PanelBooking[]): Agenda => ({
    date: '2026-12-02',
    timezone: 'America/Argentina/Buenos_Aires',
    courts: [court('c1', 'Cancha 1', true)],
    bookings,
    recurringConflicts: [],
  });

  it('arranca sola a la hora reservada, ni antes ni después', () => {
    expect(turnState(booking({}), at('20:59'), null, true)).toEqual({ kind: 'waiting', late: -1 });
    expect(turnState(booking({}), at('21:00'), null, true)).toMatchObject({ kind: 'playing', left: 60 });
    expect(turnState(booking({}), at('21:56'), null, true)).toMatchObject({ kind: 'soon', left: 4 });
    expect(turnState(booking({ status: 'no_show' }), at('21:10'), null, true)).toBeNull();
    expect(turnState(booking({ status: 'pending_approval' }), at('21:10'), null, true)).toBeNull();
  });

  it('al terminar queda libre o sigue el próximo, nunca "pasado"', () => {
    expect(turnState(booking({}), at('22:00'), null, true)).toBeNull();
    expect(turnState(booking({ startedAt: iso('21:00') }), at('22:04'), null, true)).toBeNull();
    const [row] = courtsNow(agenda(booking({}), next), at('22:00'));
    expect(row.current).toMatchObject({ booking: { id: 'n' }, state: { kind: 'playing', left: 60 } });
  });

  it('si empezaron más tarde juega completo, y el que sigue ya arrancó solo', () => {
    const late = booking({ startedAt: iso('21:12') });
    const [row] = courtsNow(agenda(late, next), at('22:05'));
    expect(row).toMatchObject({
      current: { booking: { id: 'b' }, state: { left: 7, overlap: 12 } },
      nextStartable: false,
    });
    expect(courtsNow(agenda(late, next), at('22:12'))[0].current?.booking.id).toBe('n');
  });

  it('un turno que arrancó solo cuenta como en vivo hasta que termina', () => {
    expect(hasLiveTurns(agenda(booking({})), at('21:30'))).toBe(true);
    expect(hasLiveTurns(agenda(booking({ startedAt: iso('21:00') })), at('22:01'))).toBe(false);
  });
});

describe('lateStart', () => {
  const tz = 'America/Argentina/Buenos_Aires';
  it('solo acepta una hora entre el inicio reservado y ahora', () => {
    expect(lateStart(booking({}), '21:12', at('21:20'), tz)).toEqual(at('21:12'));
    expect(lateStart(booking({}), '21:21', at('21:20'), tz)).toBeNull();
    expect(lateStart(booking({}), '20:59', at('21:20'), tz)).toBeNull();
    expect(lateStart(booking({}), '', at('21:20'), tz)).toBeNull();
  });

  it('un turno de 23:30 a 00:30 pudo empezar a las 00:05 del otro día', () => {
    const b = booking({ startsAt: iso('23:30'), endsAt: '2026-12-03T03:30:00.000Z' });
    const now = new Date('2026-12-03T03:10:00.000Z');
    expect(lateStart(b, '00:05', now, tz)?.toISOString()).toBe('2026-12-03T03:05:00.000Z');
    expect(lateStart(b, '23:40', now, tz)).toEqual(at('23:40'));
  });
});
