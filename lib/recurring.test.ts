import { describe, expect, it } from 'vitest';
import {
  datesRange,
  endedDates,
  countConflicts,
  nextDates,
  repeatSummary,
  startTimes,
  timeRange,
  dayPlural,
  otherSkippableDates,
  visibleUpcoming,
  ofDays,
  weekdayPlural,
  weeksShort,
} from '@/lib/recurring';
import { recurringSchema, recurringToForm, toRecurringInput } from '@/lib/schemas/recurring';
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

  it('solo las semanas del mes elegidas: 1º y 2º lunes', () => {
    expect(nextDates(1, '2026-12-01', undefined, 4, [1, 2])).toEqual([
      '2026-12-07',
      '2026-12-14',
      '2027-01-04',
      '2027-01-11',
    ]);
  });

  it('el 5º lunes puede estar a varios meses (diciembre a febrero no tienen)', () => {
    expect(nextDates(1, '2026-12-01', undefined, 1, [5])).toEqual(['2027-03-29']);
  });
});

describe('repeatSummary / weeksShort', () => {
  it('todas las semanas: "Todos los …", en plural', () => {
    expect(repeatSummary(1, [1, 2, 3, 4, 5])).toBe('Todos los lunes');
    expect(repeatSummary(6, [5, 4, 3, 2, 1])).toBe('Todos los sábados');
    expect(weeksShort([1, 2, 3, 4, 5])).toBeNull();
  });

  it('algunas semanas: "1º y 2º lunes de cada mes", en orden', () => {
    expect(repeatSummary(1, [2, 1])).toBe('1º y 2º lunes de cada mes');
    expect(repeatSummary(4, [1, 3, 5])).toBe('1º, 3º y 5º jueves de cada mes');
    expect(repeatSummary(0, [4])).toBe('4º domingo de cada mes');
    expect(weeksShort([3, 1])).toBe('1º y 3º');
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
  weeksOfMonth: [1, 2, 3, 4, 5],
  label: null,
  price: null,
  startsOn: '2026-12-01',
  endsOn: null,
  active: true,
  customer: { id: 'x', name: 'Juan', phone: '+5491155551234' },
  upcoming: Array.from({ length: conflicts }, (_, i) => ({
    date: `2026-12-0${i}`,
    startsAt: `2026-12-1${i}T00:00:00.000Z`,
    endsAt: `2026-12-1${i}T01:00:00.000Z`,
    courtId: 'c1',
    moved: false,
    courtBlocked: false,
    status: 'conflict' as const,
    bookingId: null,
    conflictId: `k${i}`,
  })),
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
    weeksOfMonth: [1, 2, 3, 4, 5],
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

  it('semanas: todas no se mandan (es lo de siempre); algunas van ordenadas; ninguna da error', () => {
    expect(toRecurringInput(recurringSchema.parse({ ...base, weeksOfMonth: [2, 1] })).weeksOfMonth).toEqual([1, 2]);
    const r = recurringSchema.safeParse({ ...base, weeksOfMonth: [] });
    expect(r.error?.issues[0]).toMatchObject({ path: ['weeksOfMonth'], message: 'Elegí al menos una semana.' });
  });

  it('la edición arranca con los datos del turno fijo, el celular como se escribe acá, y es válida sin tocar nada', () => {
    const f = recurringToForm({ ...fixed('a', 1, 1260), weeksOfMonth: [1, 2], price: 38000 }, '2026-12-05');
    expect(f).toMatchObject({ time: '21:00', customerPhone: '11 5555-1234', price: '38000', label: '' });
    expect(recurringSchema.safeParse(f).success).toBe(true);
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
    date: `2026-12-${String(9 + i).padStart(2, '0')}`,
    startsAt: `2026-12-${String(10 + i).padStart(2, '0')}T00:00:00.000Z`,
    endsAt: `2026-12-${String(10 + i).padStart(2, '0')}T01:00:00.000Z`,
    courtId: 'c1',
    moved: false,
    courtBlocked: false,
    status,
    bookingId: null,
    conflictId: null,
  });
  const upcoming = [u(0, 'booked'), u(1, 'booked'), u(2, 'booked'), u(3, 'booked'), u(4, 'booked'), u(5, 'conflict')];
  expect(visibleUpcoming({ upcoming }).map((x) => x.startsAt.slice(8, 10))).toEqual(['10', '11', '12', '13', '15']);
});

it('visibleUpcoming muestra también las fechas salteadas de más adelante', () => {
  const u = (date: string, status: 'booked' | 'skipped') => ({
    date,
    startsAt: `${date}T00:00:00.000Z`,
    endsAt: `${date}T01:00:00.000Z`,
    courtId: 'c1',
    moved: false,
    courtBlocked: false,
    status,
    bookingId: null,
    conflictId: null,
  });
  const upcoming = ['2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22', '2026-12-29'].map((d) => u(d, 'booked'));
  upcoming.push(u('2027-03-02', 'skipped'));
  expect(visibleUpcoming({ upcoming }).map((x) => x.date)).toEqual([
    '2026-12-01',
    '2026-12-08',
    '2026-12-15',
    '2026-12-22',
    '2027-03-02',
  ]);
});

describe('otherSkippableDates', () => {
  const up = (date: string) => ({
    date,
    startsAt: `${date}T00:00:00.000Z`,
    endsAt: `${date}T01:00:00.000Z`,
    courtId: 'c1',
    moved: false,
    courtBlocked: false,
    status: 'booked' as const,
    bookingId: null,
    conflictId: null,
  });
  // Martes. Hoy es miércoles 16/12/2026.
  const base = {
    dayOfWeek: 2,
    weeksOfMonth: [1, 2, 3, 4, 5],
    startsOn: '2026-11-03',
    endsOn: null as string | null,
    upcoming: ['2026-12-22', '2026-12-29', '2027-01-05', '2027-01-12'].map(up),
  };

  it('las que siguen a las de la tarjeta, hasta un año', () => {
    const dates = otherSkippableDates(base, '2026-12-16');
    expect(dates.slice(0, 2)).toEqual(['2027-01-19', '2027-01-26']);
    expect(dates.at(-1)).toBe('2027-12-14');
  });

  it('respeta las semanas del mes y el final del turno fijo', () => {
    expect(otherSkippableDates({ ...base, weeksOfMonth: [1], endsOn: '2027-04-01' }, '2026-12-16')).toEqual([
      '2027-02-02',
      '2027-03-02',
    ]);
  });
});

it('dayPlural', () => {
  expect([dayPlural(2), dayPlural(6), dayPlural(0)]).toEqual(['martes', 'sábados', 'domingos']);
});

describe('ofDays', () => {
  it('todas las semanas o solo algunas del mes', () => {
    expect(ofDays(6, [1, 2, 3, 4, 5])).toBe('de los sábados');
    expect(ofDays(2, [1, 2])).toBe('del 1º y 2º martes de cada mes');
    expect(ofDays(6, [3])).toBe('del 3º sábado de cada mes');
  });
});

describe('weekdayPlural', () => {
  it('el día del turno en la zona del club, en plural', () => {
    const tz = 'America/Argentina/Buenos_Aires';
    expect(weekdayPlural('2026-12-09T00:00:00.000Z', tz)).toBe('martes');
    expect(weekdayPlural('2026-12-12T15:00:00.000Z', tz)).toBe('sábados');
  });
});

describe('datesRange', () => {
  it('la primera y la última fecha que de verdad le tocan, no los bordes del período', () => {
    // Miércoles, del lunes 14/12 al martes 29/12.
    const r = { dayOfWeek: 3, weeksOfMonth: [1, 2, 3, 4, 5], startsOn: '2026-12-14', endsOn: '2026-12-29' };
    expect(datesRange(r)).toEqual({ first: '2026-12-16', last: '2026-12-23' });
    expect(datesRange({ ...r, weeksOfMonth: [3] }).last).toBe('2026-12-16');
    expect(datesRange({ ...r, endsOn: null }).last).toBeNull();
  });
});

describe('endedDates', () => {
  const up = (date: string, status: RecurringBooking['upcoming'][number]['status'], moved = false) => ({
    date,
    startsAt: `${date}T00:00:00Z`,
    endsAt: `${date}T01:00:00Z`,
    courtId: 'c1',
    status,
    bookingId: null,
    conflictId: null,
    moved,
    courtBlocked: false,
  });

  it('avisa desde la primera fecha agendada, y el horario de siempre sale de una que no se movió', () => {
    const r = {
      upcoming: [
        up('2026-12-22', 'skipped'),
        up('2026-12-29', 'blocked'),
        up('2027-01-05', 'booked', true),
        up('2027-01-12', 'booked'),
      ],
    };
    expect(endedDates(r)).toEqual({ first: r.upcoming[2], usual: r.upcoming[3] });
  });

  it('sin fechas agendadas no hay nada que avisar', () => {
    expect(endedDates({ upcoming: [up('2026-12-22', 'conflict'), up('2026-12-29', 'skipped')] })).toBeNull();
  });
});
