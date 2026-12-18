import { describe, expect, it } from 'vitest';
import { buildEntries, countCancelled, fullHours, hourKey, plural, shortCourtName, summarize } from './agenda';
import { formatPhone, minutesInDay } from './format';
import { NO_PAYMENT } from './payments.fixture';
import type { Agenda, PanelBooking } from './types/panel';

const TZ = 'America/Argentina/Buenos_Aires';
const booking = (over: Partial<PanelBooking>): PanelBooking => ({
  id: 'b',
  courtId: 'c1',
  startsAt: '2026-12-01T23:00:00.000Z',
  endsAt: '2026-12-02T00:00:00.000Z',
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
  submittedName: 'Martín',
  nameMismatch: false,
  ...NO_PAYMENT,
  customer: { id: 'cu1', name: 'Martín', phone: '+5491123456789', tier: 'known', strikes: 0 },
  ...over,
});

const agenda: Agenda = {
  date: '2026-12-01',
  timezone: TZ,
  courts: [
    {
      id: 'c1',
      name: 'Cancha 1',
      sportCode: 'futbol5',
      slotMinutes: 60,
      autoStart: false,
      slots: [
        { startsAt: '2026-12-01T23:00:00.000Z', endsAt: '2026-12-02T00:00:00.000Z', price: 38000, free: false },
        { startsAt: '2026-12-02T00:00:00.000Z', endsAt: '2026-12-02T01:00:00.000Z', price: 38000, free: true },
      ],
    },
    {
      id: 'c2',
      name: 'Cancha 2',
      sportCode: 'futbol5',
      slotMinutes: 60,
      autoStart: false,
      slots: [{ startsAt: '2026-12-01T23:00:00.000Z', endsAt: '2026-12-02T00:00:00.000Z', price: 38000, free: false }],
    },
  ],
  bookings: [
    booking({ id: 'web' }),
    booking({
      id: 'blk',
      courtId: 'c2',
      kind: 'block',
      source: 'manual',
      price: null,
      customer: null,
      blockReason: 'Lluvia',
    }),
    booking({ id: 'cxl', courtId: 'c1', status: 'cancelled', startsAt: '2026-12-02T00:00:00.000Z' }),
  ],
  recurringConflicts: [],
};

describe('buildEntries', () => {
  it('ordena por hora y por cancha, y muestra los huecos libres', () => {
    expect(buildEntries(agenda).map((e) => (e.type === 'free' ? `libre ${e.courtName}` : e.booking.id))).toEqual([
      'web',
      'blk',
      'libre Cancha 1',
    ]);
  });
  it('las canceladas se ocultan salvo que se pidan', () => {
    expect(
      buildEntries(agenda, { showCancelled: true }).some((e) => e.type === 'booking' && e.booking.id === 'cxl'),
    ).toBe(true);
  });
  it('cuenta las canceladas del día, o de una cancha', () => {
    expect(countCancelled(agenda)).toBe(1);
    expect(countCancelled(agenda, 'c1')).toBe(1);
    expect(countCancelled(agenda, 'c2')).toBe(0);
  });
  it('no muestra huecos libres que ya empezaron', () => {
    const now = new Date('2026-12-02T00:30:00.000Z');
    expect(buildEntries(agenda, { now }).some((e) => e.type === 'free')).toBe(false);
  });
  it('filtra por cancha', () => {
    expect(buildEntries(agenda, { courtId: 'c2' }).map((e) => e.courtId)).toEqual(['c2']);
  });
});

describe('summarize', () => {
  it('cuenta turnos confirmados (no bloqueos ni cancelados), libres y lo estimado', () => {
    expect(summarize(agenda)).toEqual({ bookings: 1, free: 1, estimated: 38000 });
  });

  it('los turnos ya jugados siguen contando; los pendientes cuentan pero no suman plata; "no vino" no cuenta', () => {
    const day: Agenda = {
      ...agenda,
      bookings: [
        booking({ id: 'jugado', status: 'completed', price: 30000 }),
        booking({ id: 'pendiente', status: 'pending_approval', price: 20000 }),
        booking({ id: 'faltó', status: 'no_show', price: 10000 }),
      ],
    };
    expect(summarize(day)).toMatchObject({ bookings: 2, estimated: 30000 });
  });
});

