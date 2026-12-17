import { describe, expect, it } from 'vitest';
import {
  addMonths,
  clampDay,
  clampMonth,
  clubMonth,
  conflictDates,
  dayEntries,
  isLastMonth,
  monthLabel,
} from '@/lib/recurring-calendar';
import type { RecurringBooking, RecurringUpcoming } from '@/lib/types/panel';

const TZ = 'America/Argentina/Buenos_Aires';
// Diciembre 2026: el 1 es martes.
const up = (date: string, time: string, status: RecurringUpcoming['status']): RecurringUpcoming => ({
  date,
  startsAt: new Date(`${date}T${time}:00-03:00`).toISOString(),
  endsAt: new Date(Date.parse(`${date}T${time}:00-03:00`) + 3_600_000).toISOString(),
  courtId: 'c1',
  moved: false,
  status,
  bookingId: status === 'conflict' || status === 'blocked' ? null : `b-${date}`,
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
    customer: { id: id, name: `Equipo ${id}`, phone: '+5491100000000' },
    upcoming: [],
    ...extra,
  }) as RecurringBooking;

const tuesday21 = rule('mar21', 2, 21 * 60, {
  upcoming: [
    up('2026-12-08', '21:00', 'booked'),
    up('2026-12-15', '21:00', 'skipped'),
    up('2026-12-22', '21:00', 'conflict'),
    up('2026-12-29', '21:00', 'booked'),
  ],
});
const tuesday19 = rule('mar19', 2, 19 * 60, { upcoming: [up('2026-12-08', '19:00', 'booked')] });
const thursday = rule('jue', 4, 20 * 60, { upcoming: [up('2026-12-10', '20:00', 'booked')] });

const find = (weeks: ReturnType<typeof clubMonth>, date: string) => weeks.flat().find((d) => d?.date === date)!;
const summary = (weeks: ReturnType<typeof clubMonth>, date: string) =>
  find(weeks, date).entries.map((e) => `${e.rule.id}:${e.status}`);

describe('clubMonth', () => {
  it('arma semanas de lunes a domingo, con casilleros vacíos antes del 1', () => {
    const weeks = clubMonth([], '2026-12', '2026-12-06', TZ);
    expect(weeks[0].map((d) => d?.day ?? null)).toEqual([null, 1, 2, 3, 4, 5, 6]);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.at(-1)!.filter(Boolean).at(-1)!.day).toBe(31);
  });

  it('cada fecha lista los turnos fijos que le tocan, por hora', () => {
    const weeks = clubMonth([tuesday21, thursday, tuesday19], '2026-12', '2026-12-06', TZ);
    expect(summary(weeks, '2026-12-08')).toEqual(['mar19:booked', 'mar21:booked']);
    expect(summary(weeks, '2026-12-10')).toEqual(['jue:booked']);
    expect(summary(weeks, '2026-12-09')).toEqual([]);
  });

  it('un turno fijo de "1º y 2º martes" aparece solo esos martes del mes', () => {
    const firstTwo = rule('mar1y2', 2, 18 * 60, { weeksOfMonth: [1, 2] });
    const weeks = clubMonth([firstTwo], '2026-12', '2026-12-06', TZ);
    // Martes de diciembre 2026: 1, 8, 15, 22 y 29.
    expect(
      ['2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22', '2026-12-29'].map((d) => summary(weeks, d).length),
    ).toEqual([1, 1, 0, 0, 0]);
  });

  it('el estado de cada fecha sale de la API: salteada, con choque, pasada', () => {
    const weeks = clubMonth([tuesday21], '2026-12', '2026-12-06', TZ);
    expect(summary(weeks, '2026-12-01')).toEqual(['mar21:past']);
    expect(summary(weeks, '2026-12-15')).toEqual(['mar21:skipped']);
    expect(summary(weeks, '2026-12-22')).toEqual(['mar21:conflict']);
    expect(find(weeks, '2026-12-01').isPast).toBe(true);
  });

  it('las fechas que todavía no se agendaron (más de 4 semanas) se agendan solas', () => {
    const weeks = clubMonth([tuesday21], '2027-02', '2026-12-06', TZ);
    expect(summary(weeks, '2027-02-09')).toEqual(['mar21:future']);
  });

  it('una salteada lejana se ve salteada aunque esté a meses', () => {
    const r = { ...tuesday21, upcoming: [...tuesday21.upcoming, up('2027-03-09', '21:00', 'skipped')] };
    expect(summary(clubMonth([r], '2027-03', '2026-12-06', TZ), '2027-03-09')).toEqual(['mar21:skipped']);
  });

  it('una tapada por un bloqueo se ve bloqueada y no cuenta como choque', () => {
    const r = { ...tuesday21, upcoming: [up('2027-01-12', '21:00', 'blocked')] };
    expect(summary(clubMonth([r], '2027-01', '2026-12-06', TZ), '2027-01-12')).toEqual(['mar21:blocked']);
    expect(conflictDates([r], TZ)).toEqual([]);
  });

  it('hoy, si ya no está entre las próximas, cuenta como pasado', () => {
    const weeks = clubMonth([{ ...tuesday21, upcoming: [] }], '2026-12', '2026-12-08', TZ);
    expect(summary(weeks, '2026-12-08')).toEqual(['mar21:past']);
  });

  it('fuera de la vigencia (antes de empezar o después del fin) no aparece', () => {
    const r = { ...tuesday21, startsOn: '2026-12-08', endsOn: '2026-12-22', upcoming: [] };
    const weeks = clubMonth([r], '2026-12', '2026-12-06', TZ);
    expect([summary(weeks, '2026-12-01'), summary(weeks, '2026-12-29')]).toEqual([[], []]);
    expect(summary(weeks, '2026-12-15')).toEqual(['mar21:future']);
  });
});

