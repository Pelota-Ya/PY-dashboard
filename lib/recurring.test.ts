import { describe, expect, it } from 'vitest';
import {
  countConflicts,
  groupByWeekday,
  nextDates,
  startTimes,
  timeRange,
  visibleUpcoming,
  weekdayPlural,
} from '@/lib/recurring';
import { recurringSchema, toRecurringInput } from '@/lib/schemas/recurring';
import type { RecurringBooking } from '@/lib/types/panel';

const rule = (dayOfWeek: number, startMinute: number, endMinute: number) => ({
  id: `${dayOfWeek}-${startMinute}`,
  dayOfWeek,
  startMinute,
  endMinute,
  price: 30000,
});

describe('startTimes', () => {
  it('parte cada franja en turnos desde que abre', () => {
    const court = { slotMinutes: 60, priceRules: [rule(2, 18 * 60, 21 * 60), rule(3, 9 * 60, 12 * 60)] };
    expect(startTimes(court, 2)).toEqual([1080, 1140, 1200]);
  });

  it('una franja que cruza la medianoche ofrece solo los turnos que empiezan antes de las 00:00', () => {
    const court = { slotMinutes: 90, priceRules: [rule(5, 21 * 60, 2 * 60)] };
    expect(startTimes(court, 5)).toEqual([1260, 1350]); // 21:00 y 22:30; 00:00 es del sábado
  });

  it('un día sin franjas no tiene horarios', () => {
    expect(startTimes({ slotMinutes: 60, priceRules: [rule(1, 600, 720)] }, 0)).toEqual([]);
  });
});

describe('nextDates', () => {
  it('las próximas 4 del día elegido, empezando por la primera desde "desde"', () => {
    // El 5/12/2026 es sábado; martes = 2.
    expect(nextDates(2, '2026-12-05', undefined)).toEqual(['2026-12-08', '2026-12-15', '2026-12-22', '2026-12-29']);
  });

  it('si "desde" es ese día, lo incluye; no pasa de "hasta"', () => {
    expect(nextDates(6, '2026-12-05', '2026-12-12')).toEqual(['2026-12-05', '2026-12-12']);
  });
});

it('timeRange cruza la medianoche', () => {
  expect(timeRange({ startMinute: 23 * 60, durationMinutes: 90 })).toBe('23:00 a 00:30');
});

const fixed = (id: string, dayOfWeek: number, startMinute: number, conflicts = 0): RecurringBooking => ({
  id,
  courtId: 'c1',
  courtName: 'Cancha 1',
  dayOfWeek,
  startMinute,
  durationMinutes: 60,
  label: null,
  price: null,
  startsOn: '2026-12-01',
  endsOn: null,
  active: true,
  customer: { id: 'x', name: 'Juan', phone: '+5491155551234' },
  upcoming: Array.from({ length: conflicts }, (_, i) => ({
    startsAt: `2026-12-1${i}T00:00:00.000Z`,
    status: 'conflict' as const,
    bookingId: null,
    conflictId: `k${i}`,
  })),
});

it('groupByWeekday ordena lunes primero y por hora', () => {
  const groups = groupByWeekday([fixed('dom', 0, 600), fixed('mar-21', 2, 1260), fixed('mar-19', 2, 1140)]);
  expect(groups.map((g) => [g.dayOfWeek, g.items.map((r) => r.id)])).toEqual([
    [2, ['mar-19', 'mar-21']],
    [0, ['dom']],
  ]);
});

it('countConflicts suma los choques de todos', () => {
  expect(countConflicts([fixed('a', 1, 600, 2), fixed('b', 2, 600, 1)])).toBe(3);
});

describe('recurringSchema', () => {
  const base = {
    courtId: 'c1',
    dayOfWeek: '2',
    time: '21:00',
    durationMinutes: '60',
    customerName: 'Los del laburo',
    customerPhone: '11 5555-1234',
    label: '',
    price: '',
    startsOn: '2026-12-05',
    endsOn: '',
  };

  it('vacíos opcionales no se mandan; el precio con punto de miles son pesos', () => {
    const v = recurringSchema.parse(base);
    expect(toRecurringInput(v)).toEqual({
      courtId: 'c1',
      dayOfWeek: 2,
      startMinute: 1260,
      durationMinutes: 60,
      customerName: 'Los del laburo',
      customerPhone: '11 5555-1234',
      startsOn: '2026-12-05',
    });
    expect(toRecurringInput(recurringSchema.parse({ ...base, price: '38.000' })).price).toBe(38000);
    expect(toRecurringInput(recurringSchema.parse({ ...base, price: '0' })).price).toBe(0);
  });

  it('"hasta" antes de "desde" da error en ese campo', () => {
    const r = recurringSchema.safeParse({ ...base, endsOn: '2026-12-01' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].path).toEqual(['endsOn']);
  });

  it('pide hora, nombre y celular', () => {
    const r = recurringSchema.safeParse({ ...base, time: '', customerName: 'J', customerPhone: '123' });
    expect(r.error?.issues.map((i) => i.path[0]).sort()).toEqual(['customerName', 'customerPhone', 'time']);
  });
});

it('visibleUpcoming muestra las primeras 4 y además los choques posteriores', () => {
  const u = (i: number, status: 'booked' | 'conflict') => ({
    startsAt: `2026-12-${String(10 + i).padStart(2, '0')}T00:00:00.000Z`,
    status,
    bookingId: null,
    conflictId: null,
  });
  const upcoming = [u(0, 'booked'), u(1, 'booked'), u(2, 'booked'), u(3, 'booked'), u(4, 'booked'), u(5, 'conflict')];
  expect(visibleUpcoming({ upcoming }).map((x) => x.startsAt.slice(8, 10))).toEqual(['10', '11', '12', '13', '15']);
});

describe('weekdayPlural', () => {
  it('el día del turno en la zona del club, en plural', () => {
    const tz = 'America/Argentina/Buenos_Aires';
    expect(weekdayPlural('2026-12-09T00:00:00.000Z', tz)).toBe('martes');
    expect(weekdayPlural('2026-12-12T15:00:00.000Z', tz)).toBe('sábados');
  });
});