describe('plural', () => {
  it('singular solo con 1', () => {
    expect(plural(1, 'turno', 'turnos')).toBe('turno');
    expect(plural(0, 'turno', 'turnos')).toBe('turnos');
    expect(plural(2, 'libre', 'libres')).toBe('libres');
  });
});

describe('formatos del panel', () => {
  it('teléfono legible', () => expect(formatPhone('+5491123456789')).toBe('11 2345-6789'));
  it('un turno a las 00:00 del día siguiente se ubica después de las 23', () => {
    expect(minutesInDay('2026-12-02T03:00:00.000Z', '2026-12-01', TZ)).toBe(24 * 60);
  });
});

describe('shortCourtName', () => {
  it('abrevia la primera palabra cuando la sigue un número', () => {
    expect(shortCourtName('Cancha 1')).toBe('C1');
    expect(shortCourtName('Cancha 4 Techada')).toBe('C4 Techada');
    expect(shortCourtName('Pádel 2 Cristal')).toBe('P2 Cristal');
    expect(shortCourtName('tenis 3')).toBe('T3');
  });
  it('deja igual los nombres sin número después de la primera palabra', () => {
    expect(shortCourtName('Central')).toBe('Central');
    expect(shortCourtName('La Bombonera')).toBe('La Bombonera');
    expect(shortCourtName('5 Techada')).toBe('5 Techada');
  });
});

describe('fullHours', () => {
  const slot = (startsAt: string, free: boolean) => ({
    startsAt,
    endsAt: new Date(new Date(startsAt).getTime() + 3_600_000).toISOString(),
    price: 38000,
    free,
  });
  const court = (id: string, slots: ReturnType<typeof slot>[]) => ({
    id,
    name: id,
    sportCode: 'futbol5',
    slotMinutes: 60,
    autoStart: false,
    slots,
  });
  // 20:00 y 21:00 en Buenos Aires (UTC-3).
  const at20 = '2026-12-01T23:00:00.000Z';
  const at21 = '2026-12-02T00:00:00.000Z';
  const day = (courts: Agenda['courts']): Agenda => ({ ...agenda, courts, bookings: [] });

  it('marca la hora en la que todas las canchas están ocupadas', () => {
    const a = day([
      court('c1', [slot(at20, false), slot(at21, true)]),
      court('c2', [slot(at20, false), slot(at21, false)]),
    ]);
    expect([...fullHours(a)]).toEqual(['20:00']);
  });

  it('no la marca si queda una cancha libre', () => {
    const a = day([court('c1', [slot(at20, false)]), court('c2', [slot(at20, true)])]);
    expect(fullHours(a).size).toBe(0);
  });

  it('solo cuenta las canchas que abren a esa hora', () => {
    // c2 cierra a las 21: a esa hora solo juega c1, que está ocupada.
    const a = day([court('c1', [slot(at20, true), slot(at21, false)]), court('c2', [slot(at20, false)])]);
    expect([...fullHours(a)]).toEqual(['21:00']);
  });

  it('cuenta los horarios que no empiezan en punto dentro de su hora', () => {
    const at2130 = '2026-12-02T00:30:00.000Z';
    const a = day([court('c1', [slot(at21, false)]), court('p1', [slot(at2130, false)])]);
    expect([...fullHours(a)]).toEqual(['21:00']);
    const b = day([court('c1', [slot(at21, false)]), court('p1', [slot(at2130, true)])]);
    expect(fullHours(b).size).toBe(0);
  });

  it('no marca una hora que ya pasó entera', () => {
    const a = day([court('c1', [slot(at20, false), slot(at21, false)])]);
    expect([...fullHours(a, new Date('2026-12-01T23:30:00.000Z'))]).toEqual(['21:00']);
  });

  it('después de medianoche la hora lleva el día, como en la lista', () => {
    const at01 = '2026-12-02T04:00:00.000Z'; // 01:00 del miércoles 2 en Buenos Aires
    const a = day([court('c1', [slot(at01, false)])]);
    expect([...fullHours(a)]).toEqual([hourKey(at01, '2026-12-01', TZ)]);
    expect(hourKey(at01, '2026-12-01', TZ)).toMatch(/^01:00 \(/);
  });
});
