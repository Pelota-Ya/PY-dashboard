import { describe, expect, it } from 'vitest';
import { canStart, courtsNow, hasLiveTurns, inPlay, occupiedUntil, startCorrections, turnState } from './turn-timer';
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
  recurringBookingId: null,
  recurringRequest: null,
  customerTier: 'known',
  approvedAt: null,
  startedAt: null,
  endedAt: null,
  cancelReason: null,
  submittedName: null,
  nameMismatch: false,
  customer: { id: 'cu', name: 'Martín Gómez', phone: '+5491123456789', tier: 'known', strikes: 0 },
  ...over,
});
const court = (id: string, name: string) => ({ id, name, sportCode: 'futbol5', slotMinutes: 60, slots: [] });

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

  it('la barra en vivo muestra primero el pasado', () => {
    expect(inPlay(agenda, at('21:35')).map((r) => r.current.booking.id)).toEqual(['juan', 'martin']);
  });
});

describe('startCorrections', () => {
  it('ofrece hace 5, hace 10 y a la hora, sin la hora actual ni fuera de rango', () => {
    const b = booking({ startedAt: iso('21:35') });
    expect(startCorrections(b, at('21:35')).map((o) => [o.label, o.at])).toEqual([
      ["Hace 5'", at('21:30')],
      ["Hace 10'", at('21:25')],
      ['A la hora', at('21:00')],
    ]);
    // A las 20:50 (llegaron temprano) "a la hora" sería futuro y "hace 10'" antes de los 15 min.
    expect(startCorrections(booking({ startedAt: iso('20:50') }), at('20:50')).map((o) => o.label)).toEqual([
      "Hace 5'",
    ]);
  });

  it('con el turno ya terminado solo queda "a la hora"', () => {
    const b = booking({ startedAt: iso('21:20') }); // termina 22:20
    expect(startCorrections(b, at('22:30')).map((o) => o.label)).toEqual(['A la hora']);
  });
});

describe('occupiedUntil', () => {
  it('el turno siguiente sabe que la cancha está ocupada hasta el fin real del anterior', () => {
    const prev = booking({ id: 'p', startedAt: iso('21:12') });
    const next = booking({ id: 'n', startsAt: iso('22:00'), endsAt: iso('23:00') });
    expect(occupiedUntil([prev, next], next, at('21:35'))).toEqual(at('22:12'));
    expect(occupiedUntil([booking({ id: 'p', startedAt: iso('21:00') }), next], next, at('21:35'))).toBeNull();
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