describe('meses', () => {
  it('suma y resta meses cruzando el año', () => {
    expect([addMonths('2026-12', 1), addMonths('2026-01', -1)]).toEqual(['2027-01', '2025-12']);
  });

  it('se navega hasta 12 meses adelante', () => {
    expect([isLastMonth('2027-11', '2026-12-06'), isLastMonth('2027-12', '2026-12-06')]).toEqual([false, true]);
  });

  it('un mes de la URL fuera de rango o mal escrito vuelve a uno válido', () => {
    expect(clampMonth(null, '2026-12-06')).toBe('2026-12');
    expect(clampMonth('2026-13', '2026-12-06')).toBe('2026-12');
    expect(clampMonth('2025-05', '2026-12-06')).toBe('2026-12');
    expect(clampMonth('2030-01', '2026-12-06')).toBe('2027-12');
    expect(clampMonth('2027-03', '2026-12-06')).toBe('2027-03');
  });

  it('nombre del mes en castellano', () => {
    expect(monthLabel('2026-12')).toBe('diciembre de 2026');
  });
});

describe('dayEntries (la Lista de un día)', () => {
  const ids = (date: string, today = '2026-12-06') =>
    dayEntries([tuesday21, thursday, tuesday19], date, today, TZ).map((e) => `${e.rule.id}:${e.status}`);

  it('trae solo los turnos fijos de ese día de la semana, por hora', () => {
    expect(ids('2026-12-08')).toEqual(['mar19:booked', 'mar21:booked']);
    expect(ids('2026-12-10')).toEqual(['jue:booked']);
    expect(ids('2026-12-09')).toEqual([]);
  });

  it('da el estado de esa fecha: salteado, choca o se agenda más adelante', () => {
    expect(ids('2026-12-15')).toEqual(['mar19:future', 'mar21:skipped']);
    expect(ids('2026-12-22')).toEqual(['mar19:future', 'mar21:conflict']);
  });

  it('coincide con lo que muestra el Calendario', () => {
    const weeks = clubMonth([tuesday21, thursday, tuesday19], '2026-12', '2026-12-06', TZ);
    for (const date of ['2026-12-08', '2026-12-15', '2026-12-22'])
      expect(find(weeks, date).entries).toEqual(dayEntries([tuesday21, thursday, tuesday19], date, '2026-12-06', TZ));
  });
});

describe('clampDay', () => {
  it('una fecha válida desde hoy y hasta un año queda como está', () => {
    expect(clampDay('2026-12-20', '2026-12-08')).toBe('2026-12-20');
    expect(clampDay('2026-12-08', '2026-12-08')).toBe('2026-12-08');
  });

  it('sin fecha, mal escrita, inexistente o pasada: hoy', () => {
    for (const d of [null, '', '20-12-2026', '2026-13-01', '2027-02-31', '2026-12-07'])
      expect(clampDay(d, '2026-12-08')).toBe('2026-12-08');
  });

  it('más de un año adelante: el último día navegable', () => {
    expect(clampDay('2030-01-01', '2026-12-08')).toBe('2027-12-09');
  });
});

it('conflictDates junta las fechas con choque de todos los turnos fijos, sin repetir', () => {
  const other = rule('otro', 2, 22 * 60, {
    upcoming: [up('2026-12-22', '22:00', 'conflict'), up('2026-12-29', '22:00', 'conflict')],
  });
  expect(conflictDates([other, tuesday21, thursday], TZ)).toEqual(['2026-12-22', '2026-12-29']);
});

describe('una fecha cambiada a mano', () => {
  const moved = { ...up('2026-12-08', '18:00', 'booked'), moved: true };

  it('se ordena por su hora nueva', () => {
    const r = { ...tuesday21, upcoming: [moved] };
    expect(dayEntries([tuesday19, r], '2026-12-08', '2026-12-06', TZ).map((e) => e.rule.id)).toEqual([
      'mar21',
      'mar19',
    ]);
  });

  it('sigue apareciendo aunque el turno fijo haya pasado a otro día', () => {
    const r = { ...thursday, upcoming: [moved] };
    expect(dayEntries([r], '2026-12-08', '2026-12-06', TZ)).toMatchObject([{ status: 'booked' }]);
  });
});
