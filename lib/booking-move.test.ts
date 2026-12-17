import { describe, expect, it } from 'vitest';
import { cancelledBy, isMovableBooking, movedBy, priceAfterMove } from '@/lib/booking-move';
import { freeTimes, jornadaOf } from '@/lib/move-times';
import type { Agenda, PanelBooking } from '@/lib/types/panel';

const TZ = 'America/Argentina/Buenos_Aires';
const h = (n: number) => n * 60;
const at = (date: string, time: string) => new Date(`${date}T${time}:00-03:00`).toISOString();
// 2026-12-14 es lunes y 2026-12-17 jueves. La cancha abre de 19 a 24 todos los días.
const court = {
  id: 'c1',
  slotMinutes: 60,
  priceRules: [1, 4].map((d) => ({ id: `p${d}`, dayOfWeek: d, startMinute: h(19), endMinute: 0, price: 30000 })),
};
const booking = (id: string, start: string, end: string, extra: Partial<PanelBooking> = {}) =>
  ({
    id,
    courtId: 'c1',
    kind: 'booking',
    source: 'manual',
    status: 'confirmed',
    customer: { name: 'Juan', phone: '+5491100000000' },
    recurringBookingId: null,
    startedAt: null,
    startsAt: start,
    endsAt: end,
    ...extra,
  }) as PanelBooking;
const mine = booking('mine', at('2026-12-14', '21:30'), at('2026-12-14', '22:30'));
const from = { date: '2026-12-14', startsAt: mine.startsAt, courtId: 'c1', bookingId: 'mine' };
const times = (date: string, bookings: PanelBooking[]) =>
  freeTimes({ court, from, date, duration: 60, agenda: { bookings } as Agenda, timezone: TZ, after: -1 }).map(
    (t) => `${t.minute / 60}${t.busy ? ' ocupada' : ''}`,
  );

describe('freeTimes en otro día', () => {
  it('el mismo día suma su hora actual y no se tapa a sí mismo', () => {
    expect(times('2026-12-14', [mine])).toEqual(['19', '20', '21', '21.5', '22', '23']);
  });

  it('otro día solo ofrece la grilla de la cancha, con las ocupadas de ese día', () => {
    const other = booking('otro', at('2026-12-17', '22:00'), at('2026-12-17', '23:00'));
    expect(times('2026-12-17', [mine, other])).toEqual(['19', '20', '21', '22 ocupada', '23']);
  });

  it('un día sin franjas no ofrece horas', () => {
    expect(times('2026-12-15', [])).toEqual([]);
  });
});

describe('isMovableBooking', () => {
  const now = new Date(at('2026-12-14', '20:00'));
  it('un turno confirmado por jugar, sí', () => expect(isMovableBooking(mine, now)).toBe(true));
  it.each([
    ['un bloqueo', { kind: 'block', customer: null }],
    ['una fecha de un turno fijo', { recurringBookingId: 'r1' }],
    ['uno cancelado', { status: 'cancelled' }],
    ['uno pendiente', { status: 'pending_approval' }],
    ['uno que empezó', { startedAt: at('2026-12-14', '19:55') }],
    ['uno que ya pasó', { startsAt: at('2026-12-14', '19:00') }],
  ] as [string, Partial<PanelBooking>][])('%s, no', (_, extra) =>
    expect(isMovableBooking({ ...mine, ...extra }, now)).toBe(false),
  );
});

describe('franja nocturna (viernes de 20 a 02)', () => {
  // 2026-12-18 es viernes.
  const night = {
    id: 'c1',
    slotMinutes: 60,
    priceRules: [{ id: 'n', dayOfWeek: 5, startMinute: h(20), endMinute: h(2), price: 1 }],
  };
  const sat = (time: string) => new Date(`2026-12-19T${time}:00-03:00`).toISOString();

  it('el turno de las 00:30 del sábado es de la jornada del viernes', () => {
    expect(jornadaOf(night, sat('00:30'), TZ)).toBe('2026-12-18');
    expect(jornadaOf(night, sat('10:00'), TZ)).toBe('2026-12-19');
  });

  it('ofrece la madrugada y marca ocupadas las del sábado temprano', () => {
    const late = booking('otro', sat('01:00'), sat('02:00'));
    const list = freeTimes({
      court: night,
      from: { date: '2026-12-18', startsAt: sat('00:30'), courtId: 'c1', bookingId: 'mine' },
      date: '2026-12-18',
      duration: 60,
      agenda: { bookings: [late] } as Agenda,
      timezone: TZ,
      after: -1,
      overnight: true,
    }).map((t) => `${t.minute / 60}${t.busy ? ' ocupada' : ''}`);
    expect(list).toEqual(['20', '21', '22', '23', '24', '24.5 ocupada', '25 ocupada']);
  });
});

describe('movedBy', () => {
  // 23:30 del miércoles 16 en el club: en UTC ya es jueves 17.
  const m = { at: '2026-12-17T02:30:00Z', byName: 'Lucía' };
  it.each([
    ['el mismo día', at('2026-12-16', '23:50'), 'hoy'],
    ['pasada la medianoche', at('2026-12-17', '00:10'), 'ayer'],
    ['dos días después', at('2026-12-18', '00:10'), 'el mié 16/12'],
  ])('%s, en la hora del club', (_, now, day) =>
    expect(movedBy(m, TZ, new Date(now))).toBe(`Lucía, ${day} a las 23:30`),
  );
  it('si se borró el usuario, no inventa un nombre', () => {
    expect(movedBy({ ...m, byName: null }, TZ, new Date(m.at))).toBe('Un encargado que ya no está, hoy a las 23:30');
  });
});

describe('cancelledBy', () => {
  const at = '2026-12-16T17:30:00Z';
  it.each([
    ['club', 'Lucía', 'Lucía'],
    ['club', null, 'El club'],
    ['customer', null, 'El jugador'],
    ['system', null, 'Falta de aprobación'],
  ] as const)('%s (%s) → %s', (by, byName, who) =>
    expect(cancelledBy({ at, by, byName }, TZ, new Date(at))).toBe(`${who}, hoy a las 14:30`),
  );
});

describe('priceAfterMove (como la API)', () => {
  const p = (source: PanelBooking['source'], price: number | null) => ({ source, price });
  it('uno web toma el precio del horario nuevo', () => {
    expect(priceAfterMove(p('web', 30000), { oldRange: 30000, oldSlot: 30000, next: 60000 })).toEqual({
      price: 60000,
      kept: false,
    });
  });
  it('uno manual con el precio de la franja (o el de un solo turno, como antes) se recalcula', () => {
    expect(priceAfterMove(p('manual', 60000), { oldRange: 60000, oldSlot: 30000, next: 90000 })?.price).toBe(90000);
    expect(priceAfterMove(p('manual', 30000), { oldRange: 60000, oldSlot: 30000, next: 60000 })?.price).toBe(60000);
  });
  it('uno con un precio que cargó el encargado lo mantiene', () => {
    expect(priceAfterMove(p('manual', 25000), { oldRange: 60000, oldSlot: 30000, next: 90000 })).toEqual({
      price: 25000,
      kept: true,
    });
  });
  it('sin saber todavía el precio viejo o el nuevo, no muestra nada', () => {
    expect(priceAfterMove(p('manual', 25000), { oldRange: undefined, oldSlot: 30000, next: 90000 })).toBeNull();
    expect(priceAfterMove(p('web', 30000), { oldRange: 30000, oldSlot: 30000, next: null })).toBeNull();
  });
});
