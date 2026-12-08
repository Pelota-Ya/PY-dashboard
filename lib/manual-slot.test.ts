import { describe, expect, it } from 'vitest';
import { calendarDay, findOverlap, slotsOn, overlapMessage, slotPriceAt, withinOpenHours } from './manual-slot';
import type { Agenda, PanelBooking } from './types/panel';

// Martes 1/12 en Argentina (UTC-3): 21:00 local = 00:00 UTC del 2/12.
const L = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(Date.UTC(2026, 11, 1, h + 3, m));
};
const booking = (over: Partial<PanelBooking>): PanelBooking => ({
  id: 'b1',
  courtId: 'c2',
  startsAt: L('21:00').toISOString(),
  endsAt: L('23:00').toISOString(),
  status: 'confirmed',
  kind: 'block',
  source: 'manual',
  code: null,
  price: null,
  blockReason: 'Mantenimiento del césped',
  recurringBookingId: null,
  recurringRequest: null,
  customerTier: null,
  approvedAt: null,
  startedAt: null,
  endedAt: null,
  cancelReason: null,
  submittedName: null,
  nameMismatch: false,
  customer: null,
  ...over,
});
const slots = ['18:00', '19:00', '20:00', '21:00', '22:00'].map((h) => ({
  startsAt: L(h).toISOString(),
  endsAt: new Date(L(h).getTime() + 3600_000).toISOString(),
  price: 38000,
  free: true,
}));
const agenda: Agenda = {
  date: '2026-12-01',
  timezone: 'America/Argentina/Buenos_Aires',
  courts: ['c1', 'c2'].map((id) => ({ id, name: id, sportCode: 'futbol5', slotMinutes: 60, slots })),
  bookings: [booking({})],
  recurringConflicts: [],
};

describe('findOverlap', () => {
  it('un turno a las 21 en la cancha bloqueada se pisa con el bloqueo', () => {
    expect(findOverlap(agenda, 'c2', L('21:00'), L('22:00'))?.blockReason).toBe('Mantenimiento del césped');
    expect(findOverlap(agenda, 'c2', L('22:30'), L('23:30'))).not.toBeNull();
  });

  it('el aviso dice con qué se pisa y a qué hora', () => {
    expect(overlapMessage(booking({}), 'America/Argentina/Buenos_Aires')).toBe(
      'Se pisa con el bloqueo "Mantenimiento del césped" (21:00–23:00).',
    );
  });

  it('pegado antes o después no se pisa (intervalos semiabiertos)', () => {
    expect(findOverlap(agenda, 'c2', L('20:00'), L('21:00'))).toBeNull();
  });

  it('otra cancha, o un turno cancelado, no ocupan', () => {
    expect(findOverlap(agenda, 'c1', L('21:00'), L('22:00'))).toBeNull();
    const cancelled = { ...agenda, bookings: [booking({ status: 'cancelled' })] };
    expect(findOverlap(cancelled, 'c2', L('21:00'), L('22:00'))).toBeNull();
  });

  it('una reserva pendiente de aprobación también ocupa', () => {
    const pending = { ...agenda, bookings: [booking({ status: 'pending_approval', kind: 'booking' })] };
    expect(findOverlap(pending, 'c2', L('21:00'), L('22:00'))).not.toBeNull();
  });
});

describe('withinOpenHours', () => {
  it('dentro del horario, incluso a la media hora', () => {
    expect(withinOpenHours(agenda, 'c1', L('19:30'), L('20:30'))).toBe(true);
  });

  it('antes de abrir o pasado el cierre (23:00), no', () => {
    expect(withinOpenHours(agenda, 'c1', L('17:00'), L('18:00'))).toBe(false);
    expect(withinOpenHours(agenda, 'c1', L('22:30'), L('23:30'))).toBe(false);
  });
});

describe('slotPriceAt', () => {
  const priced: Agenda = {
    ...agenda,
    courts: [
      { ...agenda.courts[0], slots: slots.map((s, i) => ({ ...s, price: i < 2 ? 30000 : 45000, free: i !== 3 })) },
    ],
  };

  it('el precio de la franja donde empieza, aunque el horario esté ocupado', () => {
    expect(slotPriceAt(priced, 'c1', L('18:00'))).toBe(30000);
    expect(slotPriceAt(priced, 'c1', L('21:00'))).toBe(45000);
  });

  it('un horario fuera de la grilla toma el slot que lo contiene', () => {
    expect(slotPriceAt(priced, 'c1', L('19:30'))).toBe(30000);
    expect(slotPriceAt(priced, 'c1', L('20:45'))).toBe(45000);
  });

  it('cerrado u otra cancha: null (no $0)', () => {
    expect(slotPriceAt(priced, 'c1', L('23:00'))).toBeNull();
    expect(slotPriceAt(priced, 'c9', L('19:00'))).toBeNull();
  });
});

describe('calendarDay: el día del formulario arma sus horarios con las dos jornadas', () => {
  // Cancha abierta de 09:00 a 08:00 del día siguiente: la madrugada del martes 8 es de la jornada del lunes 7.
  const TZ = 'America/Argentina/Buenos_Aires';
  const at = (day: number, hh: number) => new Date(Date.UTC(2026, 11, day, hh + 3)).toISOString();
  const slots = (day: number) =>
    Array.from({ length: 23 }, (_, i) => ({
      startsAt: at(day, 9 + i),
      endsAt: at(day, 10 + i),
      price: 1000,
      free: true,
    }));
  const jornada = (date: string, day: number, bookings: PanelBooking[] = []): Agenda => ({
    date,
    timezone: TZ,
    courts: [{ id: 'c1', name: 'Cancha 1', sportCode: 'futbol5', slotMinutes: 60, slots: slots(day) }],
    bookings,
    recurringConflicts: [],
  });
  const madrugada = booking({ id: 'm', courtId: 'c1', startsAt: at(8, 2), endsAt: at(8, 3) });
  const lunes = jornada('2026-12-07', 7, [madrugada]);
  const martes = jornada('2026-12-08', 8);

  it('el martes a las 02:00 está abierto (horario del lunes que pasa la medianoche)', () => {
    const day = calendarDay(martes, lunes);
    expect(withinOpenHours(day, 'c1', new Date(at(8, 2)), new Date(at(8, 3)))).toBe(true);
    expect(withinOpenHours(martes, 'c1', new Date(at(8, 2)), new Date(at(8, 3)))).toBe(false);
  });

  it('los horarios van de 00:00 a 08:00 y de 09:00 a 24:00 de ese día, sin los del día siguiente', () => {
    const day = calendarDay(martes, lunes);
    const s = slotsOn(day, 'c1', '2026-12-08');
    expect(s[0].startsAt).toBe(at(8, 0));
    expect(s.at(-1)!.startsAt).toBe(at(8, 23));
    expect(s).toHaveLength(8 + 15);
  });

  it('un turno de 23:00 de 120 min pasa la medianoche y sigue abierto', () => {
    const day = calendarDay(martes, lunes);
    expect(withinOpenHours(day, 'c1', new Date(at(8, 23)), new Date(at(9, 1)))).toBe(true);
    expect(withinOpenHours(day, 'c1', new Date(at(9, 7)), new Date(at(9, 9)))).toBe(false);
  });

  it('ve los turnos de la madrugada para avisar que se pisan', () => {
    const day = calendarDay(martes, lunes);
    expect(findOverlap(day, 'c1', new Date(at(8, 2)), new Date(at(8, 3)))?.id).toBe('m');
  });
});
