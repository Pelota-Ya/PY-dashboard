import { describe, expect, it } from 'vitest';
import { type MoveTarget, moveTargetOfBooking, moveTimes } from '@/lib/recurring-move';
import type { Agenda, PanelBooking } from '@/lib/types/panel';

const TZ = 'America/Argentina/Buenos_Aires';
const h = (n: number) => n * 60;
const at = (time: string) => new Date(`2026-12-14T${time}:00-03:00`).toISOString();
// 2026-12-14 es lunes.
const court = {
  id: 'c1',
  slotMinutes: 60,
  priceRules: [{ id: 'p', dayOfWeek: 1, startMinute: h(19), endMinute: 0, price: 30000 }],
};
const booking = (id: string, from: string, to: string, extra: Partial<PanelBooking> = {}) =>
  ({ id, courtId: 'c1', status: 'confirmed', startsAt: at(from), endsAt: at(to), ...extra }) as PanelBooking;
const target: MoveTarget = {
  recurringId: 'r1',
  title: 'Los del lunes',
  customer: { name: 'Juan', phone: '+5491100000000' },
  date: '2026-12-14',
  startsAt: at('21:00'),
  endsAt: at('22:00'),
  courtId: 'c1',
  bookingId: 'mine',
};
const times = (bookings: PanelBooking[], extra: { duration?: number; after?: number; target?: MoveTarget } = {}) =>
  moveTimes({
    court,
    target,
    duration: 60,
    agenda: { bookings } as Agenda,
    timezone: TZ,
    after: -1,
    ...extra,
  }).map((t) => `${t.minute / 60}${t.busy ? ' ocupada' : ''}`);

describe('moveTimes', () => {
  it('en una franja hasta las 2 suma la madrugada de esa noche', () => {
    const night = { ...court, priceRules: [{ id: 'p', dayOfWeek: 1, startMinute: h(19), endMinute: h(2), price: 1 }] };
    expect(
      moveTimes({
        court: night,
        target,
        duration: 60,
        agenda: { bookings: [] } as unknown as Agenda,
        timezone: TZ,
        after: -1,
      }).map((t) => t.minute / 60),
    ).toEqual([19, 20, 21, 22, 23, 24, 25]);
  });

  it('marca las horas ocupadas, sin contar su propia reserva ni las canceladas', () => {
    const list = [
      booking('mine', '21:00', '22:00'),
      booking('otra', '22:00', '23:00'),
      booking('no', '19:00', '20:00', { status: 'cancelled' }),
    ];
    expect(times(list)).toEqual(['19', '20', '21', '22 ocupada', '23']);
  });

  it('con un turno más largo también choca la hora anterior', () => {
    expect(times([booking('otra', '22:00', '23:00')], { duration: 120 })).toEqual([
      '19',
      '20',
      '21 ocupada',
      '22 ocupada',
      '23',
    ]);
  });

  it('hoy no ofrece las horas que ya pasaron, y suma la actual aunque no esté en la grilla', () => {
    const odd = { ...target, startsAt: at('21:30'), endsAt: at('22:30') };
    expect(times([], { target: odd, after: h(20) })).toEqual(['21', '21.5', '22', '23']);
  });
});

describe('moveTargetOfBooking', () => {
  const now = new Date(at('10:00'));
  const fixed = booking('b', '21:00', '22:00', {
    recurringBookingId: 'r1',
    occurrenceDate: '2026-12-14',
    startedAt: null,
    customer: { id: 'x', name: 'Juan', phone: '+5491100000000', tier: null, strikes: null },
  });

  it('una fecha de turno fijo por jugar se puede cambiar', () => {
    expect(moveTargetOfBooking(fixed, now)).toMatchObject({ recurringId: 'r1', date: '2026-12-14', bookingId: 'b' });
  });

  it('una reserva suelta, cancelada, empezada o pasada, no', () => {
    expect(moveTargetOfBooking({ ...fixed, recurringBookingId: null }, now)).toBeNull();
    expect(moveTargetOfBooking({ ...fixed, status: 'cancelled' }, now)).toBeNull();
    expect(moveTargetOfBooking({ ...fixed, startedAt: at('20:55') }, now)).toBeNull();
    expect(moveTargetOfBooking(fixed, new Date(at('21:00')))).toBeNull();
  });
});
