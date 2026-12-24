import { describe, expect, it } from 'vitest';
import { conflictsOf, countByWeekday, parseWeekday, weekdayRules } from '@/lib/recurring-list';
import type { RecurringBooking, RecurringUpcoming } from '@/lib/types/panel';

const TZ = 'America/Argentina/Buenos_Aires';
const up = (date: string, status: RecurringUpcoming['status']): RecurringUpcoming => ({
  date,
  startsAt: new Date(`${date}T21:00:00-03:00`).toISOString(),
  endsAt: new Date(`${date}T22:00:00-03:00`).toISOString(),
  courtId: 'c1',
  moved: false,
  courtBlocked: false,
  status,
  bookingId: null,
  conflictId: status === 'conflict' ? `c-${date}` : null,
});
const rule = (id: string, dayOfWeek: number, startMinute: number, extra: Partial<RecurringBooking> = {}) =>
  ({
    id,
    courtId: 'c1',
    courtName: 'Cancha 1',
    dayOfWeek,
    startMinute,
    durationMinutes: 60,
    weeksOfMonth: [1, 2, 3, 4, 5],
    label: null,
    price: null,
    startsOn: '2026-11-03',
    endsOn: null,
    active: true,
    customer: { id, name: `Equipo ${id}`, phone: '+5491100000000' },
    upcoming: [],
    ...extra,
  }) as RecurringBooking;

describe('weekdayRules', () => {
  it('solo los de ese día, por hora y después por cancha (Cancha 2 antes que Cancha 10)', () => {
    const rules = [
      rule('a', 2, 1260, { courtName: 'Cancha 10' }),
      rule('b', 2, 1140),
      rule('c', 2, 1260, { courtName: 'Cancha 2' }),
      rule('d', 4, 1140),
    ];
    expect(weekdayRules(rules, 2).map((r) => r.id)).toEqual(['b', 'c', 'a']);
    expect(weekdayRules(rules, 0)).toEqual([]);
  });
});

it('countByWeekday cuenta por día, con el domingo en 0', () => {
  expect(countByWeekday([rule('a', 2, 0), rule('b', 2, 60), rule('c', 0, 0)])).toEqual([1, 0, 2, 0, 0, 0, 0]);
});

describe('parseWeekday', () => {
  it('toma el de la URL si es de 0 a 6', () => {
    expect(parseWeekday('0', '2026-12-16')).toBe(0);
    expect(parseWeekday('6', '2026-12-16')).toBe(6);
  });

  it('si no, el día de hoy (el 16/12/2026 es miércoles)', () => {
    for (const v of [null, '', '7', '-1', '2x', '1.5']) expect(parseWeekday(v, '2026-12-16')).toBe(3);
  });
});

it('conflictsOf junta los choques de cada turno fijo, ordenados por la primera fecha', () => {
  const rules = [
    rule('a', 2, 1260, {
      label: 'Los del laburo',
      upcoming: [up('2027-01-05', 'conflict'), up('2026-12-29', 'conflict'), up('2026-12-22', 'booked')],
    }),
    rule('b', 2, 1260, { upcoming: [up('2026-12-22', 'conflict'), up('2026-12-15', 'skipped')] }),
    rule('c', 2, 1260, { upcoming: [up('2026-12-22', 'booked')] }),
  ];
  expect(conflictsOf(rules, TZ)).toEqual([
    { ruleId: 'b', title: 'Equipo b', dates: ['2026-12-22'] },
    { ruleId: 'a', title: 'Los del laburo', dates: ['2026-12-29', '2027-01-05'] },
  ]);
});
